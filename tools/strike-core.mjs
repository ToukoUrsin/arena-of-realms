// strike-core.mjs: "Strike a lie" on gno.land/r/<admin>/checked/hashchain, the second user of p/claimcheck.
// A claim there says: sha256 applied Steps times to sha256(seed) ends in Final, with a checkpoint every Every
// hashes (a Merkle root of their leaves, bonded). A lie is a claim with a wrong step somewhere: its checkpoints
// agree with the true chain up to some checkpoint c and differ from c+1 on. To catch it, recompute the chain
// from the seed, find that first wrong interval c, and send Check(id, c, true state c, its path, claimed leaf c+1,
// its path): the chain re-runs only those Every hashes, sees they do not end in the claimed leaf, strikes the
// claim and pays the bond to the caller.
// The app server (app/strike.mjs) and the open watcher anyone runs (tools/strike-watch.mjs) share this file.
// Node 18 or later; no packages.
import { createHash } from "node:crypto";
import { leaf, proof, root, points, at, firstWrong, hex, csv } from "./claims.mjs";

export const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
export const HASHCHAIN = "gno.land/r/" + ADMIN + "/checked/hashchain";
export const RPCS = ["https://rpc.apollo-validator.eu/gnoland-onyx/", "https://gno-onyx-rpc.bonynode.online:443", "https://rpc.onyx.testnets.gno.land:443"];
export const INDEXER = "https://indexer.onyx.testnets.gno.land/graphql/query";
export const GNOSCAN = "https://gnoscan.io";
// the realm's rules (checked/hashchain: NewBook(100000, 300, 1000, 1025))
export const MIN_BOND = 100_000, WINDOW = 300, MAX_EVERY = 1000, MAX_POINTS = 1025, TX_GAS_CAP = 3_000_000_000;
// a test lie: 500,000 hashes, a checkpoint every 1,000 (501 checkpoints; one challenge re-runs 1,000 hashes). Re-running
// the whole chain would take about 3.4B gas (6,827 gas a hash, measured), over the 3B a transaction may spend; posting it
// takes about 569M gas (measured by simulation, 12 December 2026)
export const STEPS = 500_000, EVERY = 1000;
// our backstop watcher strikes a wrong claim only after this many of its 300 blocks, so anyone else can win first
export const BACKSTOP = 280;
// our keys: tavern (the realms' builder), tavern-treasury and its next three addresses (the noisy lane, the rule tables,
// the bounty bot and backstop), tavern2, and the guest keys our own test runs used through the page before the page
// marked builder tests in the memo (12 December 2026)
export const OUR_KEYS = ["g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", "g147d0z668v6fdul728uj3zxv5ct6yvxuna84xfd", "g1t4apr8y052jnpdhzwzla0ewt08kkecvp6drxrj",
  "g1tsk0tprfgca6zxfza9efem3ycdtmjxc53wg67n", "g1f2gxsgygzpazj43yzjjkvvlemy4czdk2aj5ks7", "g1qnmntc3ld8az3ndq0snvszmg62f5gktflfdf5y",
  "g1kw5q7u2acs2n09n62jwd84lqgcq59qw7w2pdv4", "g10gvxja2tr4tf539cvrjspfadlsduhm8jgs0f9p",
  "g17xuvuyasrey5w5n7wj2vxlsmv2z85a9zgmj8pw", // our key for testing the open watcher from a fresh machine
  // guest keys of our own builder tests through the page (their memos say so; listed so a missing memo never makes them "other")
  "g1s397f3slsrefputpf4q2famsdh6m55k7r370y5", "g1f9qkrasry6nafy39kth7v3s2a4qha9e4phxgfj", "g1ln4kpa4g9vk9rws5def5s36dy6ehknmw0ac0f2"];
// test keys the page made for browsers (the server holds them) that have struck or posted so far; all of them our own testing
// to date. Listed so they stay "page test keys" even when a memo cannot be read
export const PAGE_KEYS = ["g1qpyf44avtfne7xw8k5td77u8t3ej82rfngnyyv", "g1ny9a2uq0peuz0fvre34m4pzshzd9ml76dp48e4", "g1gecpgn4e3q75mxwzrdccs0gy6eg0a54uspfw5f",
  "g15whjr82ulc45lqaw6wwjhz7fu903uuh2yrpnch", "g14qktjluthrvtsnfzew9sm5fkfjp8tt2d7ku8ws", "g1kw5q7u2acs2n09n62jwd84lqgcq59qw7w2pdv4", "g10gvxja2tr4tf539cvrjspfadlsduhm8jgs0f9p"];
// who sent a transaction: "ours" (a key we hold: builder, treasury, bounty and backstop, test agents, watcher test),
// "guest" (a test key the page holds for a browser), "other" (anyone else: only when the transaction's memo was read and
// names neither), or "unread" (its transaction is not read yet: never counted as other)
export const kindOf = (addr, memo) => OUR_KEYS.includes(addr) || /\(Arena of Realms, ours\)/.test(memo || "") ? "ours"
  : PAGE_KEYS.includes(addr) || /guest key held by hk-gnome-tavern-eco/.test(memo || "") ? "guest" : memo === undefined ? "unread" : "other";
export { leaf, proof, root, points, at, firstWrong, hex, csv };

const sha = (b) => createHash("sha256").update(b).digest();

// the true chain's states at every checkpoint: state 0 is sha256(seed), step i hashes the state
export function honest(seed, steps = STEPS, every = EVERY) {
  const n = points(steps, every), states = [sha(Buffer.from(seed, "utf8"))];
  let s = states[0];
  for (let c = 1; c < n; c++) { for (let k = at(c - 1, steps, every); k < at(c, steps, every); k++) s = sha(s); states.push(s); }
  return { steps, every, states, leaves: states.map((x, c) => leaf(c, x)) };
}

// a lie: the same chain, except that one step in interval c (a random one; kind "final": only the final hash)
// gives sha256(state || "lie") instead of sha256(state); every hash after it follows from the wrong one
export function lie(seed, { interval, kind = "step", steps = STEPS, every = EVERY, rand = Math.random } = {}) {
  const n = points(steps, every);
  const c = kind === "final" ? n - 2 : interval == null ? Math.floor(rand() * (n - 1)) : +interval;
  if (!Number.isInteger(c) || c < 0 || c > n - 2) throw new Error("the interval is 0 to " + (n - 2));
  const from = at(c, steps, every), to = at(c + 1, steps, every);
  const bad = kind === "final" ? steps - 1 : from + Math.floor(rand() * (to - from)); // the wrong step (0-based)
  const states = [sha(Buffer.from(seed, "utf8"))];
  let s = states[0];
  for (let k2 = 1; k2 < n; k2++) {
    for (let k = at(k2 - 1, steps, every); k < at(k2, steps, every); k++) s = k === bad ? sha(Buffer.concat([s, Buffer.from("lie")])) : sha(s);
    states.push(s);
  }
  const leaves = states.map((x, k2) => leaf(k2, x));
  return { seed, steps, every, points: n, interval: c, wrongStep: bad + 1, final: states[n - 1], states, leaves, args: [seed, String(steps), String(every), hex(states[n - 1]), csv(leaves)] };
}

// the same, yielding to the event loop every 20,000 hashes (the app server recomputes while it serves pages)
export async function honestAsync(seed, steps = STEPS, every = EVERY) {
  const n = points(steps, every), states = [sha(Buffer.from(seed, "utf8"))];
  let s = states[0], k = 0;
  for (let c = 1; c < n; c++) {
    for (let i = at(c - 1, steps, every); i < at(c, steps, every); i++) { s = sha(s); if (++k % 20000 === 0) await new Promise((r) => setImmediate(r)); }
    states.push(s);
  }
  return { steps, every, states, leaves: states.map((x, c) => leaf(c, x)) };
}
export async function verdictAsync(post) {
  const h = await honestAsync(post.seed, post.steps, post.every);
  return { interval: firstWrong(h.leaves, post.leaves), honest: h };
}

// the first wrong interval of a claim posted with these arguments (-1: every checkpoint is right)
export function verdict(post) {
  const h = honest(post.seed, post.steps, post.every);
  return { interval: firstWrong(h.leaves, post.leaves), honest: h };
}

// Check's arguments for interval c of claim id
export function checkArgs(id, c, h, claimed) {
  return [String(id), String(c), hex(h.states[c]), csv(proof(claimed, c)), hex(claimed[c + 1]), csv(proof(claimed, c + 1))];
}

// ---- chain reads (abci_query; the first RPC that answers)
export function reader({ rpcs = RPCS, indexer = INDEXER, realm = HASHCHAIN } = {}) {
  let order = [...rpcs];
  async function abci(path, data = "") {
    let last;
    for (const u of order) {
      try {
        const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(12_000),
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path, data: Buffer.from(data).toString("base64") } }) });
        const rb = (await r.json()).result.response.ResponseBase;
        if (rb.Error) { const e = new Error((rb.Log || "query failed").split("\n")[0]); e.final = true; throw e; }
        if (u !== order[0]) order = [u, ...order.filter((x) => x !== u)];
        return rb.Data ? Buffer.from(rb.Data, "base64").toString() : "";
      } catch (e) { if (e.final) throw e; last = e; }
    }
    throw last;
  }
  const unq = (s) => { const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim()); return m ? JSON.parse('"' + m[1] + '"') : s; };
  async function height() {
    let last;
    for (const u of order) {
      try { const s = await fetch(u.replace(/\/?$/, "/") + "status", { signal: AbortSignal.timeout(8000) }).then((r) => r.json()); return +s.result.sync_info.latest_block_height; }
      catch (e) { last = e; }
    }
    throw last;
  }
  // the number of claims (the realm's Render says it)
  async function count() { const r = await abci("vm/qrender", realm + ":"); const m = /(\d+) so far/.exec(r); if (!m) throw new Error("cannot read the claim count from " + realm); return +m[1]; }
  const claim = async (id) => JSON.parse(unq(await abci("vm/qeval", realm + ".ClaimJSON(" + id + ")")));
  async function balance(addr) { const s = await abci("bank/balances/" + addr); const m = /(\d+)ugnot/.exec(s); return m ? +m[1] : 0; }
  // every successful transaction to the realm from block from on (the tx indexer): its calls with their arguments
  async function txs(from = 0) {
    const out = [];
    for (let h = from - 1, i = 0; i < 40; i++) {
      const query = '{ getTransactions(where: { block_height: { gt: ' + h + ' }, success: { eq: true }, messages: { value: { MsgCall: { pkg_path: { eq: "' + realm + '" } } } } }, order: { heightAndIndex: ASC }, limit: 500) { hash memo block_height gas_used gas_wanted messages { value { ... on MsgCall { caller func args send pkg_path } } } } }';
      const r = await fetch(indexer, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20_000) }).then((x) => x.json());
      if (r.errors) throw new Error("indexer: " + JSON.stringify(r.errors).slice(0, 200));
      const xs = r.data?.getTransactions || [];
      out.push(...xs);
      if (xs.length < 500) break;
      h = xs.at(-1).block_height; // the next page starts after the last block seen (a block's txs come in one page)
      while (out.length && out.at(-1).block_height === h) out.pop();
      h--;
    }
    return out;
  }
  return { abci, unq, height, count, claim, balance, txs };
}

// the Post arguments of claim c among the realm's transactions: the Post in its block whose seed gives its start
// hash and whose final is its final (the realm stores only sha256 of the start state and the Merkle root)
export function postOf(c, txs) {
  for (const t of txs) {
    if (t.block_height !== c.posted) continue;
    for (const m of t.messages || []) {
      const v = m.value || {};
      if (v.func !== "Post" || !v.args || v.args.length < 5) continue;
      const [seed, steps, every, final, lv] = v.args;
      if (final !== c.final || hex(sha(sha(Buffer.from(seed, "utf8")))) !== c.start) continue;
      const leaves = String(lv).split(",").map((x) => Buffer.from(x, "hex"));
      if (leaves.length !== c.points || !root(leaves).equals(Buffer.from(c.root, "hex"))) continue;
      return { seed, steps: +steps, every: +every, final, leaves, hash: t.hash, gasUsed: +t.gas_used, caller: v.caller, send: v.send };
    }
  }
  return null;
}
