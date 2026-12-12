#!/usr/bin/env node
// watch.mjs: check the claims of checked/ecology yourself, with nothing from our server. It reads everything
// from the chain and recomputes it here:
//   - the claims (ClaimsJSON of gno.land/r/<admin>/checked/ecology) and, for a population run, its start state
//     (StartHex), by abci query to an Onyx RPC;
//   - each league's stored matches (CellsJSON of ecoleague/v1 or noisy/league), the inputs of every run;
//   - the checkpoints each claim was posted with (the post transaction's arguments, from the tx indexer, else the
//     ClaimPosted event of its block; the realm stores only their Merkle root, and the last one must be the
//     claim's final state).
// It recomputes every run with tools/claims.mjs (the same replicator, state encoding and Merkle leaves as
// p/claimcheck and our server's watcher) and says, per claim, whether every checkpoint matches, or the first
// interval that does not. With --key it sends a challenge (Check) from your own gnokey key: the chain re-runs that
// one interval and strikes the claim if it is wrong (the bond goes to you).
//
//   node tools/watch.mjs                         the claims still in their 300-block window
//   node tools/watch.mjs --all                   every claim (each run is recomputed: 144 claims took 21 s on 12 December 2026)
//   node tools/watch.mjs --id 140                one claim, with its checkpoints
//   node tools/watch.mjs --id 140 --key mykey    challenge claim 140: its first wrong interval, or --interval N
//   node tools/watch.mjs --challenge --key mykey challenge the first wrong interval of every wrong open claim
// Options: --season 2 (season 2's claims realm and leagues; default season 1), --rpc URL (default: rpc.apollo-validator.eu's Onyx node, then rpc.onyx.testnets.gno.land), --indexer URL, --gnokey PATH (default
// gnokey on your PATH), --gas N (gas wanted for Check, default 1,000,000,000; the fee is 1 ugnot per 1,000 gas).
// gnokey asks for the key's password itself; set GNOKEY_PASSWORD to pass it on stdin instead.
// Node 18 or later; no packages. The key needs testnet GNOT for the fee (the Onyx faucet).
import { execFileSync } from "node:child_process";
import * as C from "./claims.mjs";

const argv = process.argv.slice(2), A = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith("--")) { const k = argv[i].slice(2), v = argv[i + 1]; if (v != null && !v.startsWith("--")) { A[k] = v; i++; } else A[k] = true; }
if (A.help || A.h) { console.log(`usage: node tools/watch.mjs [--season 2] [--all | --id N] [--key NAME [--interval N] | --challenge --key NAME] [--rpc URL] [--indexer URL] [--gnokey PATH] [--gas N]`); process.exit(0); }
const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const S2 = +A.season === 2;
const REALM = A.realm || `gno.land/r/${ADMIN}/${S2 ? "season2/claims" : "checked/ecology"}`;
const LEAGUE = S2 ? { clean: `gno.land/r/${ADMIN}/season2/league`, noisy: `gno.land/r/${ADMIN}/season2/noisy` }
  : { clean: `gno.land/r/${ADMIN}/ecoleague/v1`, noisy: `gno.land/r/${ADMIN}/noisy/league` };
const RPCS = A.rpc ? [A.rpc] : ["https://rpc.apollo-validator.eu/gnoland-onyx/", "https://rpc.onyx.testnets.gno.land:443"];
let RPC = RPCS[0];
const INDEXER = A.indexer || "https://indexer.onyx.testnets.gno.land/graphql/query";
const CHAIN = A.chainid || "onyx-1", GNOKEY = A.gnokey || "gnokey", GAS = +(A.gas || 1_000_000_000);

// a read goes to the first RPC that answers it (a lagging node can answer "package not found")
async function abci(path, data) {
  let last;
  for (const u of [RPC, ...RPCS.filter((x) => x !== RPC)]) {
    try { const v = await abciAt(u, path, data); RPC = u; return v; } catch (e) { last = e; }
  }
  throw last;
}
async function abciAt(RPC, path, data) {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path, data: Buffer.from(data).toString("base64") } }), signal: AbortSignal.timeout(30_000) });
  const rb = (await r.json())?.result?.response?.ResponseBase;
  if (!rb) throw new Error("no answer from " + RPC);
  if (rb.Error) throw new Error(path + " " + data.slice(0, 80) + ": " + (rb.Log || JSON.stringify(rb.Error)).slice(0, 300));
  return Buffer.from(rb.Data || "", "base64").toString();
}
const unq = (s) => { const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim()); if (!m) throw new Error("unexpected answer: " + s.slice(0, 120)); return JSON.parse('"' + m[1] + '"'); };
const qs = async (pkg, expr) => unq(await abci("vm/qeval", pkg + "." + expr));
const q = async (pkg, expr) => JSON.parse(await qs(pkg, expr));

// the checkpoints a claim was posted with
async function leavesOf(c) {
  const fin = Buffer.from(c.final, "hex"), ok = (lv) => lv.length === c.points && C.leaf(lv.length - 1, fin).equals(lv[lv.length - 1]);
  try {
    const query = `{ getTransactions(where: { block_height: { eq: ${c.posted} }, messages: { value: { MsgCall: { pkg_path: { eq: "${REALM}" } } } } }) { success messages { value { ... on MsgCall { func args } } } } }`;
    const r = await fetch(INDEXER, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20_000) }).then((x) => x.json());
    for (const t of r?.data?.getTransactions || []) for (const m of t.messages || []) {
      const v = m.value || {};
      if (!t.success || !/^Post(Replay|Population)$/.test(v.func || "")) continue;
      const a = v.args || [], i = v.func === "PostReplay" ? 3 : 2;
      if (a[i - 1] !== c.final) continue;
      const lv = String(a[i]).split(",").map((x) => Buffer.from(x, "hex"));
      if (ok(lv)) return lv;
    }
  } catch {}
  try {
    const r = await fetch(RPC.replace(/\/?$/, "/") + "block_results?height=" + c.posted, { signal: AbortSignal.timeout(20_000) }).then((x) => x.json());
    for (const tx of r?.result?.results?.deliver_tx || []) for (const e of tx.ResponseBase?.Events || tx.Events || tx.events || []) {
      const at = Object.fromEntries((e.attrs || e.attributes || []).map((a) => [a.key, a.value]));
      if (e.type === "ClaimPosted" && +at.id === c.id) { const lv = String(at.leaves).split(",").map((x) => Buffer.from(x, "hex")); if (ok(lv)) return lv; }
    }
  } catch {}
  return null;
}

const leagues = {};
// season 2 stores only the live field's rows in CellsJSON; the rows of retired members come from RowsJSON
async function cellsOf(world) {
  const cj = await q(LEAGUE[world], "CellsJSON()"), want = C.missingRows(cj), rows = {};
  for (let i = 0; i < want.length; ) {
    let j = i; while (j + 1 < want.length && want[j + 1] === want[j] + 1 && j - i < 24) j++;
    Object.assign(rows, await q(LEAGUE[world], `RowsJSON(${want[i]},${want[j] - want[i] + 1})`)); i = j + 1;
  }
  return C.league(cj, rows);
}
const league = (world) => (leagues[world] ||= cellsOf(world));
async function honest(c) {
  const L = await league(c.world), pay = C.matrix(L, c.members);
  if (c.kind === "replay") return C.claim(C.fresh(C.LEGENDS + 1), pay, 0, c.steps, c.every);
  return C.claim(C.decode(Buffer.from(await qs(REALM, `StartHex(${c.id})`), "hex")), pay, c.base, c.steps, c.every);
}
const gens = (c, i) => [c.base + C.at(i, c.steps, c.every), c.base + C.at(i + 1, c.steps, c.every)];
const what = (c) => (c.kind === "replay" ? "replay of 1980 with " + (c.name || "league entry " + c.league) : "shared population run " + c.seq + ", generations " + c.base + " to " + (c.base + c.steps)) + " (" + c.world + " world)";

function challenge(c, interval, hr, claimed) {
  const args = [String(c.id), String(interval), C.hex(hr.states[interval]), C.csv(C.proof(claimed, interval)), C.hex(claimed[interval + 1]), C.csv(C.proof(claimed, interval + 1))];
  const pw = process.env.GNOKEY_PASSWORD;
  const cmd = ["maketx", "call", "-pkgpath", REALM, "-func", "Check", ...args.flatMap((x) => ["-args", x]), "-max-deposit", "2000000ugnot",
    "-gas-wanted", String(GAS), "-gas-fee", Math.ceil(GAS / 1000) + "ugnot", "-chainid", CHAIN, "-remote", RPC, "-broadcast", ...(pw ? ["--insecure-password-stdin"] : []), A.key];
  const [a, b] = gens(c, interval);
  console.log(`challenging claim ${c.id}, interval ${interval} (generations ${a} to ${b}) from key ${A.key}…`);
  const out = execFileSync(GNOKEY, cmd, { input: pw ? pw + "\n" : undefined, stdio: [pw ? "pipe" : "inherit", "pipe", "inherit"], encoding: "utf8", maxBuffer: 64 << 20 });
  const g = (re) => (re.exec(out) || [])[1];
  console.log(`  the chain says: ${g(/\("(\w+)" string\)/) || "(see below)"}; block ${g(/HEIGHT:\s+(\d+)/)}, gas used ${g(/GAS USED:\s+(\d+)/)}, tx ${g(/TX HASH:\s+(\S+)/)}`);
  if (!g(/HEIGHT:\s+(\d+)/)) console.log(out);
}

const head = await q(REALM, "ClaimsJSON(0,0)");
const claims = [];
for (let i = 0; i < head.len; i += 25) claims.push(...(await q(REALM, `ClaimsJSON(${i},25)`)).claims);
const pick = A.id != null ? claims.filter((c) => c.id === +A.id) : A.all ? claims : claims.filter((c) => c.status === "open");
console.log(`${REALM} at block ${head.height}: ${claims.length} claims, ${claims.filter((c) => c.status === "open").length} in their window. Checking ${pick.length}${A.id != null ? "" : A.all ? " (all)" : " (the open ones; --all for every claim)"}.`);
if (A.id != null && !pick.length) { console.error("no claim " + A.id); process.exit(2); }
if ((A.interval != null || A.challenge) && !A.key) { console.error("--interval and --challenge send a transaction: give --key NAME (a key in your gnokey keybase)"); process.exit(2); }
let wrong = 0, unread = 0;
for (const c of pick) {
  const tag = `#${c.id} ${what(c)}, ${c.status}${c.status === "open" ? " until block " + c.until : ""}`;
  if (c.status === "struck" || c.status === "void") { console.log(`${tag}: already ${c.status}${c.status === "struck" ? " at interval " + c.interval : " (built on claim " + c.voidBy + ")"}`); continue; }
  const claimed = await leavesOf(c);
  if (!claimed) { unread++; console.log(`${tag}: its checkpoints are not readable yet (indexer or block_results); try again in a minute`); continue; }
  const hr = await honest(c), bad = C.firstWrong(hr.leaves, claimed);
  if (bad === -1) console.log(`${tag}: RIGHT, all ${claimed.length} checkpoints match this recomputation`);
  else { wrong++; const [a, b] = gens(c, bad); console.log(`${tag}: WRONG from interval ${bad} (generations ${a} to ${b}): checkpoint ${bad + 1} differs`); }
  if (A.key && (A.id != null || A.challenge) && (bad !== -1 || A.interval != null)) {
    if (c.status !== "open") { console.log("  not challenged: its window has passed"); continue; }
    const iv = A.interval != null ? +A.interval : bad;
    if (!Number.isInteger(iv) || iv < 0 || iv + 1 >= c.points) { console.log(`  intervals are 0 to ${c.points - 2}`); continue; }
    if (!hr.leaves[iv].equals(claimed[iv])) { console.log(`  not challenged: checkpoint ${iv} is already wrong, so no true state proves it; challenge interval ${bad}`); continue; }
    challenge(c, iv, hr, claimed);
  }
}
console.log(wrong ? `${wrong} wrong claim(s) found.` : unread ? "No wrong claim among those read." : "No wrong claim.");
process.exit(wrong ? 1 : 0);
