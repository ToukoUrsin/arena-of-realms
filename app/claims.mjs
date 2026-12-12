// claims.mjs: the server's side of gno.land/r/<admin>/checked/ecology, where the ecology's runs are claims
// the chain checks on challenge (p/<admin>/claimcheck). Three jobs, every 30 s, from the treasury key:
//   poster    posts the claims the chain does not have yet: each finished entry's replay of 1980 in both
//             worlds, and each world's next shared-population run (computed here, tools/claims.mjs);
//   watcher   recomputes every open claim, whoever posted it, from the chain's own inputs (the league's
//             stored matches, the realm's start state) and challenges the first wrong interval of a wrong one;
//   releaser  takes back the bonds of claims whose window has passed (Release, which anyone may call).
// It also serves /api/eco/claims (every claim and its status, with blocks) and "Check it yourself"
// (POST /api/eco/claims/check: the treasury challenges the interval a visitor picks; capped per day).
import * as C from "../tools/claims.mjs";
import { LEGEND_NAMES, LEGEND_SLUGS } from "./game.mjs";
import { trialJSON, legendPayFromCells, runHeadline } from "../tools/replay.mjs";

const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";

// opts: { realm, leagues: { clean, noisy }, readOnly, prefix }: a second instance serves a past season's claims
// read-only (no posting, watching, releasing or "Check it yourself"), under prefix (e.g. /api/eco/s1)
export function claimsApi(h, opts = {}) {
  const REALM = opts.realm || process.env.CHECKED || `gno.land/r/${ADMIN}/checked/ecology`;
  const HASHCHAIN = process.env.HASHCHAIN || `gno.land/r/${ADMIN}/checked/hashchain`;
  const INDEXER = process.env.GNO_INDEXER || "https://indexer.onyx.testnets.gno.land/graphql/query";
  const LEAGUES = opts.leagues || { clean: process.env.ECOLEAGUE || `gno.land/r/${ADMIN}/ecoleague/v1`, noisy: process.env.NOISY_LEAGUE || `gno.land/r/${ADMIN}/noisy/league` };
  const RO = !!opts.readOnly, PRE = opts.prefix || "/api/eco";
  // the realm's name on the page (checked/ecology, season2/claims) and its season (1: checked/ecology)
  const SOURCE = REALM.replace(/^gno\.land\/r\/g1[0-9a-z]+\//, ""), SEASON = /season2\//.test(REALM) ? 2 : 1;
  const BOND = 1_000_000, POST_GAS = 200_000_000, CHECK_GAS = 1_500_000_000, RELEASE_GAS = 100_000_000;
  const POSTING = !RO && process.env.CLAIMS_POST !== "off", WATCHING = !RO && process.env.CLAIMS_WATCH !== "off";
  const RESERVE = +process.env.CLAIMS_RESERVE || 20_000_000; // the treasury keeps this much for the leagues
  const CHECKS_PER_IP = +process.env.CLAIMS_CHECKS_PER_IP || 3, CHECKS_PER_DAY = +process.env.CLAIMS_CHECKS_PER_DAY || 40;
  const { abci, unq, cached } = h;
  const q = async (pkg, expr) => { const s = unq(await abci("vm/qeval", pkg + "." + expr)); return s === "null" ? null : JSON.parse(s); };
  const qs = async (pkg, expr) => unq(await abci("vm/qeval", pkg + "." + expr));

  const st = { claims: [], height: 0, len: 0, released: 0, window: 300, at: 0, error: null };
  const leavesOf = new Map();  // claim id -> Buffer[] (the claim's leaves, from its post transaction)
  const honestOf = new Map();  // claim id -> the honest run (C.claim) of the claim's inputs
  const verdict = new Map();   // claim id -> { result: "right" | "wrong", interval, at }
  const log = [];              // this server's claim transactions: { what, id, interval, height, gasUsed, hash, result, at }
  const note = (x) => { log.push({ ...x, at: new Date().toISOString() }); if (log.length > 400) log.shift(); };

  // ---- reading
  async function refresh() {
    const head = await q(REALM, "ClaimsJSON(0,0)");
    const out = [];
    for (let i = 0; i < head.len; i += 25) out.push(...(await q(REALM, `ClaimsJSON(${i},25)`)).claims);
    Object.assign(st, { claims: out, height: head.height, len: head.len, released: head.released, window: head.window, at: Date.now() });
    return st;
  }
  // each league's stored matches, kept 20 s; fresh: read now (a release posts its entry's claims right after its Play).
  // A season 2 league's CellsJSON holds the live field's rows only; the rows of members out of the field never change
  // once their join is over, so they are read once (RowsJSON, 25 a query) and kept (extraRows)
  const cellsAt = new Map(), rowsKept = { clean: {}, noisy: {} };
  async function withRows(world, cj) {
    if (!cj || !cj.sparse) return cj;
    const kept = rowsKept[world], miss = C.missingRows(cj, kept);
    for (let i = 0; i < miss.length; ) {
      const from = miss[i], got = await q(LEAGUES[world], `RowsJSON(${from},25)`);
      Object.assign(kept, got);
      while (i < miss.length && miss[i] < from + 25) i++;
    }
    cj.extraRows = kept;
    return cj;
  }
  const cells = (world, fresh = false) => {
    const c = cellsAt.get(world);
    if (!fresh && c && Date.now() - c.at < 20_000) return c.p;
    const p = q(LEAGUES[world], "CellsJSON()").then((cj) => withRows(world, cj));
    cellsAt.set(world, { p, at: Date.now() }); p.catch(() => cellsAt.delete(world));
    return p;
  };
  const status = (c) => c.status;
  const live = (c) => c && c.status !== "struck" && c.status !== "void";

  // the leaves a claim was posted with: the post transaction's arguments (the realm stores only their
  // Merkle root), from the tx indexer, else the ClaimPosted event of the block
  async function leaves(c) {
    if (leavesOf.has(c.id)) return leavesOf.get(c.id);
    const fin = c.final, check = (lv) => lv.length === c.points && C.leaf(lv.length - 1, Buffer.from(fin, "hex")).equals(lv[lv.length - 1]);
    let found = null;
    try {
      const query = `{ getTransactions(where: { block_height: { eq: ${c.posted} }, messages: { value: { MsgCall: { pkg_path: { eq: "${REALM}" } } } } }) { success messages { value { ... on MsgCall { func args } } } } }`;
      const r = await fetch(INDEXER, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(10_000) }).then((x) => x.json());
      for (const t of r?.data?.getTransactions || []) for (const m of t.messages || []) {
        const v = m.value || {};
        if (!t.success || !/^Post(Replay|Population)$/.test(v.func || "")) continue;
        const a = v.args || [], i = v.func === "PostReplay" ? 3 : 2;
        if (a[i - 1] !== fin) continue;
        const lv = String(a[i]).split(",").map((x) => Buffer.from(x, "hex"));
        if (check(lv)) found = lv;
      }
    } catch {}
    if (!found) {
      try {
        const r = await fetch(h.rpc.replace(/\/?$/, "/") + "block_results?height=" + c.posted, { signal: AbortSignal.timeout(10_000) }).then((x) => x.json());
        for (const tx of r?.result?.results?.deliver_tx || []) for (const e of tx.ResponseBase?.Events || tx.Events || tx.events || []) {
          const attrs = Object.fromEntries((e.attrs || e.attributes || []).map((a) => [a.key, a.value]));
          if (e.type === "ClaimPosted" && +attrs.id === c.id) { const lv = String(attrs.leaves).split(",").map((x) => Buffer.from(x, "hex")); if (check(lv)) found = lv; }
        }
      } catch {}
    }
    if (found) leavesOf.set(c.id, found);
    return found;
  }

  // the honest run of a claim's inputs: the league's stored matches and the start state the realm computed
  async function honest(c) {
    if (honestOf.has(c.id)) return honestOf.get(c.id);
    const L = C.league(await cells(c.world));
    let r;
    if (c.kind === "replay") r = C.claim(C.fresh(C.LEGENDS + 1), C.matrix(L, c.members), 0, c.steps, c.every);
    else {
      const start = C.decode(Buffer.from(await qs(REALM, `StartHex(${c.id})`), "hex"));
      r = C.claim(start, C.matrix(L, c.members), c.base, c.steps, c.every);
    }
    honestOf.set(c.id, r);
    return r;
  }

  // ---- transactions: the treasury key; the noisy world's claims are posted from the noisy lane's key (the
  // treasury's second address, h.getLane), so posting them never waits behind the clean world's transactions
  const keyFor = (world) => (world === "noisy" && h.getLane ? h.getLane() : h.getTreasury());
  async function tx(func, args, { send = 0, max = POST_GAS, world = "clean" } = {}) {
    const key = await keyFor(world);
    return h.locked(key.name, () => h.call(key, func, args, { pkg: REALM, max, send, deposit: 2_000_000 })); // a ceiling: the chain charges what is stored
  }
  async function challenge(c, interval, honestRun, claimed, why) {
    const args = [String(c.id), String(interval), C.hex(honestRun.states[interval]), C.csv(C.proof(claimed, interval)), C.hex(claimed[interval + 1]), C.csv(C.proof(claimed, interval + 1))];
    const r = await tx("Check", args, { max: CHECK_GAS });
    note({ what: why, id: c.id, topic: c.topic, interval, height: r.height, gasUsed: r.gasUsed, hash: r.hash, result: r.result });
    return r;
  }

  // ---- the watcher
  // watchOne: recompute claim c and challenge it if it is wrong and still open; force recomputes a settled
  // claim too (the poster builds only on a parent it has recomputed, also after a restart)
  async function watchOne(c, force = false) {
    if (verdict.has(c.id) || (c.status !== "open" && !(force && live(c)))) return;
    const claimed = await leaves(c);
    if (!claimed) return; // the indexer has not seen the post yet: next round
    let hr;
    try { hr = await honest(c); } catch (e) { note({ what: "watcher", id: c.id, error: "could not recompute: " + String(e.message || e).slice(0, 200) }); return; }
    const bad = C.firstWrong(hr.leaves, claimed);
    if (bad === -1) { verdict.set(c.id, { result: "right", at: new Date().toISOString() }); return; }
    verdict.set(c.id, { result: "wrong", interval: bad, at: new Date().toISOString() });
    if (c.status !== "open") { note({ what: "watcher found a wrong claim after its window", id: c.id, topic: c.topic, interval: bad }); return; }
    note({ what: "watcher found a wrong claim", id: c.id, topic: c.topic, interval: bad });
    try { await challenge(c, bad, hr, claimed, "watcher"); }
    catch (e) { verdict.delete(c.id); note({ what: "watcher", id: c.id, interval: bad, error: String(e.message || e).slice(0, 300) }); }
  }
  async function watch() { for (const c of st.claims) await watchOne(c); }

  // ---- the releaser
  async function release() {
    const c = st.claims[st.released];
    if (!c || st.height < c.until) return;
    const r = await tx("Release", ["50"], { max: RELEASE_GAS });
    note({ what: "release", id: c.id, height: r.height, gasUsed: r.gasUsed, hash: r.hash, result: r.result });
  }

  // ---- the poster: what the chain should have and has not. It builds a population run only on a parent
  // the watcher has recomputed and found right, so a wrong claim (anyone's) is never extended by this server.
  function missingReplays(world, L) {
    const out = [];
    for (let l = C.LEGENDS; l < L.done; l++) {
      if (L.benched(l)) continue;
      const last = [...st.claims].reverse().find((c) => c.topic === world + "/replay/" + l);
      if (!live(last)) out.push(l);
    }
    return out;
  }
  function popTip(world) {
    const latest = [];
    for (const c of st.claims) if (c.world === world && c.kind === "population") latest[c.seq] = c;
    let s = 0;
    while (s < latest.length && live(latest[s])) s++;
    return { seq: s, parent: s > 0 ? latest[s - 1] : null };
  }
  async function afford(world, n) {
    // the noisy lane pays n bonds, up to n storage deposits of 2 GNOT and the fees; it is filled first if below that
    const key = world === "noisy" && h.getLane ? await h.getLane(n * (BOND + 2_000_000) + n * POST_GAS / 1000 + 1_000_000) : await keyFor(world);
    const need = world === "noisy" ? n * (BOND + 2_000_000) + n * POST_GAS / 1000 : n * BOND + RESERVE;
    if ((await h.balance(key.addr)) < need) throw new Error(world === "noisy" ? "the noisy lane's key is below what " + n + " bonds need" : "the treasury is below its reserve for claims");
  }
  // send: up to 4 claims in one transaction (one block for an entry's replay and its population run)
  async function send(world, items) {
    const t0 = Date.now(), key = await keyFor(world);
    await afford(world, items.length);
    const calls = items.map((it) => it.kind === "replay"
      ? { func: "PostReplay", args: [world, it.entry, C.hex(it.run.final), C.csv(it.run.leaves), ""], pkg: REALM, send: BOND, deposit: 2_000_000 }
      : { func: "PostPopulation", args: [world, C.hex(it.run.final), C.csv(it.run.leaves), ""], pkg: REALM, send: BOND, deposit: 2_000_000 });
    const r = await h.locked(key.name, () => h.callMany(key, calls, { max: POST_GAS * calls.length }));
    for (const it of items) note({ what: "post", world, kind: it.kind, ...it.label, height: r.height, gasUsed: r.gasUsed, hash: r.hash, ms: Date.now() - t0, inTx: items.length > 1 ? items.length : undefined });
    await refresh();
    for (const it of items) {
      const mine = [...st.claims].reverse().find((c) => c.world === world && c.kind === it.kind && c.posted === r.height && c.final === C.hex(it.run.final));
      if (mine) leavesOf.set(mine.id, it.run.leaves); // the leaves this server just posted (the indexer may lag); the watcher still recomputes the claim
    }
    return r;
  }
  // post: every claim world still lacks, in order; one queue per world (each world posts from its own key)
  const posting = { clean: Promise.resolve(), noisy: Promise.resolve() };
  function post(world, fresh = false) { const p = posting[world].catch(() => {}).then(() => postNow(world, fresh)); posting[world] = p; return p; }
  async function postNow(world, fresh) {
    if (fresh) await refresh();
    const L = C.league(await cells(world, fresh));
    const items = [];
    for (const l of missingReplays(world, L)) items.push({ kind: "replay", run: C.replay(L, l), label: { league: l }, entry: L.members[l].id });
    // the population chain: built on a parent the watcher has recomputed and found right, then each next run on
    // the one before it (the runs are this server's own, from the same stored matches)
    const { seq, parent } = popTip(world);
    let par = null, ok = true;
    if (parent) {
      await watchOne(parent, true);
      ok = verdict.get(parent.id)?.result === "right"; // not recomputed yet, or wrong: next round
      par = ok && { seq: parent.seq, members: parent.members, next: parent.seq === 0 ? C.LEGENDS : parent.league + 1, base: parent.base, steps: parent.steps, final: Buffer.from(parent.final, "hex") };
    }
    for (let guard = 0; ok && guard < 60; guard++) {
      const run = C.population(L, par);
      if (!run) break;
      items.push({ kind: "population", run, label: { seq: run.seq, league: run.l } });
      par = run;
    }
    for (let i = 0; i < items.length; i += 4) await send(world, items.slice(i, i + 4));
    return items.length;
  }
  // postFor: post now what world lacks, reading the league fresh, and return entry's two claims (its replay and
  // the first population run that holds it). The league is read again for up to 8 s when the node read is a block
  // behind the entry's Play.
  async function postFor(world, entry) {
    const t0 = Date.now();
    for (;;) {
      await post(world, true);
      const cj = await cells(world), l = cj.members.findIndex((m) => m.id === entry);
      const replay = l >= 0 ? [...st.claims].reverse().find((c) => c.topic === world + "/replay/" + l && live(c)) : null;
      const population = l >= 0 ? st.claims.find((c) => c.world === world && c.kind === "population" && live(c) && c.members.includes(l)) : null;
      if ((replay && population) || Date.now() - t0 > 8_000) return { replay, population, league: l };
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  let busy = null;
  async function tick() {
    if (busy) return busy;
    busy = (async () => {
      try {
        await refresh();
        if (!h.hasTreasury()) return;
        if (WATCHING) await watch();
        await release().catch((e) => note({ what: "release", error: String(e.message || e).slice(0, 300) }));
        if (POSTING) await Promise.all(["clean", "noisy"].map((w) => post(w).catch((e) => note({ what: "post", world: w, error: String(e.message || e).slice(0, 300) }))));
        st.error = null;
      } catch (e) { st.error = String(e.message || e).slice(0, 300); }
    })().finally(() => { busy = null; });
    return busy;
  }
  if (!RO && process.env.CLAIMS !== "off") { setTimeout(tick, 15_000); setInterval(tick, 30_000); }

  // ---- a replay from its claim, in ecology/v2's JSON shape, for entries whose replay is a claim only
  const replayMemo = new Map();
  async function replayJSON(world, id) {
    if (!st.claims.length) await refresh();
    const cj = await cells(world), L = C.league(cj), l = cj.members.findIndex((m) => m.id === id);
    if (l < C.LEGENDS) return null;
    const c = [...st.claims].reverse().find((x) => x.topic === world + "/replay/" + l && live(x));
    if (!c) return null;
    if (replayMemo.has(c.id)) { const r = { ...replayMemo.get(c.id) }; r.claim = { ...r.claim, status: c.status }; return r; }
    const legends = cj.members.slice(0, C.LEGENDS).map((m) => ({ id: m.id, name: m.name || m.id }));
    const cell = (i, j) => L.cell(i, j);
    const t = { id, name: c.name, opp: [...Array(C.LEGENDS).keys()], mine: [], theirs: [], moves: [], self: cell(l, l)[0], selfMoves: cell(l, l)[1] };
    for (let j = 0; j < C.LEGENDS; j++) { t.mine.push(cell(l, j)[0]); t.theirs.push(cell(j, l)[0]); t.moves.push(cell(l, j)[1]); }
    const r = JSON.parse(trialJSON(t, legendPayFromCells(cj), legends));
    delete r.forecast; delete r.note;
    const fin = C.decode(Buffer.from(c.final, "hex"));
    const same = r.programs.every((p, k) => Number(C.fixed(fin.sh[k], 9)) === Number(p.share));
    Object.assign(r, { league: l, finished: c.posted, claim: { id: c.id, status: c.status, posted: c.posted, until: c.until, poster: c.poster, struckAt: c.struckAt, checks: c.checks, realm: REALM, matchesClaim: same },
      source: "the claim's final state is on chain (" + REALM + ", claim " + c.id + "); the 10-generation history rows are this server's run of the same arithmetic (tools/replay.mjs), which reaches the same final state" });
    r.headline = runHeadline(r);
    replayMemo.set(c.id, r);
    return r;
  }

  // ---- an entry's place in its world's shared population, from the latest population claim that holds it
  async function programOf(world, id) {
    if (!st.claims.length) await refresh();
    const cj = await cells(world), l = cj.members.findIndex((m) => m.id === id);
    if (l < 0) return null;
    const c = [...st.claims].reverse().find((x) => x.world === world && x.kind === "population" && live(x) && x.members.includes(l));
    if (!c) return null;
    const k = c.members.indexOf(l), s = C.decode(Buffer.from(c.final, "hex"));
    const named = st.claims.find((x) => x.world === world && x.league === l && x.name);
    return { program: { id, name: (named && named.name) || id, share: C.fixed(s.sh[k], 9), peak: C.fixed(s.pk[k], 9), peakGen: s.pg[k], extinctGen: s.bl[k], gen: c.base + c.steps },
      claim: { id: c.id, status: c.status, posted: c.posted, until: c.until, poster: c.poster, struckAt: c.struckAt, checks: c.checks, realm: REALM }, page: h.gnoweb + "/r/" + REALM.replace(/^gno\.land\/r\//, "") };
  }

  // ---- "Check it yourself"
  const day = { d: "", n: 0, ip: new Map() };
  if (h.persist) h.persist("checks-quota", () => ({ d: day.d, n: day.n, ip: h.asMap(day.ip) }), (o) => Object.assign(day, { d: o.d, n: o.n, ip: new Map(o.ip) }));
  async function checkYourself(req, body) {
    const ip = h.clientIp(req), d = new Date().toISOString().slice(0, 10);
    if (day.d !== d) Object.assign(day, { d, n: 0, ip: new Map() });
    if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key; call Check on " + REALM + " with gnokey"), { code: 503 });
    if (day.n >= CHECKS_PER_DAY) throw Object.assign(new Error(`today's ${CHECKS_PER_DAY} checks are used up (testnet GNOT is limited); call Check on ${REALM} with gnokey`), { code: 429 });
    if ((day.ip.get(ip) || 0) >= CHECKS_PER_IP) throw Object.assign(new Error(`you have run ${CHECKS_PER_IP} checks today (UTC); call Check on ${REALM} with gnokey for more`), { code: 429 });
    const id = +body.id, interval = +body.interval;
    if (!st.claims.length || id >= st.claims.length) await refresh();
    const c = st.claims[id];
    if (!Number.isInteger(id) || !c) throw Object.assign(new Error("no claim " + body.id), { code: 400 });
    if (!Number.isInteger(interval) || interval < 0 || interval + 1 >= c.points) throw Object.assign(new Error(`claim ${id} has intervals 0 to ${c.points - 2}`), { code: 400 });
    const claimed = await leaves(c);
    if (!claimed) throw Object.assign(new Error("the claim's checkpoints are not readable yet (the indexer is behind); try again in a minute"), { code: 503 });
    const hr = await honest(c);
    if (!hr.leaves[interval].equals(claimed[interval])) {
      const w = C.firstWrong(hr.leaves, claimed);
      throw Object.assign(new Error(`the claim's checkpoint ${interval} is not what the arithmetic gives (its first wrong interval is ${w}), so no true state matches it; pick an interval up to ${w}`), { code: 400 });
    }
    day.n++; day.ip.set(ip, (day.ip.get(ip) || 0) + 1);
    const r = await challenge(c, interval, hr, claimed, "check-yourself");
    refresh().catch(() => {});
    return { id, interval, result: r.result, height: r.height, gasUsed: r.gasUsed, hash: r.hash, generations: [c.base + C.at(interval, c.steps, c.every), c.base + C.at(interval + 1, c.steps, c.every)], realm: REALM };
  }

  // ---- the shared population as one run: every live population claim of a world, in order, recomputed here
  // from the league's stored matches (tools/claims.mjs, the code the poster and the watcher use) with its state
  // every 25 generations; each recomputed claim must end on the final the chain holds, else the run stops at
  // the claim before it. Kept between calls and extended when a new claim is posted.
  const popViews = new Map(); // "world:stride" -> { t, p }: the answer, kept 15 s
  const popRuns = { clean: { ids: [], runs: [] }, noisy: { ids: [], runs: [] } };
  const ONE = 1n << 40n, u16 = (x) => Number((x * 65535n + ONE / 2n) >> 40n);
  async function popRun(world) {
    if (!st.claims.length || Date.now() - st.at > 15_000) await (busy || refresh()).catch(() => {});
    const latest = [];
    for (const c of st.claims) if (c.world === world && c.kind === "population") latest[c.seq] = c;
    const chain = [];
    for (let s = 0; s < latest.length && live(latest[s]); s++) chain.push(latest[s]);
    const P = popRuns[world];
    let keep = 0;
    while (keep < P.ids.length && keep < chain.length && P.ids[keep] === chain[keep].id) keep++;
    P.ids.length = keep; P.runs.length = keep;
    let cj = null, stop = null;
    if (keep < chain.length) {
      cj = await cells(world);
      const L = C.league(cj);
      for (let s = keep; s < chain.length; s++) {
        // season 2: the programs the claim itself removed (its dropped list), not who is out of the field now
        const run = C.population(L, P.runs[s - 1] || null, L.season === 2 && s > 0 ? chain[s].dropped || [] : undefined);
        if (!run || C.hex(run.final) !== chain[s].final) { stop = chain[s]; break; }
        P.runs.push(run); P.ids.push(chain[s].id);
        await new Promise((r) => setImmediate(r)); // let requests in between claims
      }
    }
    return { chain: chain.slice(0, P.runs.length), runs: P.runs, stop, cj: cj || (await cells(world)) };
  }
  async function popView(world, stride) {
    const { chain, runs, stop, cj } = await popRun(world);
    if (!runs.length) return null;
    const tip = chain.at(-1), last = runs.at(-1);
    // every program that was in the population, in the order it came in (season 1: the last run's members; in
    // season 2 a program that left the field leaves the next run's state, and keeps its row here with share 0)
    const members = [], at = new Map();
    for (const r of runs) for (const l of r.members) if (!at.has(l)) { at.set(l, members.length); members.push(l); }
    const n = members.length, inRun = runs.map((r) => r.members.map((l) => at.get(l)));
    const named = (l) => st.claims.find((x) => x.world === world && x.league === l && x.name);
    const ids = members.map((l) => (cj.members[l] || {}).id || String(l));
    const names = members.map((l, k) => (named(l) && named(l).name) || (l < C.LEGENDS ? LEGEND_NAMES[LEGEND_SLUGS.indexOf(ids[k].replace(/^1980\//, ""))] || ids[k] : ids[k].split("/").pop()));
    // rows: generation, then each program's share in 1/65535 (0 before it entered and after it left); one row every
    // 25 generations; an entry's generation has the row after it joined at 1%
    const rows = [];
    runs.forEach((r, i) => r.states.forEach((b, c) => {
      if (c === r.states.length - 1 && i < runs.length - 1) return; // the next claim starts at this generation
      const s = C.decode(b), row = new Array(n + 1).fill(0);
      row[0] = C.at(c, r.steps, r.every) + r.base;
      for (let k = 0; k < s.sh.length; k++) row[1 + inRun[i][k]] = u16(s.sh[k]);
      rows.push(row);
    }));
    // each program's last state: the final state of the last run that held it; leftGen: the generation the run
    // that no longer holds it starts at (-1: still in)
    const lastOf = new Map(), startOf = new Map(), finals = runs.map((r) => C.decode(r.final));
    runs.forEach((r, i) => { if (r.l >= 0) startOf.set(r.l, r.base); r.members.forEach((l, k) => lastOf.set(l, { i, k })); });
    const programs = members.map((l, k) => {
      const m = cj.members[l] || {}, { i, k: kk } = lastOf.get(l), s = finals[i], out = i < runs.length - 1;
      const leftGen = out ? runs[i + 1].base : -1, ext = s.bl[kk];
      let taker = "";
      if (ext >= 0) { // the program that gained most between this one's peak and its extinction
        const a = rows.findIndex((r) => r[0] >= s.pg[kk]), b = rows.findIndex((r) => r[0] >= ext);
        if (a >= 0 && b > a) { let best = 0; for (let j = 0; j < n; j++) if (j !== k && rows[b][1 + j] - rows[a][1 + j] > best) { best = rows[b][1 + j] - rows[a][1 + j]; taker = ids[j]; } }
      }
      return { k, league: l, id: ids[k], name: names[k], author: l < C.LEGENDS ? "" : (/^gno\.land\/r\/(g1[0-9a-z]+)\//.exec(ids[k]) || [])[1] || "", legend: l < C.LEGENDS ? 1 : 0,
        startGen: l < C.LEGENDS ? 0 : startOf.get(l) ?? 0, startShare: l < C.LEGENDS ? 1 / C.LEGENDS : 0.01,
        share: out ? 0 : Number(C.fixed(s.sh[kk], 9)), shareExact: out ? 0 : Number(s.sh[kk]), peak: Number(C.fixed(s.pk[kk], 9)), peakGen: s.pg[kk], extinctGen: ext, taker,
        // benchedGen: season 1, the generation a benched entry's share was dropped; season 2, the generation the run that no
        // longer holds it starts at (it was benched, or it retired from the field: retired)
        benchedGen: SEASON === 2 ? leftGen : +m.benched ? (startOf.get(l) ?? -1) : -1, retired: +m.retired ? 1 : 0, enteredHeight: m.joined || 0 };
    });
    const pay = C.matrix(C.league(cj), members).map((r) => r.map(Number));
    const f = Math.max(1, Math.floor(+stride || 1)), out = rows.filter((r, i) => i % f === 0 || i === rows.length - 1);
    return { world, source: SOURCE, season: SEASON, claim: tip.id, claims: chain.map((c) => c.id), status: tip.status, posted: tip.posted, until: tip.posted + st.window, height: st.height,
      poster: tip.poster, gen: tip.base + tip.steps, every: C.POP_EVERY, stride: f, unit: 65535, entryShare: 0.01, left: 0, leagueDone: n, live: last.members.length, stoppedAt: stop ? stop.id : undefined,
      programs, matrix: { payOne: 1048576, ids, pay }, hist: { unit: 65535, every: C.POP_EVERY, stride: f, ids, names, rows: out } };
  }
  // gas per transaction, measured from every successful transaction to this realm since its first claim (the tx
  // indexer), not only this server's log since its last restart: posts (1 to 4 claims a transaction), challenges
  // (Check, by anyone) and bond returns (Release); kept 10 minutes
  let gasAt = 0, gasP = null;
  async function gasAll() {
    if (gasP && Date.now() - gasAt < 600_000) return gasP;
    gasAt = Date.now();
    gasP = (async () => {
      const from = st.claims.length ? st.claims[0].posted : 0;
      if (!from) return null;
      const seen = new Map();
      for (let h = from - 1, i = 0; i < 40; i++) {
        const query = `{ getTransactions(where: { block_height: { gt: ${h} }, success: { eq: true }, messages: { value: { MsgCall: { pkg_path: { eq: "${REALM}" } } } } }, order: { heightAndIndex: ASC }, limit: 500) { hash block_height gas_used messages { value { ... on MsgCall { func pkg_path } } } } }`;
        const r = await fetch(INDEXER, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(15_000) }).then((x) => x.json());
        if (r.errors) throw new Error(JSON.stringify(r.errors).slice(0, 200));
        const xs = r.data?.getTransactions || [];
        for (const t of xs) seen.set(t.hash, t);
        if (xs.length < 500) break;
        h = xs.at(-1).block_height - 1;
      }
      const k = { post: [], replay1: [], pop1: [], check: [], release: [] }, per = new Set();
      let lo = Infinity, hi = 0;
      for (const t of seen.values()) {
        const fs = t.messages.map((m) => (m.value && m.value.pkg_path === REALM ? m.value.func : null));
        if (!fs.length || fs.some((f) => !f)) continue; // only transactions whose every message calls this realm
        const g = +t.gas_used;
        lo = Math.min(lo, t.block_height); hi = Math.max(hi, t.block_height);
        if (fs.every((f) => /^Post(Replay|Population)$/.test(f))) {
          k.post.push(g); per.add(fs.length);
          if (fs.length === 1) (fs[0] === "PostReplay" ? k.replay1 : k.pop1).push(g);
        } else if (fs.length === 1 && fs[0] === "Check") k.check.push(g);
        else if (fs.length === 1 && fs[0] === "Release") k.release.push(g);
      }
      const mm = (xs) => (xs.length ? { n: xs.length, min: Math.min(...xs), max: Math.max(...xs) } : null);
      return { source: "tx indexer", from: lo, to: hi, post: mm(k.post), claimsPerPost: [...per].sort((a, b) => a - b), replay1: mm(k.replay1), pop1: mm(k.pop1), check: mm(k.check), release: mm(k.release) };
    })();
    gasP.catch(() => { gasAt = 0; });
    return gasP;
  }
  const view = (c) => ({ id: c.id, topic: c.topic, world: c.world, kind: c.kind, entry: c.entry, name: c.name, league: c.league, seq: c.seq, status: c.status, note: c.note,
    poster: c.poster, bond: c.bond, posted: c.posted, until: c.until, steps: c.steps, every: c.every, points: c.points, base: c.base, parent: c.parent, root: c.root,
    struckAt: c.struckAt, interval: c.interval, challenger: c.challenger, voidBy: c.voidBy, checks: c.checks, lastCheck: c.lastCheck, late: c.late, released: c.released,
    members: c.members.length, dropped: c.dropped && c.dropped.length ? c.dropped : undefined, watcher: verdict.get(c.id) || null });
  return {
    tick, post, postFor, replayJSON, programOf, refresh, cells, state: st, log, realm: REALM, season: SEASON, page: h.gnoweb + "/r/" + REALM.replace(/^gno\.land\/r\//, ""),
    _probe: async (c) => { const lv = await leaves(c), hr = await honest(c); return { leaves: lv && lv.length, firstWrong: lv ? C.firstWrong(hr.leaves, lv) : null }; },
    handlers: {
      [`GET ${PRE}/claims`]: async () => {
        if (!st.claims.length || Date.now() - st.at > 15_000) await (busy || refresh()).catch(() => {});
        return { realm: REALM, season: SEASON, readOnly: RO || undefined, page: h.gnoweb + "/r/" + REALM.replace(/^gno\.land\/r\//, ""), hashchain: HASHCHAIN, height: st.height, window: st.window, minBond: BOND, released: st.released,
          claims: st.claims.map(view), log: log.slice(-60), gas: await Promise.race([gasAll(), new Promise((r) => setTimeout(() => r(null), 4000))]).catch(() => null), error: st.error, checksLeftToday: Math.max(0, CHECKS_PER_DAY - (day.d === new Date().toISOString().slice(0, 10) ? day.n : 0)) };
      },
      ...(RO ? {} : { "POST /api/eco/claims/check": async (req) => checkYourself(req, await h.body(req)) }),
      // the shared population as one run (see popView); ?world=clean|noisy, ?stride= thins the rows
      [`GET ${PRE}/pop`]: async (req, res, url) => {
        const world = url.searchParams.get("world") || "clean";
        if (!["clean", "noisy"].includes(world)) throw Object.assign(new Error("world is clean or noisy"), { code: 400 });
        const s = +(url.searchParams.get("stride") || 1);
        if (!Number.isInteger(s) || s < 1 || s > 1000) throw Object.assign(new Error("stride is a whole number from 1 to 1000"), { code: 400 });
        const k = world + ":" + s, c = popViews.get(k);
        if (c && Date.now() - c.t < 15_000) return c.p;
        const p = popView(world, s); popViews.set(k, { t: Date.now(), p }); p.catch(() => popViews.delete(k));
        return p;
      },
      // the shared population now: the final state of each world's latest live population claim
      [`GET ${PRE}/live`]: async () => {
        if (!st.claims.length || Date.now() - st.at > 15_000) await (busy || refresh()).catch(() => {});
        const one = async (world) => {
          const tip = popTip(world).parent;
          if (!tip) return null;
          const cj = await cells(world), s = C.decode(Buffer.from(tip.final, "hex"));
          const programs = tip.members.map((l, k) => { const m = cj.members[l] || {}, named = st.claims.find((x) => x.world === world && x.league === l && x.name);
            return { id: m.id || String(l), name: (named && named.name) || m.name || (m.id || "").split("/").pop(), share: Number(C.fixed(s.sh[k], 9)), extinctGen: s.bl[k], legend: l < C.LEGENDS }; })
            .sort((a, b) => b.share - a.share);
          return { world, claim: tip.id, status: tip.status, posted: tip.posted, gen: tip.base + tip.steps, members: programs.length, alive: programs.filter((p) => p.extinctGen < 0).length, programs };
        };
        const [clean, noisy] = await Promise.all(["clean", "noisy"].map((w) => one(w).catch(() => null)));
        return { realm: REALM, season: SEASON, page: h.gnoweb + "/r/" + REALM.replace(/^gno\.land\/r\//, ""), height: st.height, clean, noisy };
      },
    },
  };
}
