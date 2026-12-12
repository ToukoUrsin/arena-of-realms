// eco.mjs: the ecology endpoints of the Arena of Realms server (/api/eco/*).
// Everything is read from the chain: the league gno.land/r/<admin>/ecoleague/v1
// the shared population gno.land/r/<admin>/ecology/v1 and every entry's own replay of
// 1980, gno.land/r/<admin>/ecology/v2, through vm/qeval. The free
// dry run (tools/ecodry) runs those realms' own code on this server, on their
// state read from the chain. Shapes: docs/ecology-api.md.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { runHeadline, memberPay, why } from "../tools/replay.mjs";
import { isTestRelease, markLine, addTest } from "./ours.mjs";
import { approverStatus, blockTime } from "./approver.mjs";
import { slotInfo, tableFromBody, ruleBodyTable, learnTable, readTable, tableBody, slotSource } from "./tables.mjs";

const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const ID_RE = /^(?:1980\/[a-z]{2,30}|gno\.land\/r\/[a-z0-9_]+(?:\/[a-z0-9_]+){1,4})$/;
const PATH_RE = /^gno\.land\/r\/g1[02-9ac-hj-np-z]{38}(?:\/[a-z0-9_]+){1,4}$/;
const SRC = path.join(os.tmpdir(), "eco-src");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// h: the server's helpers (see server.mjs, "ecology").
export function ecoApi(h) {
  // h.env: settings that replace the process environment's (the read-only season 1 view under /api/eco/s1, server.mjs)
  const ENV = { ...process.env, ...(h.env || {}) };
  const ECO = ENV.ECOLOGY || `gno.land/r/${ADMIN}/ecology/v1`;
  const LEAGUE = ENV.ECOLEAGUE || `gno.land/r/${ADMIN}/ecoleague/v1`;
  // the season releases enter (ECO_SEASON=2: season 2's leagues and claims, gno/r/<admin>/season2); season 1's
  // leagues (ecoleague/v1, noisy/league) are full at 45 entries and stay as history
  const SEASON = +ENV.ECO_SEASON || 1;
  // ECO_SEASON=auto (h.season, app/server.mjs): season 1 keeps its last switchAt places for releases under way
  const AUTO = !!(h.season && h.season.auto), RESERVE_S1 = AUTO && SEASON === 1 ? h.season.switchAt : 0;
  let live2At = 0, live2 = false;
  const season2Ready = async () => { if (!AUTO) return false; if (Date.now() - live2At > 60_000) { live2 = await h.season.season2Live(); live2At = Date.now(); } return live2; };
  const lname = (p) => p.replace(/^gno\.land\/r\/g1[0-9a-z]+\//, "");
  const ECO2 = ENV.ECOLOGY2 || `gno.land/r/${ADMIN}/ecology/v2`;
  const ECODRY = ENV.ECODRY || "";
  const ECO_NEED = +ENV.ECO_NEED || 15_000_000;       // what one guest entry may cost the treasury in both worlds: matches, 1,000 generations in each realm, storage (the noisy world measured 4.1 to 5 GNOT per entry plus its replay's 1.3)
  const LIVE_WAIT_MS = +ENV.LIVE_WAIT_MS || 90 * 60_000, RESUME_BLOCKS = +ENV.RESUME_BLOCKS || 8000;
  const IDXQ = ENV.GNO_INDEXER || "https://indexer.onyx.testnets.gno.land/graphql/query";
  // " (Onyx's package checker last ran N min ago)": why the approver is slow, when it says so
  const approverWhy = (a) => (a && a.checker && a.checker.lastPass && a.degraded ? " (Onyx's package checker has not run since " + new Date(a.checker.lastPass).toISOString().slice(11, 16) + " UTC)" : "");
  const ECO_DAILY_ENTRIES = +ENV.ECO_DAILY_ENTRIES || 4, ECO_IP_ENTRIES = +ENV.ECO_IP_ENTRIES || 2;
  const ECO_DAILY_BUDGET = +ENV.ECO_DAILY_BUDGET || 60_000_000; // ugnot the treasury may spend on the ecology per UTC day
  const PLAY_GAS = 2_900_000_000;
  const { abci, unq, bad, cached } = h;
  const q = async (pkg, expr) => {
    const s = unq(await abci("vm/qeval", pkg + "." + expr));
    if (s === "null") return null;
    return JSON.parse(s);
  };
  const qE = (e) => q(ECO, e), qL = (e) => q(LEAGUE, e), qR = (e) => q(ECO2, e);
  // class rooms (r/ecology/rooms): a room stores only its name, creator and entry paths on chain; its ranking
  // is read from the replays the chain already played (ecology/v2 and noisy/replay), here and in the realm
  const ROOMS = ENV.ECO_ROOMS || `gno.land/r/${ADMIN}/ecology/rooms`;
  const ROOM_ID = /^[a-z0-9-]{1,80}$/;
  const ENTRY_PATH = /^gno\.land\/r\/g1[02-9ac-hj-np-z]{38}(\/[a-z0-9_]+)+$/;
  const ROOMS_PER_IP = +ENV.ECO_ROOMS_PER_IP || 3, ROOMS_PER_DAY = +ENV.ECO_ROOMS_PER_DAY || 30, JOINS_PER_IP = +ENV.ECO_JOINS_PER_IP || 30;
  const roomDay = { day: "", n: 0, ip: new Map(), joins: new Map() };
  if (h.persist) h.persist("rooms-quota", () => ({ day: roomDay.day, n: roomDay.n, ip: h.asMap(roomDay.ip), joins: h.asMap(roomDay.joins) }), (o) => Object.assign(roomDay, { day: o.day, n: o.n, ip: new Map(o.ip), joins: new Map(o.joins) }));
  const roomQuota = (ip, kind) => {
    const d = new Date().toISOString().slice(0, 10);
    if (roomDay.day !== d) Object.assign(roomDay, { day: d, n: 0, ip: new Map(), joins: new Map() });
    if (kind === "create") {
      if (roomDay.n >= ROOMS_PER_DAY) throw Object.assign(new Error(`today's ${ROOMS_PER_DAY} new rooms are used up (testnet GNOT is limited); try again tomorrow (UTC), or call Create on ${ROOMS} with gnokey`), { code: 429 });
      if ((roomDay.ip.get(ip) || 0) >= ROOMS_PER_IP) throw Object.assign(new Error(`you have made ${ROOMS_PER_IP} rooms today (UTC); call Create on ${ROOMS} with gnokey for more`), { code: 429 });
      roomDay.n++; roomDay.ip.set(ip, (roomDay.ip.get(ip) || 0) + 1);
    } else {
      if ((roomDay.joins.get(ip) || 0) >= JOINS_PER_IP) throw Object.assign(new Error(`you have added ${JOINS_PER_IP} entries to rooms today (UTC); the entry's author can call Join on ${ROOMS} with gnokey`), { code: 429 });
      roomDay.joins.set(ip, (roomDay.joins.get(ip) || 0) + 1);
    }
  };
  const roomPanic = (e) => { const m = /(?:panic|Error): ?([^\n"]*(?:room|entry|entries|name)[^\n"]*)/i.exec(String(e.message || e)); return m ? m[1].trim() : null; };
  // ---- last-good snapshots of the chain reads the pages need (A1/A2)
  // Every read the home page makes is kept as the last answer that came back, with the block height read at
  // the same moment. A request gets the answer that is fresh enough at once; when it is older, a new read
  // starts and the request waits for it at most WAIT ms, then gets the last good answer, labelled
  // asOf: { height, at, live: false } so the page can say "as of block N". When every RPC fails the last
  // good answer is served the same way instead of an error. The hot ones are read again every minute in the
  // background, written to disk (os.tmpdir()), and a copy is baked into the image at deploy time
  // (ref/eco-state/snap.json), so a first visitor after a restart gets a chart in well under 2 s.
  const SNAPFILE = path.join(os.tmpdir(), "eco-snap.json");
  const snaps = new Map(), snapP = new Map();
  for (const f of [new URL("../ref/eco-state/snap.json", import.meta.url).pathname, SNAPFILE]) {
    try { for (const [k, x] of Object.entries(JSON.parse(fs.readFileSync(f, "utf8")))) if (!snaps.has(k) || snaps.get(k).at < x.at) snaps.set(k, { ...x, t: 0 }); } catch {}
  }
  let heightC = null;
  const heightNow = async () => { if (heightC && Date.now() - heightC.t < 10_000) return heightC.v; const v = await h.height().catch(() => null); if (v) heightC = { t: Date.now(), v }; return v; };
  const HOT = new Set();
  let saveT = null;
  const saveSnaps = () => { if (saveT) return; saveT = setTimeout(() => { saveT = null; const o = {}; for (const k of HOT) if (snaps.has(k)) { const { v, at, height } = snaps.get(k); o[k] = { v, at, height }; } fs.promises.writeFile(SNAPFILE + ".tmp", JSON.stringify(o)).then(() => fs.promises.rename(SNAPFILE + ".tmp", SNAPFILE)).catch(() => {}); }, 2000); };
  function snapRead(key, fn) {
    if (snapP.has(key)) return snapP.get(key);
    const p = (async () => {
      const [v, height] = await Promise.all([fn(), heightNow()]);
      snaps.set(key, { v, at: Date.now(), height, t: Date.now() });
      if (snaps.size > 400) for (const k of snaps.keys()) { if (!HOT.has(k)) { snaps.delete(k); break; } }
      if (HOT.has(key)) saveSnaps();
      return v;
    })().finally(() => snapP.delete(key));
    snapP.set(key, p);
    return p;
  }
  // tft: Tit for Tat's share at the end of every finished replay of 1980 (lowest, highest, how many below
  // 0.01%), with the block it was read at, so a sentence can quote "in all N replays" as of a block
  const replaySummary = async (b) => {
    if (!b || !Array.isArray(b.entries)) return b;
    const xs = b.entries.filter((e) => e && e.done !== false && e.tft && typeof e.tft.share === "number").map((e) => e.tft.share);
    if (!xs.length) return b;
    const height = (b.asOf && b.asOf.height) || (await heightNow()) || null;
    return { ...b, tft: { replays: xs.length, min: Math.min(...xs), max: Math.max(...xs), below0001: xs.filter((x) => x < 0.0001).length, gens: b.gens, height } };
  };
  const roomAsOf = (k) => { const x = snaps.get(k); return x ? { height: x.height || null, at: new Date(x.at).toISOString(), live: true } : undefined; };
  const labelled = (x, why) => (x.v && typeof x.v === "object" && !Array.isArray(x.v) ? { ...x.v, asOf: { height: x.height || null, at: new Date(x.at).toISOString(), live: false, why: why || undefined } } : x.v);
  // ttl: how old an answer may be and still count as fresh; wait: how long a request waits for a new read
  // when the last answer is older than that (0: never, the background refresh brings the next one)
  async function snap(key, ttl, fn, { wait = 3000, hot = false } = {}) {
    if (hot) HOT.add(key);
    const x = snaps.get(key);
    if (x && Date.now() - x.t < ttl) return x.v;
    const p = snapRead(key, fn);
    if (!x) return p;
    p.catch(() => {});
    let timer;
    const late = new Promise((ok) => { timer = setTimeout(() => ok(null), wait); });
    try {
      const v = await Promise.race([p, late]);
      return v === null ? labelled(x) : v;
    } catch (e) {
      if (e.code === 400 || e.code === 404) throw e;
      return labelled(x, String(e.message || e).replace(/^rpc: /, "").slice(0, 200));
    } finally { clearTimeout(timer); }
  }
  // the history of a world, at the finest stride the nodes answer: about 700 records, coarser when a node
  // refuses the query for its gas limit (the clean HistoryJSON(2) did from about 17:50 UTC on 2026-12-11)
  async function historyOf(W, target) {
    const st = await W.qE("StateJSON()");
    let s = Math.max(1, Math.ceil((Math.floor(st.gen / (st.every || 10)) + 1) / target));
    for (let i = 0; ; i++) {
      try { return await W.qE("HistoryJSON(" + s + ")"); }
      catch (e) { if (i >= 5 || !/gas|timed out/i.test(String(e.message))) throw e; s *= 2; }
    }
  }
  // a coarser view of a kept history, for a page that asks for a larger stride than the one kept
  const thin = (hx, stride) => {
    if (!hx || !hx.rows || !(stride >= 2 * (hx.stride || 1))) return hx;
    const f = Math.floor(stride / (hx.stride || 1)), n = hx.rows.length;
    return { ...hx, stride: (hx.stride || 1) * f, rows: hx.rows.filter((r, i) => i % f === 0 || i === n - 1) };
  };
  // the two worlds: the clean one (ecoleague/v1, ecology/v1, ecology/v2) and the noisy one
  // (noisy/league, noisy/ecology, noisy/replay: 5 games per pair, 1% of moves misread)
  const NLEAGUE = ENV.NOISY_LEAGUE || `gno.land/r/${ADMIN}/noisy/league`;
  const NECO = ENV.NOISY_ECOLOGY || `gno.land/r/${ADMIN}/noisy/ecology`;
  const NREPLAY = ENV.NOISY_REPLAY || `gno.land/r/${ADMIN}/noisy/replay`;
  const CW = { noisy: false, on: true, L: LEAGUE, E: ECO, R2: ECO2, qL, qE, qR, tag: "", key: (k) => k, label: (s) => s };
  // the dry run plays on season 1's league code and state, whichever season releases enter (tools/ecodry)
  const DRY_LEAGUE = SEASON === 2 ? `gno.land/r/${ADMIN}/ecoleague/v1` : LEAGUE, DRY_NLEAGUE = SEASON === 2 ? `gno.land/r/${ADMIN}/noisy/league` : NLEAGUE;
  const NW = { noisy: true, on: ENV.NOISY !== "off", L: NLEAGUE, E: NECO, R2: NREPLAY, qL: (e) => q(NLEAGUE, e), qE: (e) => q(NECO, e), qR: (e) => q(NREPLAY, e),
    tag: "noisy:", key: (k) => "noisy-" + k, label: (s) => "Noisy world: " + s };
  const num = async (pkg, e) => +unq(await abci("vm/qeval", pkg + "." + e)).replace(/[^0-9-]/g, "") || 0;
  const notFound = (m) => Object.assign(new Error(m), { code: 404 });
  const notDeployed = (e) => /InvalidPkgPath|package not found|unknown realm|invalid package path/i.test(String(e.message || e))
    ? Object.assign(new Error("the ecology realms are not deployed on " + h.chain + " yet (docs/ecology-status.md)"), { code: 503 }) : e;
  const read = (fn) => fn().catch((e) => { throw notDeployed(e); });
  const page = (id) => h.gnoweb + "/r/" + ECO.replace(/^gno\.land\/r\//, "") + ":prog/" + id;
  // the builder's re-entries in the noisy world of the clean league's first entries (ref/noisy/v1-entries.json)
  const REENTRY = (() => { try { const o = JSON.parse(fs.readFileSync(new URL("../ref/noisy/v1-entries.json", import.meta.url), "utf8")).order; return new Map(o.map((p) => [p, `gno.land/r/${ADMIN}/noisy/e/${p.split("/").pop()}`])); } catch { return new Map(); } })();
  const UNENTRY = new Map([...REENTRY].map(([a, b]) => [b, a]));
  // the noisy world's two checks: the league's cells against ref/noisy_parity.py, the founding run against Python axelrod
  const readRef = (f) => { try { return JSON.parse(fs.readFileSync(new URL("../ref/" + f, import.meta.url), "utf8")); } catch { return null; } };
  const noisyParity = { cells: readRef("noisy_parity.json"), founding: readRef("noisy_eco_parity.json") };
  const parity = (() => { try { return JSON.parse(fs.readFileSync(new URL("../ref/ecology_parity.json", import.meta.url), "utf8")); } catch { return null; } })();

  // ---- the treasury's daily spend on the ecology, measured as its balance drop
  let day = "", dayStart = 0, entriesToday = 0;
  const ipEntries = new Map();
  if (h.persist) h.persist("eco-quota", () => ({ day, dayStart, entriesToday, ipEntries: h.asMap(ipEntries) }), (o) => { ({ day, dayStart, entriesToday } = o); for (const [k, v] of o.ipEntries || []) ipEntries.set(k, v); });
  async function budgetLeft() {
    // the treasury and its noisy lane (the treasury's second address, topped up from it) count as one purse
    const t = await h.getTreasury(), ln = h.getLane ? await h.getLane().catch(() => null) : null;
    // claim bonds come back when a claim's window passes (or go to whoever strikes it): a bond still held is not spent
    const held = (h.claims?.state?.claims || []).filter((c) => (c.poster === t.addr || (ln && c.poster === ln.addr)) && !c.released && c.status !== "struck").reduce((a, c) => a + (Number(c.bond) || 0), 0);
    const bal = (await h.balance(t.addr)) + (ln ? await h.balance(ln.addr).catch(() => 0) : 0) + held, d = new Date().toISOString().slice(0, 10);
    if (d !== day) { day = d; dayStart = bal; entriesToday = 0; ipEntries.clear(); }
    return { bal, left: ECO_DAILY_BUDGET - Math.max(0, dayStart - bal) };
  }

  // ---- playing: the league's queue, then the ecology's generations; one at a time
  const playState = { busy: null, k: 40, nk: 40, error: null, txs: [] }; // k, nk: matches (clean) and games (noisy) per league Play
  function logTx(job, key, kind, tx) {
    const t = { kind, height: tx.height, gasUsed: tx.gasUsed, hash: tx.hash, storage: tx.storage };
    playState.txs.push(t); if (playState.txs.length > 60) playState.txs.shift();
    if (job) { const s = job.steps.find((x) => x.key === key); if (s) (s.txs ||= []).push(t); }
    return t;
  }
  async function playLeague(job, treasury, until, W = CW) {
    for (;;) {
      const left = await num(W.L, "Left()");
      if (!left || (until && until())) return;
      const lg = await W.qL("LeagueJSON()"), head = lg.queue[0];
      const kind = head && !head.joining ? "draw" : "play", key = W.key(kind);
      if (job) h.step(job, key, { label: W.label(kind === "draw" ? "The league draws the next program's seed (a transaction that runs no program's code)" : "The league plays the joining program's matches" + (W.noisy ? " (5 games per pair, 1% of moves misread)" : "")) });
      try {
        const tx = await h.locked(treasury.name, () => h.call(treasury, "Play", [String(W.noisy ? playState.nk : playState.k)], { pkg: W.L, max: PLAY_GAS, deposit: 3_000_000 }));
        logTx(job, key, W.tag + "league.Play", tx);
        if (kind === "draw") {
          // its matches can be played from the next block on; a Play simulated in the draw's block plays nothing and would size the gas at that
          for (let i = 0; i < 60 && (await h.height()) <= tx.height; i++) await new Promise((r) => setTimeout(r, 1000));
          if (job) h.step(job, key, { status: "ok" });
        }
      } catch (e) {
        const s = String(e.message || e);
        const pk = W.noisy ? "nk" : "k";
        if (/out of gas/i.test(s) && playState[pk] > 1) { playState[pk] = Math.floor(playState[pk] / 2); continue; }
        if (/out of gas/i.test(s) || /panic|tainted|readonly/i.test(s)) {
          // a match that cannot be played in one go: record what can be recorded, then bench by deadline
          const r = await unstick(treasury, job, W);
          if (r === "wait") throw Object.assign(new Error("a program in the league's queue crashed or ran out of gas in its match; its moves are recorded and it can be benched " + (await benchFromText(W)) + "; see /api/eco/" + (W.noisy ? "noisy/" : "") + "stuck"), { code: 409 });
          continue;
        }
        throw e;
      }
    }
  }
  async function benchFromText(W = CW) {
    const s = await W.qL("StuckJSON()"); if (!s) return "soon";
    const b = Math.max(...s.benchFrom); return "from block " + b;
  }
  // unstick: Advance as far as both sides play together (found by free simulations), then
  // Probe each side one move at a time; the side that cannot move is benched after BenchAfter blocks.
  async function unstick(treasury, job, W = CW) {
    const uk = W.key("unstick");
    if (job) h.step(job, uk, { label: W.label("A match cannot be played in one transaction: record its moves (Advance, Probe) so the side at fault can be benched") });
    for (let guard = 0; guard < 400; guard++) {
      const s = await W.qL("StuckJSON()");
      if (!s) return "done";
      const hgt = await h.height();
      const due = s.benchFrom.map((b, side) => (b && hgt >= b ? side : -1)).filter((x) => x >= 0);
      if (due.length) {
        const tx = await h.locked(treasury.name, () => h.call(treasury, "Bench", [String(due[0])], { pkg: W.L, max: 200_000_000 }));
        logTx(job, uk, W.tag + "league.Bench", tx);
        if (job) h.step(job, uk, { status: "ok", benched: due[0] === 1 ? s.joining : s.opponent });
        return "benched";
      }
      if (s.next[0] !== s.next[1] || s.next[0]) { // one side has moved and the other cannot: wait for the deadline
        const other = s.next[0] ? 1 : 0;
        const ok = await h.simulate(treasury, "Probe", [String(other)], { pkg: W.L, max: PLAY_GAS }).then(() => true, () => false);
        if (!ok) return "wait";
        logTx(job, uk, W.tag + "league.Probe", await h.locked(treasury.name, () => h.call(treasury, "Probe", [String(other)], { pkg: W.L, max: PLAY_GAS })));
        continue;
      }
      // nothing pending: try a long Advance first (binary search by simulation), then Probe both sides
      let lo = s.recorded, hi = 199;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        const ok = await h.simulate(treasury, "Advance", [String(mid)], { pkg: W.L, max: PLAY_GAS }).then(() => true, () => false);
        if (ok) lo = mid; else hi = mid;
      }
      if (lo > s.recorded) { logTx(job, uk, W.tag + "league.Advance", await h.locked(treasury.name, () => h.call(treasury, "Advance", [String(lo)], { pkg: W.L, max: PLAY_GAS }))); continue; }
      let moved = false;
      for (const side of [0, 1]) {
        const ok = await h.simulate(treasury, "Probe", [String(side)], { pkg: W.L, max: PLAY_GAS }).then(() => true, () => false);
        if (ok) { logTx(job, uk, W.tag + "league.Probe", await h.locked(treasury.name, () => h.call(treasury, "Probe", [String(side)], { pkg: W.L, max: PLAY_GAS }))); moved = true; }
      }
      if (!moved) return "wait"; // neither side can move: the joining program is benched after 2*BenchAfter blocks
    }
    return "wait";
  }
  async function playEcology(job, treasury, W = CW) {
    let fails = 0, sent = 0;
    for (let i = 0; i < 20; i++) {
      const st = await W.qE("StateJSON()");
      const pending = st.leagueDone > st.programs.length;
      if (!st.started && st.leagueDone < 15) return st;
      if (st.left <= 0 && !pending) return st;
      // the label counts the transactions this job actually sent, never a planned number
      const gl = W.label(`The shared population runs ${st.runGens.toLocaleString("en")} generations after the entry`), ek = W.key("ecology");
      if (job && !sent) h.step(job, ek, { label: gl });
      let tx;
      try { tx = await h.locked(treasury.name, () => h.call(treasury, "Play", ["100000"], { pkg: W.E, max: PLAY_GAS, deposit: 6_000_000 })); }
      catch (e) {
        // the RPC or a broadcast can fail on its own; read the state again (the tx may have landed) and retry, twice
        if (++fails > 2 || /panic|insufficient/i.test(String(e.message))) throw e;
        await new Promise((r) => setTimeout(r, 6000));
        continue;
      }
      logTx(job, ek, W.tag + "ecology.Play", tx);
      sent++;
      if (job) h.step(job, ek, { label: `${gl}, in ${sent} transaction${sent > 1 ? "s" : ""}` });
      const after = await W.qE("StateJSON()");
      if (after.left <= 0 && after.leagueDone <= after.programs.length) return after;
      if (after.gen === st.gen && after.programs.length === st.programs.length) return after; // nothing more to do (e.g. benched before joining)
    }
    return W.qE("StateJSON()");
  }
  // the entry's own replay (ecology/v2): one Play runs one entry's 1,000 generations
  async function playReplay(job, treasury, W = CW) {
    let fails = 0;
    for (let i = 0; i < 40; i++) {
      const st = await W.qR("StateJSON()");
      if (st.leagueDone < 15 || (st.left <= 0 && st.queued >= st.leagueDone)) return st;
      const txs = Math.ceil(st.gens / st.gensPerPlay);
      if (job) h.step(job, W.key("replay"), { label: W.label(`Your replay of 1980 on chain: the 15 programs of 1980 and yours from equal shares, ${st.gens.toLocaleString("en")} generations in ${txs} transaction${txs > 1 ? "s" : ""}`) });
      let tx;
      try { tx = await h.locked(treasury.name, () => h.call(treasury, "Play", [String(st.gensPerPlay)], { pkg: W.R2, max: PLAY_GAS, deposit: 10_000_000 })); } // a ceiling: the chain charges what is stored
      catch (e) {
        if (++fails > 2 || /panic|insufficient/i.test(String(e.message))) throw e;
        await new Promise((r) => setTimeout(r, 6000));
        continue;
      }
      logTx(job, W.key("replay"), W.tag + "replay.Play", tx);
      const after = await W.qR("StateJSON()");
      if (after.left === st.left && after.runs === st.runs && after.finished === st.finished) return after; // nothing ran
    }
    return W.qR("StateJSON()");
  }
  // entries whose replay is a claim only (they finished their league after 11 December 2026, when ecology/v2 stopped
  // being played) join the board in ecology/v2's order: end share, then the later extinction, then league order
  async function withClaims(b, world) {
    const have = new Set(b.entries.map((e) => e.id)), extra = [];
    for (const c of h.claims.state.claims) {
      if (c.world !== world || c.kind !== "replay" || c.status === "struck" || c.status === "void" || have.has(c.entry)) continue;
      have.add(c.entry);
      const r = await h.claims.replayJSON(world, c.entry).catch(() => null);
      if (r) { const { programs, rows, ...e } = r; extra.push(e); }
    }
    if (!extra.length) return b;
    const all = [...b.entries, ...extra], sh = (e) => Number(e.share);
    all.sort((x, y) => sh(y) - sh(x) || ((x.extinctGen < 0) !== (y.extinctGen < 0) ? (x.extinctGen < 0 ? -1 : 1) : y.extinctGen - x.extinctGen) || x.league - y.league);
    all.forEach((e, i) => (e.place = i + 1));
    b.entries = all; b.fromClaims = extra.length;
    return b;
  }
  // one entry's replay from the chain, with its headline (the realm's own sentence) and why
  async function replayOf(id, W = CW) {
    let r;
    try { r = await W.qR("ReplayJSON(" + JSON.stringify(id) + ")"); }
    catch (e) {
      if (!/no run for/.test(String(e.message))) throw e;
      r = await h.claims.replayJSON(W.noisy ? "noisy" : "clean", id).catch(() => null);
      if (!r) throw notFound("no replay for " + id + " yet: it runs once the program has played all its league matches");
    }
    r.headline = runHeadline(r);
    r.page = r.claim ? h.gnoweb + "/r/" + r.claim.realm.replace(/^gno\.land\/r\//, "") : h.gnoweb + "/r/" + W.R2.replace(/^gno\.land\/r\//, "") + ":entry/" + id;
    if (r.done) {
      // the league's stored matches (with season 2's rows of members out of the field: app/claims.mjs cells)
      const cells = await (h.claims && h.claims.cells ? h.claims.cells(W.noisy ? "noisy" : "clean") : cached(W.tag + "eco-cells", 30_000, () => W.qL("CellsJSON()"))).catch(() => null);
      if (cells && cells.members[r.league] && cells.members[r.league].id === id) { r.why = why(memberPay(cells, r.league), r); r.why.from = "the league's stored matches (CellsJSON)"; }
    }
    return r;
  }
  // the entry's replay and the next shared-population run, posted as claims (app/claims.mjs) right after the
  // entry's league Play, from the league read again at that moment; entry: its realm path (null: whatever is due)
  async function postClaims(job, W, entry) {
    const world = W.noisy ? "noisy" : "clean";
    const steps = [[W.key("replay"), W.label("Your replay of 1980 (the 15 programs of 1980 and yours, 1,000 generations), posted as a claim the chain checks on challenge")],
      [W.key("ecology"), W.label("The shared population's next 1,000 generations with your entry, posted as a claim the chain checks on challenge")]];
    if (job) for (const [k, label] of steps) h.step(job, k, { label });
    if (!entry) { await h.claims.post(world, true); return; }
    const got = await h.claims.postFor(world, entry);
    if (job) for (const [k, c] of [[steps[0][0], got.replay], [steps[1][0], got.population]]) {
      const lg = c && h.claims.log.find((x) => x.what === "post" && x.height === c.posted && x.world === world && x.kind === c.kind);
      h.step(job, k, c ? { status: "ok", claim: c.id, posted: c.posted, until: c.until, tx: lg ? { height: lg.height, gasUsed: lg.gasUsed, hash: lg.hash } : undefined }
        : { status: "ok", note: "not posted yet: the claims poster posts it within a minute (see the claims table)" });
    }
  }
  // Each world plays from its own key and queue: the clean world from the treasury, the noisy world from the noisy
  // lane (the treasury's second address). A second release waits only for the first one's clean world, and the
  // clean result never waits for the noisy world.
  const lanes = { clean: { busy: null }, noisy: { busy: null } };
  function playWorld(job, W, entry) {
    const ln = lanes[W.noisy ? "noisy" : "clean"];
    if (ln.busy) return ln.busy.catch(() => {}).then(() => playWorld(job, W, entry));
    ln.busy = (async () => {
      const key = W.noisy ? await h.getLane() : await h.getTreasury();
      await playLeague(job, key, null, W);
      if (job) for (const k of W.noisy ? ["play", "replay", "ecology"] : ["play"]) { const s = job.steps.find((x) => x.key === W.key(k)); if (s && s.status === "running") h.step(job, W.key(k), { status: "ok" }); }
      // since 11 December 2026 the replays and the shared population are claims the chain checks on challenge
      // (checked/ecology, app/claims.mjs); ecology/v2 and ecology/v1 keep their history and are not played
      await postClaims(job, W, entry);
    })().finally(() => { ln.busy = null; });
    return ln.busy;
  }
  async function playAll(job, entry = null) {
    const { left } = await budgetLeft();
    if (left < 1_500_000) throw Object.assign(new Error("today's testnet GNOT for playing the ecology is used up; anyone can call the league's and the ecology's Play with gnokey (see the README)"), { code: 429 });
    try {
      const noisy = NW.on && h.getLane ? playWorld(job, NW, entry).catch((e) => { if (notDeployed(e) === e) throw e; }) : null;
      if (noisy) noisy.catch(() => {});
      await playWorld(job, CW, entry);
      const st = await CW.qE("StateJSON()");
      // the clean world's result is on chain now: the page shows it while the noisy world plays
      if (job && job.onClean) await job.onClean().catch(() => {});
      if (noisy) await noisy;
      playState.error = null;
      return st;
    } catch (e) { playState.error = String(e.message || e).slice(0, 300); throw e; }
  }
  Object.defineProperty(playState, "busy", { get: () => !!(lanes.clean.busy || lanes.noisy.busy) });
  async function tick() {
    if (!h.hasTreasury() || ENV.ECO_TICK === "off" || playState.busy) return;
    try {
      const pendingIn = async (W) => {
        const left = await num(W.L, "Left()");
        const stuck = await W.qL("StuckJSON()");
        return left > 0 || stuck; // the replays and the shared population are claims now (app/claims.mjs posts them)
      };
      if ((await pendingIn(CW)) || (NW.on && (await pendingIn(NW).catch(() => false)))) await playAll(null);
    } catch {}
  }
  if (h.hasTreasury() && ENV.ECO_TICK !== "off") { setTimeout(tick, 25_000); setInterval(tick, 3 * 60_000); }

  // ---- the off-chain dry run
  async function realmDir(p) {
    if (!PATH_RE.test(p)) throw new Error("bad realm path " + p);
    const d = path.join(SRC, p.replace(/^gno\.land\//, ""));
    if (fs.existsSync(path.join(d, ".ok"))) return d;
    // a rule table's slot: its program is the table's own code (the slot realm keeps the table in its state)
    const ts = slotInfo.get(p);
    if (ts && ts.table) {
      fs.mkdirSync(d, { recursive: true });
      const w = h.wrap({ name: "Rule table", slug: p.split("/").pop(), author: p.split("/")[2], body: tableBody(ts.table, ts.name), eco: true });
      for (const [f, s] of Object.entries(w.files)) fs.writeFileSync(path.join(d, f.replace(/^[a-z0-9]+(?=\.gno$)/, p.split("/").pop())), s);
      fs.writeFileSync(path.join(d, ".ok"), "");
      return d;
    }
    const files = (await abci("vm/qfile", p)).split("\n").map((s) => s.trim()).filter((f) => /^[\w.-]+\.(gno|toml)$/.test(f) && !/_test\.gno$/.test(f));
    if (!files.some((f) => f.endsWith(".gno"))) throw new Error("no source for " + p);
    fs.mkdirSync(d, { recursive: true });
    for (const f of files) fs.writeFileSync(path.join(d, f), await abci("vm/qfile", p + "/" + f));
    if (!files.includes("gnomod.toml")) fs.writeFileSync(path.join(d, "gnomod.toml"), `module = "${p}"\ngno = "0.9"\n`);
    fs.writeFileSync(path.join(d, ".ok"), "");
    return d;
  }
  // The Onyx RPC sometimes stops answering for minutes. A dry run does not wait more than 8 s for
  // a fresh copy of the population: it uses the last one read from the chain and says so
  // (chain.staleSince, chain.staleHeight), and the fresh read goes on and replaces it when it arrives.
  // Before the first read after a boot, the copy baked into the image at deploy time
  // (ref/eco-state, written by tools/eco-state.mjs) is the one to fall back on.
  let lastState = (() => {
    try {
      const base = new URL("../ref/eco-state/", import.meta.url);
      const b = JSON.parse(fs.readFileSync(new URL("state.json", base), "utf8"));
      const dirs = (rs) => (rs || []).map((r) => ({ path: r.path, dir: path.join(base.pathname, "src", r.path.replace(/^gno\.land\//, "")) }));
      const noisy = b.noisy && b.noisy.cells && b.noisy.state ? { cells: b.noisy.cells, state: b.noisy.state, realms: dirs(b.noisy.realms) } : null;
      return { s: { cells: b.cells, state: b.state, realms: dirs(b.realms), readHeight: b.height, noisy }, at: Date.parse(b.at) };
    } catch { return null; }
  })();
  // The lean dry run (tools/ecodry LEAN: no shared forecast, no VM check) plays only the program's own
  // matches against the 15 programs of 1980, so it needs no entry's source: the fresh read then skips
  // the vm/qfile reads of every entry's realm, and takes a few queries instead of dozens.
  const LEAN_DRY = ENV.ECODRY_SHARED === "0" && ENV.ECODRY_VMCHECK !== "1" && ENV.ECODRY_LEAN !== "0";
  const srcOf = async (ms) => { const out = []; if (!LEAN_DRY) for (const m of ms) if (!m.id.startsWith("1980/")) out.push({ path: m.id, dir: await realmDir(m.id) }); return out; };
  let freshP = null; // one read at a time: checks that arrive while it runs wait for the same read
  function freshState() {
    if (freshP) return freshP;
    freshP = freshRead().finally(() => { freshP = null; });
    return freshP;
  }
  function freshRead() {
    return h.cached("eco-chainstate", 15_000, async () => {
      // The RPC's nodes are not always at the same height, so the league and the ecology can come
      // from different nodes: the two are read again until every entered program is the league
      // member the ecology says it is, at most three times, else this read fails (and the last
      // consistent copy is used).
      let cells, state, hgt;
      for (let i = 1; ; i++) {
        [cells, state, hgt] = await Promise.all([q(DRY_LEAGUE, "CellsJSON()"), qE("StateJSON()"), h.height().catch(() => null)]);
        if (state.programs.every((p) => p.legend || (cells.members[p.league] && cells.members[p.league].id === p.id))) break;
        if (i >= 3) throw new Error("the RPC's nodes disagree about the population");
      }
      // the height a node reported in the same moment; dropped when that node was behind the ecology
      if (hgt != null && state.programs.some((p) => p.enteredHeight > hgt)) hgt = null;
      const realms = await srcOf(cells.members);
      // the noisy world, when it is deployed and has started; a check forecasts both worlds
      let noisy = null;
      if (NW.on) {
        try {
          const [nc, ns] = await Promise.all([q(DRY_NLEAGUE, "CellsJSON()"), NW.qE("StateJSON()")]);
          if (ns && ns.started && ns.programs.every((p) => p.legend || (nc.members[p.league] && nc.members[p.league].id === p.id))) {
            noisy = { cells: nc, state: ns, realms: await srcOf(nc.members) };
          }
        } catch {}
      }
      return { cells, state, realms, readHeight: hgt, noisy };
    }).then((s) => { lastState = { s, at: Date.now() }; return s; });
  }
  async function chainState() {
    // a copy read in the last 75 s (the background read runs every minute) is used at once
    if (lastState && Date.now() - lastState.at < 75_000) { freshState().catch(() => {}); return lastState.s; }
    const fresh = freshState();
    if (!lastState) return fresh;
    const last = lastState;
    fresh.catch(() => {});
    const stale = () => ({ ...last.s, staleSince: new Date(last.at).toISOString() });
    return Promise.race([fresh.catch(stale), new Promise((ok) => setTimeout(() => ok(stale()), 8_000))]);
  }
  // read it once after a boot, so the first visitor's dry run has a copy to fall back on, then every
  // minute, so a check rarely waits for the RPC and the copy it falls back on is never old
  if (ECODRY) { setTimeout(() => freshState().catch(() => {}), 3_000); setInterval(() => freshState().catch(() => {}), 60_000); }
  // ---- the processor: Fly's shared-cpu-1x runs at full speed while its burst balance lasts, then at 1/16
  // of a core (docs.fly.io/docs/machines/cpu-performance). /proc/stat shows the throttling as steal time, so
  // the server keeps its own estimate of the balance: it grows by 1/16 s per second, shrinks by the
  // processor time used, starts at 5 s, is capped at 500 s, and is set to 0 whenever the machine is
  // seen throttled (steal over a third of a busy interval). It is an estimate, and the page says so.
  const cpu = { ok: false, balance: 5, throttled: false, at: 0, last: null };
  const BASE = 1 / 16;
  function cpuTick() {
    let f;
    try { f = fs.readFileSync("/proc/stat", "utf8").split("\n")[0].trim().split(/\s+/).slice(1).map(Number); } catch { return; }
    const tps = 100, now = Date.now(), [user, nice, sys, idle, iow, irq, sirq, steal] = f, busy = user + nice + sys + irq + sirq;
    if (cpu.last) {
      const dt = (now - cpu.last.now) / 1000, used = (busy - cpu.last.busy) / tps, st = (steal - cpu.last.steal) / tps;
      cpu.balance = Math.min(500, Math.max(0, cpu.balance + dt * BASE - used));
      cpu.throttled = used + st > 0.3 * dt && st > 0.33 * (used + st);
      if (cpu.throttled) cpu.balance = 0;
      cpu.ok = true;
    }
    cpu.last = { now, busy, steal };
  }
  if (fs.existsSync("/proc/stat")) { cpuTick(); setInterval(cpuTick, 2000).unref(); }
  // processor seconds a forecast needs on this machine: the median of the last finished checks
  const needS = () => { const xs = recent.filter((x) => x.ok && x.cpuMs).map((x) => x.cpuMs).sort((a, b) => a - b); return xs.length ? xs[Math.floor((xs.length - 1) / 2)] / 1000 : 2; };
  // wall seconds to get w processor seconds done starting with balance b
  const wallFor = (w, b) => (w <= b ? w : b + (w - b) / BASE);
  // the estimate for one more check: the work ahead of it (the running one counted at half) and its own
  function estimate() {
    const need = needS(), ahead = line.length + active;
    if (!cpu.ok) return { ahead, need, startS: ahead * need, ownS: need, known: false };
    const before = (active ? need / 2 : 0) + line.length * need;
    const startS = wallFor(before, cpu.balance), b = Math.max(0, cpu.balance - before);
    return { ahead, need, startS, ownS: wallFor(need, b), balance: Math.round(cpu.balance), throttled: cpu.throttled, known: true };
  }
  const DEADLINE_S = (+ENV.ECODRY_DEADLINE_MS || 110_000) / 1000;
  const mins = (s) => (s < 90 ? Math.max(1, Math.round(s / 10) * 10) + " s" : Math.round(s / 60) + " min");
  let active = 0;
  const line = [];
  const SLOTS = +ENV.ECODRY_SLOTS || 1;
  // Finished dry runs by (name, slug, author, body, chain state): the same program against the same
  // population gives the same forecast, so a repeat (a second visitor trying Tit for Tat, the writer
  // re-checking) costs no processor time. Only answers that depend on nothing else are kept.
  const dryDone = new Map(), dryRunning = new Map();
  // forecasts that passed, by name and code alone: a release of code whose forecast passed in the last 30 minutes
  // uses that forecast (labelled with its age and the league's size then) instead of running it again
  const passedByCode = new Map(), REUSE_MS = 30 * 60_000;
  // How long the last full dry run took, wall and processor time. The Fly machine is a shared CPU: after a run of
  // checks its burst credit is spent and it runs at a fraction of a core, so the same check takes a minute or more
  // instead of 6 to 15 s. The page shows this instead of a fixed estimate.
  // Every full check counts, the ones that ran out of time too (lastOk false, stage "busy" or "timeout"), so
  // the page never promises a pace the server is not keeping.
  let lastPace = null;
  const recent = []; // the last 10 full checks: { ms, cpuMs, ok, stage, at }
  const pace = () => {
    const ok = recent.filter((x) => x.ok), out = recent.filter((x) => x.stage === "busy" || x.stage === "timeout");
    const med = ok.length ? [...ok].sort((a, b) => a.ms - b.ms)[Math.floor((ok.length - 1) / 2)].ms : null;
    return { lastMs: lastPace?.ms ?? null, lastCpuMs: lastPace?.cpuMs ?? null, lastOk: lastPace ? lastPace.ok : null, lastStage: lastPace?.stage ?? null,
      at: lastPace ? new Date(lastPace.at).toISOString() : null,
      throttled: !!(lastPace && lastPace.cpuMs && lastPace.ms > 2.5 * lastPace.cpuMs), queued: line.length + active,
      recent: { checks: recent.length, finished: ok.length, outOfTime: out.length, medianMs: med },
      // the server's own estimate of the shared processor (see cpuTick): the next check's wait and run, in seconds
      next: (() => { const e = estimate(); return e.known ? { ahead: e.ahead, waitS: Math.round(e.startS), runS: Math.round(e.ownS), burstS: e.balance, throttled: e.throttled, estimate: true } : { ahead: e.ahead }; })() };
  };
  const paceNote = () => {
    const p = pace();
    if (p.lastOk === false) return ` The last check ran out of time after ${Math.round(p.lastMs / 1000)} s because the server was busy (${p.recent.outOfTime} of the last ${p.recent.checks} did); this one may take long too.`;
    return p.lastMs && p.lastMs > 25_000 ? ` The last check took ${Math.round(p.lastMs / 1000)} s: this small server's shared processor slows down after many checks in a row.` : "";
  };
  // The type check runs first (ecodry --lint-only), before anything is read from the chain, so a
  // syntax error comes back at once even when the Onyx RPC is slow.
  const lintDone = new Map();
  const hashOf = (x) => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
  // What a lean forecast depends on besides the program's name and code: each league's member count, how many
  // members have played, and which of the 15 programs of 1980 are benched (tools/ecodry LEAN; its seeds come from
  // the code alone). So a check that passed is not run again for the same code (a release right after a
  // forecast reuses it) until a program joins a league. The full dry run reads the whole state and the path.
  const legendBench = (c) => c.members.slice(0, 15).map((m) => (Number(m.benched) ? "1" : "0")).join("");
  const stateKey = (a, st) => (LEAN_DRY
    ? [a.name, a.body, st.cells.members.length, st.cells.done, legendBench(st.cells), st.noisy ? [st.noisy.cells.members.length, st.noisy.cells.done, legendBench(st.noisy.cells)] : null]
    : [a.name, a.slug, a.author, a.body, st.cells, st.state, st.noisy && st.noisy.cells, st.noisy && st.noisy.state]);
  async function ecodry(a, onPos) {
    if (!ECODRY) throw Object.assign(new Error("this server has no ecology dry run"), { code: 503 });
    const lk = hashOf(LEAN_DRY ? [a.name, a.body] : [a.name, a.slug, a.author, a.body]);
    let lr = lintDone.get(lk);
    if (!lr) {
      lr = await ecodry1(a, null, ["--lint-only"], onPos);
      if (lr && (lr.ok || lr.stage === "compile" || lr.stage === "input")) { lintDone.set(lk, lr); if (lintDone.size > 400) lintDone.delete(lintDone.keys().next().value); }
    }
    if (!lr || !lr.ok) return lr;
    const st = await read(chainState);
    const key = hashOf(stateKey(a, st));
    const note = (r) => (st.staleSince && r && r.chain ? { ...r, chain: { ...r.chain, staleSince: st.staleSince, staleHeight: st.readHeight || null } } : r);
    if (dryDone.has(key)) {
      const x = dryDone.get(key); dryDone.delete(key); dryDone.set(key, x);
      return note({ ...x.r, cached: true, checkedAt: new Date(x.at).toISOString(), chain: x.r.chain && { ...x.r.chain, gen: st.state.gen } });
    }
    if (dryRunning.has(key)) return dryRunning.get(key).then(note);
    const p = ecodry1(a, st, ["--no-lint"], onPos).then((r) => {
      if (r && (r.ok || r.stage === "compile" || r.stage === "input" || (r.stage === "run" && !/MB of memory/.test(r.error || "")))) { dryDone.set(key, { r, at: Date.now() }); if (dryDone.size > 200) dryDone.delete(dryDone.keys().next().value); }
      if (r && r.ok) { passedByCode.set(hashOf([a.name, a.body]), { r, at: Date.now(), members: st.cells.members.length }); if (passedByCode.size > 200) passedByCode.delete(passedByCode.keys().next().value); }
      return r;
    }).finally(() => dryRunning.delete(key));
    dryRunning.set(key, p);
    return p.then(note);
  }
  // A check that would not finish in time is refused before it starts, with the reason and when to come back,
  // instead of failing after minutes. onPos(n) hears its place in the line while it waits.
  async function ecodry1({ name, slug, author, body }, st, extra, onPos) {
    if (st) {
      const e = estimate();
      // refused when it would not finish within the deadline counting the checks ahead of it, so nothing is queued to time out
      if (line.length >= 3 || (e.known && e.startS + e.ownS > 0.9 * DEADLINE_S)) {
        const back = e.known ? Math.max(60, ((e.ahead ? e.need * e.ahead : 0) + e.need - cpu.balance) / BASE) : 60 * Math.max(1, e.ahead);
        throw Object.assign(new Error((e.ahead ? `${e.ahead} check${e.ahead > 1 ? "s are" : " is"} ahead of yours on this small server, which runs one at a time` : "this small server's processor is slowed down right now") +
          (e.known && cpu.balance < e.need ? ` (it has used up its burst allowance and runs at 1/16 of a core until it earns it back, so a check that takes about 15 s at full speed would take ${mins(wallFor(e.need, 0))})` : "") +
          `. Your check was not started, so it did not count against anything; try again in about ${mins(back)}.`), { code: 429, busy: true, retryS: Math.round(back) });
      }
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecodry-"));
    if (st) fs.writeFileSync(path.join(dir, "state.json"), JSON.stringify(st));
    fs.writeFileSync(path.join(dir, ".body"), body);
    if (active >= SLOTS) {
      const me = { go: null, onPos };
      const p = new Promise((r) => { me.go = r; });
      line.push(me); if (onPos) onPos(line.length);
      await p;
    }
    active++;
    try {
      const out = await new Promise((res) => execFile(ECODRY, ["--name", name, "--slug", slug, "--author", author, "--body-file", path.join(dir, ".body"), ...(st ? ["--state", path.join(dir, "state.json")] : []), "--json", ...extra],
        { timeout: (+ENV.ECODRY_DEADLINE_MS || 110_000) + 20_000, maxBuffer: 8 << 20 }, (err, so, se) => res({ so: String(so), se: String(se) })));
      let r;
      try { r = JSON.parse(out.so); } catch { return { ok: false, stage: "internal", error: (out.se || out.so || "dry run failed").trim().split("\n").slice(-4).join("\n") }; }
      if (st && r && r.ms && (r.ok || r.stage === "busy" || r.stage === "timeout")) {
        lastPace = { ms: r.ms, cpuMs: r.cpuMs || null, ok: !!r.ok, stage: r.ok ? "ok" : r.stage, at: Date.now() };
        recent.push(lastPace); if (recent.length > 10) recent.shift();
      }
      return r;
    } finally {
      active--; const n = line.shift(); if (n) n.go(); line.forEach((x, i) => x.onPos && x.onPos(i + 1));
      fs.rm(dir, { recursive: true, force: true }, () => {});
    }
  }
  function input(b) {
    if (typeof b.body !== "string") throw bad("bad request");
    const name = h.cleanName(typeof b.name === "string" && b.name !== "" ? b.name : "My strategy");
    { const pm = h.paramMismatch(b.body); if (pm) throw bad(pm); }
    const body = h.normalizeBody(b.body);
    h.tooBig(body);
    return { name, body };
  }
  const slugFor = (name) => h.slugify(name).slice(0, 24) + crypto.randomBytes(2).toString("hex");
  const short = (r) => ({ ok: !!r.ok, stage: r.stage, line: r.line, error: r.error, ms: r.ms, cached: r.cached || undefined, checkedAt: r.checkedAt, replay: r.replay, forecast: r.forecast, noisy: r.noisy || undefined, gas: r.gas, chain: r.chain });
  // the forecast as the job log keeps it: the headline and the ranges, not the curves
  const brief = (x) => (x ? { headline: x.headline, seeds: x.seeds, rank: x.rank, share: x.share, extinct: x.extinct, note: x.note } : undefined);

  // ---- the guest entry
  // How long each step of a release took in the last 5 releases on this server, in seconds; before there are
  // any, the steps of the two releases of 12 December 2026 02:31 to 02:34 UTC read from Onyx's blocks (about 115 s
  // in all, the code approvers' wait the longest). The page's ETA is their sum. Kept across a restart of the
  // server process (not across a deploy: the machine has no volume).
  const stepTimes = new Map(Object.entries({ check: 5, fund: 4, deploy: 4, live: 34, enter: 5, draw: 5, play: 8, replay: 6, ecology: 6,
    "noisy-draw": 5, "noisy-play": 25, "noisy-replay": 4, "noisy-ecology": 4 }).map(([k, v]) => [k, { xs: [v], seed: true }]));
  if (h.persist) h.persist("step-times", () => [...stepTimes].filter(([, o]) => !o.seed), (xs) => { for (const [k, o] of xs || []) if (o && Array.isArray(o.xs) && o.xs.length) stepTimes.set(k, { xs: o.xs.slice(-5), seed: false }); });
  const expectS = () => Object.fromEntries([...stepTimes].map(([k, o]) => [k, [...o.xs].sort((a, b) => a - b)[Math.floor((o.xs.length - 1) / 2)]]));
  function learnTimes(job) {
    for (const s of job.steps) {
      if (s.status !== "ok" || !s.t1 || (s.key === "check" && s.cached)) continue;
      const o = stepTimes.get(s.key) || { xs: [], seed: false };
      if (o.seed) { o.xs = []; o.seed = false; }
      o.xs.push(Math.round((s.t1 - s.t0) / 1000)); if (o.xs.length > 5) o.xs.shift();
      stepTimes.set(s.key, o);
    }
  }
  // a room's entries ranked by the replays of 1980 already on chain: entries with a finished replay in both
  // worlds first, by their mean final share, then those with one, then the rest (the same rule as the realm's
  // Rank). The noisy column falls back to the builder's re-entry of the same code (noisy/e/<slug>).
  function rankRoom(entries, clean, noisy) {
    const find = (b, id) => (b && b.entries || []).find((e) => e.id === id && e.done);
    const reentry = `gno.land/r/${ADMIN}/noisy/e/`;
    const rows = entries.map((p, i) => {
      const c = find(clean, p); let n = find(noisy, p), re = false;
      if (!n) { n = find(noisy, reentry + p.slice(p.lastIndexOf("/") + 1)); re = !!n; }
      const w = (e) => e ? { share: e.share, rank: e.rank, of: e.of, extinctGen: e.extinctGen, page: e.page } : null;
      const row = { path: p, name: (c || n || {}).name || p.slice(p.lastIndexOf("/") + 1), clean: w(c), noisy: w(n), noisyReentry: re, joined: i };
      const xs = [c, n].filter(Boolean).map((e) => e.share);
      row.worlds = xs.length; row.mean = xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null;
      return row;
    });
    rows.sort((a, b) => b.worlds - a.worlds || (b.mean ?? -1) - (a.mean ?? -1) || a.joined - b.joined);
    rows.forEach((r, i) => { r.place = i + 1; });
    return rows;
  }
  async function joinRoom(id, p, ip) {
    if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key; the entry's author can call Join on " + ROOMS + " with gnokey"), { code: 503 });
    const room = await read(() => q(ROOMS, "RoomJSON(" + JSON.stringify(id) + ")")).catch((e) => { throw /no room/.test(String(e.message)) ? Object.assign(new Error("there is no room " + id), { code: 404 }) : e; });
    const treasury = await h.getTreasury();
    if (room.creator !== treasury.addr) throw Object.assign(new Error("this room was made with gnokey by " + room.creator + ", so only its creator or the entry's author can add entries (Join on " + ROOMS + ")"), { code: 403 });
    if (room.entries.includes(p)) return { id, entries: room.entries.length, already: true };
    if (!(await h.isLive(p))) throw bad("there is no realm at " + p);
    roomQuota(ip, "join");
    let tx;
    try { tx = await h.locked(treasury.name, () => h.call(treasury, "Join", [id, p], { pkg: ROOMS, max: 30_000_000, deposit: 1_000_000 })); }
    catch (e) { throw Object.assign(new Error(roomPanic(e) || h.chainError(e)), { code: 502 }); }
    for (const k of ["room:" + id, "rooms-list"]) { const x = snaps.get(k); if (x) x.t = 0; }
    return { id, entries: room.entries.length + 1, tx: { hash: tx.hash, height: tx.height, gasUsed: tx.gasUsed } };
  }
  // ---- rule tables (app/tables.mjs, gno/tables/ruletable1): when Onyx's code approvers are slow or stopped, a program
  // that fits a rule table enters through a slot realm Onyx enabled ahead of time, instead of waiting. It stays a
  // table: the slot enters both leagues once, and its table never changes. The slots are deployed by the server itself
  // (deploySlots), only while the approver is working, since a new package needs its approval too.
  const TABLES = ENV.TABLES !== "off" && h.hasTreasury() && !!h.getTables;
  const TABLE_SLOTS = +ENV.TABLE_SLOTS || 5;
  const TABLE_FORCE = ENV.TABLE_FORCE === "1"; // local tests only: act as if Onyx's approver were down
  const TABLE_DEPLOY = ENV.TABLE_DEPLOY === "1"; // local tests only: deploy the slots whatever Onyx's approver does
  const TABLE_SWITCH_MS = +ENV.TABLE_SWITCH_MS || 10 * 60_000; // a release already deployed switches after this long
  const TABLE_SRC = new URL("../gno/tables/ruletable1/", import.meta.url).pathname;
  const reservedSlots = new Set();
  let slotsAt = 0, slotsP = null, slotDeploys = new Map();
  // season 2's slots are new realms (s2table1..N) that enter season 2's leagues; season 1's (ruletable1..N) enter season 1's
  const SLOT = SEASON === 2 ? "s2table" : "ruletable";
  async function slotPaths() { const k = await h.getTables(); return [...Array(TABLE_SLOTS)].map((_, i) => `gno.land/r/${k.addr}/${SLOT}${i + 1}`); }
  function readSlots(force = false) {
    if (!TABLES) return Promise.resolve([]);
    if (!force && slotsP && Date.now() - slotsAt < 60_000) return slotsP;
    slotsAt = Date.now();
    slotsP = (async () => {
      const out = [];
      for (const p of await slotPaths()) {
        let x = { path: p, live: false };
        // one query a slot: a slot Onyx has not enabled (or a node that lags behind) answers with an error
        try { x = { path: p, live: true, ...(await q(p, "TableJSON()")) }; } catch { x.live = false; }
        slotInfo.set(p, x); out.push(x);
      }
      return out;
    })().catch((e) => { slotsAt = 0; throw e; });
    return slotsP;
  }
  async function approverDown() {
    if (TABLE_FORCE) return { slow: true, forced: true };
    const a = await approverStatus().catch(() => null);
    return a && a.slow ? a : null;
  }
  const minsAgo = (t) => Math.max(1, Math.round((Date.now() - t) / 60_000));
  const downWhy = (a) => (a.forced ? " (forced for a local test)" : a.lastEnableAt ? " (last approval " + minsAgo(a.lastEnableAt) + " min ago" + (a.degraded && a.checker && a.checker.lastPass ? "; its package checker last ran at " + new Date(a.checker.lastPass).toISOString().slice(11, 16) + " UTC" : "") + ")" : "");
  // the table for a program, if it fits one exactly; else why not
  async function tableFor(w) {
    let t = tableFromBody(w.body);
    if (t) return { ok: true, table: t, how: "is your program's own code" };
    t = ruleBodyTable(w.body);
    if (t) return { ok: true, table: t, how: "makes the same moves as your code under every seed (your code is a rule read from a game: a first move and an answer to the opponent's last move)" };
    if (!h.withProgram || !w.files) return { ok: false, why: "this server cannot run programs natively" };
    const r = await h.withProgram(w.files, (run) => learnTable(run)).catch((e) => ({ ok: false, why: "it did not run natively (" + String(e.message || e).slice(0, 120) + ")" }));
    if (!r) return { ok: false, why: "it uses a map or cap(), which only the GnoVM runs exactly" };
    return r.ok ? { ok: true, table: r.table, how: `was learned from your code and made exactly your code's moves against all ${r.checked} test sequences of 199 moves, under two seeds` } : { ok: false, why: r.why };
  }
  // enter the program as a table through a free slot; false when no slot is free
  async function tableEntry(job, w, tb, ip, owner, standsFor, down) {
    const slots = await readSlots(true).catch(() => []);
    const slot = slots.find((s) => s.live && s.table === "" && !reservedSlots.has(s.path));
    if (!slot) return false;
    reservedSlots.add(slot.path);
    try {
      const k = await h.getTables();
      const nm = (w.name + " (rule table)").length <= 48 ? w.name + " (rule table)" : w.name.slice(0, 48);
      h.step(job, "table", { label: "Onyx's package approval is down right now" + downWhy(down) + ", so your program enters as a rule table, through " + slot.path + ", a slot realm Onyx enabled ahead of time" + (standsFor ? "; your own realm stays deployed but does not enter, so the program is not in the leagues twice" : "") + ". The table " + tb.how + ". It stays a rule table: it never changes, and the leagues, the ecology and its claims treat it like any entrant." });
      let tx;
      try {
        tx = await h.locked(k.name, () => h.callMany(k, [{ func: "Enter", args: [nm, owner || "", standsFor || "", tb.table], pkg: slot.path }, { func: "Play", args: [String(playState.k)], pkg: LEAGUE, deposit: 3_000_000 }], { max: PLAY_GAS }));
        logTx(job, "table", "slot Enter + league.Play", tx);
      } catch (e) {
        console.error("eco job " + job.id + ": table Enter with the league Play refused, sending Enter alone: " + String(e.message || e).slice(0, 300));
        tx = await h.locked(k.name, () => h.call(k, "Enter", [nm, owner || "", standsFor || "", tb.table], { pkg: slot.path, max: 60_000_000 }));
      }
      for (let i = 0; i < 30 && (await h.height()) <= tx.height; i++) await sleep(700);
      job.table = { slot: slot.path, table: tb.table, reading: readTable(tb.table), how: tb.how, standsFor: standsFor || "" };
      job.path = slot.path;
      slotInfo.set(slot.path, { ...slot, name: nm, owner: owner || "", replaces: standsFor || "", table: tb.table, entered: tx.height });
      slotsAt = 0;
      h.step(job, "table", { status: "ok", tx, slot: slot.path, table: tb.table });
      h.step(job, "enter", { label: "The slot calls Enter: the program joins the queues of the clean league (" + lname(LEAGUE) + ") and the noisy world's league (" + lname(NLEAGUE) + ")", status: "ok", tx });
      await afterEnter(job, { ...w, path: slot.path }, ip);
      return true;
    } finally { reservedSlots.delete(slot.path); }
  }
  // the slot realms are deployed by the table key while Onyx's approver is working, one every tick
  async function deploySlots() {
    if (!TABLES) return;
    try {
      const a = TABLE_DEPLOY ? { slow: false } : await approverStatus().catch(() => null);
      if (!a || a.slow) return; // a new package needs the approver too: wait until it works
      const slots = await readSlots(true);
      const todo = slots.find((s) => !s.live && !(slotDeploys.get(s.path) > Date.now() - 30 * 60_000));
      if (!todo) return;
      const k = await h.getTables();
      const n = /(\d+)$/.exec(todo.path)[1];
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "slot-"));
      try {
        for (const f of fs.readdirSync(TABLE_SRC)) {
          if (!f.endsWith(".gno") || f.endsWith("_test.gno")) continue;
          fs.writeFileSync(path.join(dir, f.replace("ruletable1", SLOT + n)), slotSource(fs.readFileSync(path.join(TABLE_SRC, f), "utf8"), n, { season: SEASON, admin: ADMIN, clean: LEAGUE, noisy: NLEAGUE }));
        }
        fs.writeFileSync(path.join(dir, "gnomod.toml"), `module = "${todo.path}"\ngno = "0.9"\n`);
        slotDeploys.set(todo.path, Date.now());
        const tx = await h.locked(k.name, () => h.addpkg(k, dir, todo.path, 8_000_000));
        console.error("eco: deployed the rule table slot " + todo.path + " at block " + tx.height);
      } finally { fs.rm(dir, { recursive: true, force: true }, () => {}); }
    } catch (e) { console.error("eco: deploying a rule table slot: " + String(e.message || e).slice(0, 300)); }
  }
  if (TABLES) { setTimeout(deploySlots, 20_000).unref?.(); setInterval(deploySlots, 5 * 60_000).unref?.(); }
  // the leagues' room: each league realm caps the entries after the 15 programs of 1980 (MaxEntries, 45), so one
  // generation of the ecology fits in one transaction's gas; the realms have no admin key, so nobody can remove one
  async function leagueRoom() {
    const [a, b] = await Promise.all([qL("LeagueJSON()"), NW.on ? NW.qL("LeagueJSON()").catch(() => null) : null]);
    const left = (x) => (x ? x.maxEntries - (x.size - 15) : Infinity);
    return { left: Math.min(left(a), left(b)), max: a.maxEntries, clean: left(a), noisy: b ? left(b) : null };
  }

  // everything after the deploy: Onyx's approval, Enter, the leagues and the claims. Also run by resumeJob for a
  // release whose wait was cut short (a restart, a deploy of this server): the realm's path is all it needs.
  async function finishEntry(job, w, key, ip) {
      const treasury = await h.getTreasury();
      h.step(job, "live", { label: "Wait for Onyx's code approvers to enable the package" });
      // deployedAt is when the package reached the chain (shown to the visitor); waitFrom starts the wait budget,
      // reset when the server picks a release up again so a resumed wait gets its full LIVE_WAIT_MS
      const t0 = job.waitFrom || job.deployedAt || Date.now(); if (!job.deployedAt) job.deployedAt = t0;
      // a slow approver never ends the release: the server keeps asking every RPC it knows for up to
      // LIVE_WAIT_MS (90 min) and goes on by itself; the visitor can leave and come back to the job or program URL
      for (let n = 0; !(await h.isLive(w.path)); n++) {
        // a long wait while Onyx's approver is down: a program that fits a rule table enters as one instead (once)
        if (TABLES && w.body && !job.tableTried && Date.now() - job.deployedAt > TABLE_SWITCH_MS && n % 10 === 5) {
          const down = await approverDown();
          if (down) {
            const sl = await readSlots().catch(() => []);
            if (sl.some((s) => s.live && s.table === "" && !reservedSlots.has(s.path))) job.tableTried = true;
            const tb = job.tableTried ? await tableFor(w).catch((e) => ({ ok: false, why: String(e.message || e).slice(0, 200) })) : { ok: false, why: "no rule table slot is free" };
            if (tb.ok) {
              h.step(job, "live", { status: "ok", label: "Wait for Onyx's code approvers to enable the package: stopped after " + Math.round((Date.now() - job.deployedAt) / 60_000) + " min, Onyx's approval is down", seconds: Math.round((Date.now() - job.deployedAt) / 1000) });
              if (await tableEntry(job, w, tb, ip, w.owner || "", w.path, down)) return;
              h.step(job, "live", { status: "running", label: "Wait for Onyx's code approvers to enable the package (no rule table slot is free)" });
            } else job.tableNote = "Onyx's package approval is down right now, and this program cannot enter as a rule table instead: " + tb.why + ". It waits for approval.";
          }
        }
        if (Date.now() - t0 > LIVE_WAIT_MS) throw Object.assign(new Error("Onyx's code approvers did not enable the package within " + Math.round(LIVE_WAIT_MS / 60_000) + " minutes" + approverWhy(job.approver) + ". The package stays deployed, and this server enters it by itself as soon as Onyx enables it (it checks every minute); this free entry was not counted"), { code: 504 });
        if (n % 10 === 0) { job.approver = await approverStatus().catch(() => job.approver || null); }
        await sleep(3000);
      }
      h.step(job, "live", { status: "ok", seconds: Math.round((Date.now() - (job.deployedAt || t0)) / 1000) });
      if (key) h.sweep(key).catch(() => {});
      // Enter and the clean league's next Play go in one transaction: the Play right after an Enter draws the
      // joining program's seed (or plays a program queued before it), so the matches can be played one block later
      h.step(job, "enter", { label: "Your realm calls Enter: it joins the queues of the clean league (" + lname(LEAGUE) + ") and the noisy world's league (" + lname(NLEAGUE) + "); the clean league's next Play (the seed draw) goes in the same transaction" });
      let tx2;
      try {
        tx2 = await h.locked(treasury.name, () => h.callMany(treasury, [{ func: "Enter", args: [], pkg: w.path }, { func: "Play", args: [String(playState.k)], pkg: LEAGUE, deposit: 3_000_000 }], { max: PLAY_GAS }));
        logTx(job, "enter", "Enter + league.Play", tx2);
        for (let i = 0; i < 30 && (await h.height()) <= tx2.height; i++) await sleep(700);
      } catch (e) {
        // the Enter alone, as before, when the pair is refused (the league Play is then sent by the step below)
        console.error("eco job " + job.id + ": Enter with the league Play refused, sending Enter alone: " + String(e.message || e).slice(0, 300));
        tx2 = await h.locked(treasury.name, () => h.call(treasury, "Enter", [], { pkg: w.path, max: 60_000_000 }));
      }
      h.step(job, "enter", { status: "ok", tx: tx2 });
      await afterEnter(job, w, ip);
  }
  // after Enter (of a realm or of a rule table's slot): the class room, the leagues, the results
  async function afterEnter(job, w, ip) {
      if (w.room) {
        h.step(job, "room", { label: "Add it to the class room " + w.room + " (" + ROOMS + ".Join)" });
        try { const j = await joinRoom(w.room, w.path, ip); h.step(job, "room", { status: "ok", room: w.room, entries: j.entries }); }
        catch (e) { h.step(job, "room", { status: "failed", error: String(e.message || e) }); }
      }
      await playAll(job, w.path);
      job.replay = await replayOf(w.path).catch(() => null);
      const p = await qE("ProgJSON(" + JSON.stringify(w.path) + ")").catch(() => null);
      // an entry that joined after 11 December 2026 is in the claims, not in ecology/v1
      job.result = p ? { ...p, page: page(w.path) } : await h.claims.programOf("clean", w.path).catch(() => null);
      if (NW.on) {
        job.noisyReplay = await replayOf(w.path, NW).catch(() => null);
        const np = await NW.qE("ProgJSON(" + JSON.stringify(w.path) + ")").catch(() => null);
        job.noisyResult = np ? { ...np, page: h.gnoweb + "/r/" + NECO.replace(/^gno\.land\/r\//, "") + ":prog/" + w.path } : await h.claims.programOf("noisy", w.path).catch(() => null);
      }
      if (!job.result && !job.replay) job.error = "the program finished its league matches but is not in the population yet (benched, or its claims are still being posted): its program page shows which";
      job.timing = { seconds: Math.round((Date.now() - job.t0) / 1000), steps: job.steps.map((s) => ({ key: s.key, seconds: s.t1 ? Math.round((s.t1 - s.t0) / 1000) : null })) };
      learnTimes(job);
      h.bust(); expire();
      job.done = true;
  }
  async function enterJob(job, key, w, ip) {
    job.expect = expectS(); job.expectFrom = [...stepTimes.values()].some((o) => !o.seed) ? "the last releases on this server" : "two releases of 12 December 2026";
    // releases started before this one and still running: they go first wherever two releases share a key or a
    // world's league (the server key's transactions and each world's Play and claims run one at a time)
    Object.defineProperty(job, "ahead", { enumerable: true, get: () => (job.done ? 0 : [...h.jobs.values()].filter((x) => x !== job && !x.done && x.kind === "eco-enter" && x.t0 < job.t0 && !x.steps.some((s) => s.key === "live" && s.status === "running")).length) });
    Object.defineProperty(job, "onClean", { enumerable: false, value: async () => {
      job.replay = await replayOf(w.path).catch(() => null);
      const p = await qE("ProgJSON(" + JSON.stringify(w.path) + ")").catch(() => null);
      // an entry that joined after 11 December 2026 is in the claims, not in ecology/v1
      job.result = p ? { ...p, page: page(w.path) } : await h.claims.programOf("clean", w.path).catch(() => null);
      job.cleanAt = Date.now();
    } });
    try {
      const CL = "Type-check it on GnoVM, play it against the 15 programs of 1980 (the league's code and yours, compiled to Go from the same Gno source) and replay 1980 with it under 8 forecast seeds, off chain: the forecast.";
      h.step(job, "check", { label: CL + paceNote() });
      let r;
      const prev = passedByCode.get(hashOf([w.name, w.body]));
      if (prev && Date.now() - prev.at < REUSE_MS) {
        // the forecast already ran for this exact code: the release uses it
        const now = lastState ? lastState.s.cells.members.length : null, ago = Math.max(1, Math.round((Date.now() - prev.at) / 1000));
        r = { ...prev.r, cached: true, checkedAt: new Date(prev.at).toISOString(),
          reuseLabel: `The forecast for this exact code passed ${ago < 90 ? ago + " s" : Math.round(ago / 60) + " min"} ago, with ${prev.members} programs in the league${now != null && now !== prev.members ? ` (${now} now)` : ""}, so the release uses it and does not run it again` };
      } else {
        try { r = await ecodry({ name: w.name, slug: w.slug, author: key.addr, body: w.body }, (n) => h.step(job, "check", { label: CL + ` Waiting: ${n} check${n > 1 ? "s" : ""} ahead of yours (the server runs one at a time).` })); }
        catch (e) { if (!e.busy) throw e; r = { ok: false, stage: "busy", error: e.message }; }
      }
      if (!r.ok) { h.step(job, "check", { status: "failed", error: r.error, line: r.line }); job.error = r.error; job.done = true; return; }
      h.step(job, "check", { status: "ok", label: r.reuseLabel || (r.cached ? "The forecast for this exact code passed " + Math.max(1, Math.round((Date.now() - Date.parse(r.checkedAt)) / 1000)) + " s ago with the league as it is now, so it is not run again" : CL), cached: !!r.cached, replay: brief(r.replay), forecast: r.forecast || undefined, noisyReplay: r.noisy ? brief(r.noisy.replay) : undefined });
      job.forecast = r.forecast; job.replayForecast = brief(r.replay); job.noisyReplayForecast = r.noisy ? brief(r.noisy.replay) : null;
      const treasury = await h.getTreasury();
      const { bal, left } = await budgetLeft();
      if (bal < ECO_NEED + h.reserve || left < ECO_NEED) {
        const msg = `the ecology's testnet GNOT is too low to play this entry now (it needs about ${(ECO_NEED / 1e6).toFixed(1)} GNOT); the forecast above is what the realm itself computes, and Sign with Adena plays it from your own wallet`;
        h.step(job, "check", { status: "failed", error: msg }); job.error = msg; job.done = true; return;
      }
      // a full league refuses Enter: say so before anything is deployed or counted. With ECO_SEASON=auto, season 1
      // keeps its last places (h.season.switchAt) for releases already on their way, and then the server switches
      const room = await leagueRoom().catch(() => null);
      if (room && room.left > 0 && room.left <= RESERVE_S1) {
        const live2 = await season2Ready();
        const msg = `season 1 is full for new releases: its last ${room.left} place${room.left === 1 ? " is" : "s are"} kept for releases already on their way. ` +
          (live2 ? "New programs go to season 2, which started fresh from the 1980 mix: this server switches to it within a few minutes, once those releases have finished, so try again then"
            : "Season 2, which starts fresh from the 1980 mix, is not live on Onyx yet (its realms wait for Onyx's code approval); until it is, no new program can enter") +
          ". Nothing was deployed and this free entry was not counted; the forecast above is what your program would do";
        h.step(job, "check", { status: "failed", error: msg }); job.error = msg; job.done = true; return;
      }
      if (room && room.left <= 0) {
        const msg = `the leagues are full: each holds at most ${room.max} entries after the 15 programs of 1980, so one generation of the ecology fits in one transaction's gas, and the league realms have no admin key that could remove one. Nothing was deployed and this free entry was not counted; the forecast above is what your program would do`;
        h.step(job, "check", { status: "failed", error: msg }); job.error = msg; job.done = true; return;
      }
      entriesToday++; ipEntries.set(ip, (ipEntries.get(ip) || 0) + 1); job.counted = { ip, day };
      w.owner = key.addr;
      // Onyx's approver is down: a program that fits a rule table enters as one now instead of waiting
      const down = TABLES ? await approverDown() : null;
      if (down) {
        const sl = await readSlots().catch(() => []);
        const free = sl.some((s) => s.live && s.table === "" && !reservedSlots.has(s.path)), any = sl.some((s) => s.live);
        const tb = free ? await tableFor(w).catch((e) => ({ ok: false, why: String(e.message || e).slice(0, 200) })) : null;
        if (tb && tb.ok && (await tableEntry(job, w, tb, ip, key.addr, "", down))) return;
        job.tableNote = "Onyx's package approval is down right now" + downWhy(down) + ", and " +
          (!any ? "this server's rule table slots are not deployed yet (a new package needs Onyx's approval too)" : !tb || tb.ok ? "every rule table slot is in use" : "this program cannot enter as a rule table instead (" + tb.why + ")") +
          ", so it is deployed as a realm and waits for approval: the server enters it by itself once Onyx enables it.";
      }
      h.step(job, "fund", { label: "Fund your guest address with testnet GNOT" });
      await h.fund(key);
      h.step(job, "fund", { status: "ok", address: key.addr });
      h.step(job, "deploy", { label: "Deploy your strategy as a realm under your address" });
      const tx1 = await h.locked(key.name, () => h.addpkg(key, w.dir, w.path, 1_000_000));
      h.step(job, "deploy", { status: "ok", tx: tx1, path: w.path });
      await finishEntry(job, w, key, ip);
    } catch (e) { failJob(job, e); }
    finally { if (w.dir) fs.rm(w.dir, { recursive: true, force: true }, () => {}); }
  }
  // a release that ends before its realm entered gives the visitor's free entry back: a free entry is counted only
  // when the realm is deployed and entered, whatever stopped it (our server, the RPC or Onyx's approver)
  function refund(job) {
    const c = job.counted;
    if (!c || job.steps.some((s) => s.key === "enter" && s.status === "ok")) return;
    job.counted = null;
    if (c.day === day) { entriesToday = Math.max(0, entriesToday - 1); ipEntries.set(c.ip, Math.max(0, (ipEntries.get(c.ip) || 1) - 1)); }
    job.refunded = true;
  }
  function failJob(job, e) {
    const code = typeof e.code === "number" ? e.code : 0;
    const msg = code ? e.message : h.chainError(e);
    if (!code) console.error("eco job " + job.id + ": " + String(e && e.stack || e).slice(0, 1500));
    refund(job);
    const s = job.steps.find((x) => x.status === "running");
    if (s) h.step(job, s.key, { status: "failed", error: msg + (job.refunded && !/not counted/.test(msg) ? " (this free entry was not counted against today's quota)" : "") });
    job.error = msg; job.done = true;
  }
  // ---- releases stuck after their deploy (a slow approver, a restart or a deploy of this server): found again from
  // the chain (the treasury funded the guest address, the guest address deployed the package, the package is not in
  // the clean league) and from this server's own unfinished jobs, then finished by finishEntry
  const jobIdOf = (p) => crypto.createHash("sha256").update("eco-job|" + p).digest("hex").slice(0, 16);
  const resumeTries = new Map();
  async function resumeJob(job, w) {
    if (job.resuming) return;
    job.resuming = true; job.waitFrom = Date.now(); job.done = false; job.error = undefined; job.restarted = undefined;
    job.steps = job.steps.filter((s) => s.status === "ok");
    if (!job.expect) { job.expect = expectS(); job.expectFrom = "the last releases on this server"; }
    try { await finishEntry(job, w, null, job.counted ? job.counted.ip : ""); }
    catch (e) { failJob(job, e); }
    finally { job.resuming = false; }
  }
  async function idxQ(query) {
    const r = await fetch(IDXQ, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(15000) });
    const j = await r.json(); if (j.errors) throw new Error(j.errors[0].message); return j.data.getTransactions || [];
  }
  let scanning = false, lastScan = null;
  // whether a deployed package enters season 2 (its code imports season 2's league); kept per path
  const s2of = new Map();
  async function enters2(p) {
    if (!s2of.has(p)) {
      try { // not readable yet (not enabled by Onyx): not resumed by this scan; a later one reads it
        const names = (await h.abci("vm/qfile", p)).split("\n").map((f) => f.trim()).filter((f) => f.endsWith(".gno"));
        let yes = false;
        for (const f of names) if ((await h.abci("vm/qfile", p + "/" + f)).includes("/season2/")) { yes = true; break; }
        if (names.length) s2of.set(p, yes); else return false;
      } catch { return false; }
    }
    return s2of.get(p);
  }
  async function scanStuck() {
    if (scanning || !h.hasTreasury()) return;
    scanning = true;
    try {
      const t = await h.getTreasury(), ln = h.getLane ? await h.getLane().catch(() => null) : null;
      const H = await h.height(), from = H - RESUME_BLOCKS;
      const froms = [t.addr, ln && ln.addr].filter(Boolean);
      const guests = new Set();
      for (const f of froms) for (const x of await idxQ(`{ getTransactions(where:{block_height:{gt:${from}}, success:{eq:true}, messages:{value:{BankMsgSend:{from_address:{eq:"${f}"}}}}}, order:{heightAndIndex:DESC}, limit:500){ messages{ value{ ... on BankMsgSend{ to_address } } } } }`)) for (const m of x.messages) if (m.value && m.value.to_address) guests.add(m.value.to_address);
      const adds = await idxQ(`{ getTransactions(where:{block_height:{gt:${from}}, success:{eq:true}, messages:{typeUrl:{eq:"add_package"}}}, order:{heightAndIndex:DESC}, limit:500){ block_height messages{ value{ ... on MsgAddPackage{ creator package{ path name } } } } } }`);
      const lg = await qL("CellsJSON()");
      const members = new Set(lg.members.map((m) => m.id));
      // a release that entered as a rule table instead stays out: the program must not be in the leagues twice
      for (const s of await readSlots().catch(() => [])) if (s.replaces) members.add(s.replaces);
      // releases by our own test agents that need no league entry (RESUME_SKIP, comma-separated paths): the leagues' room is limited
      for (const p of (ENV.RESUME_SKIP || "").split(",").filter(Boolean)) members.add(p);
      const pending = [];
      for (const x of adds) for (const m of x.messages) {
        const v = m.value, p = v && v.package && v.package.path;
        if (!p || !guests.has(v.creator) || members.has(p) || !ID_RE.test(p)) continue;
        if (SEASON === 2 && !(await enters2(p))) continue; // a season 1 release left from before the switch: not this season's
        const id = jobIdOf(p), old = h.jobs.get(id);
        if (old && (!old.done || old.steps.some((s) => s.key === "enter" && s.status !== "waiting"))) continue; // running, or it reached Enter
        if ((resumeTries.get(p) || 0) >= 3) continue;
        pending.push(p); // a season 1 release on its way: the switch to season 2 waits for it (seasonCheck)
        resumeTries.set(p, (resumeTries.get(p) || 0) + 1);
        const job = old || { id, kind: "eco-enter", path: p, name: v.package.name, steps: [], t0: Date.now(), done: false, resumed: true };
        if (!old) {
          job.steps.push({ key: "deploy", label: "Deploy your strategy as a realm under your address", status: "ok", path: p, tx: { height: x.block_height }, t0: Date.now(), t1: Date.now() });
          h.jobs.set(id, job);
        }
        if (!job.deployedAt) job.deployedAt = await blockTime(x.block_height).catch(() => undefined);
        job.note = "Picked up again by the server at " + new Date().toISOString().slice(11, 19) + " UTC: its package was deployed at block " + x.block_height + " and had not entered the league yet.";
        console.error("eco: resuming the release of " + p + " (deployed at block " + x.block_height + ")");
        resumeJob(job, { path: p, name: v.package.name });
      }
      lastScan = { at: Date.now(), pending };
    } catch (e) { console.error("eco: scan for stuck releases: " + String(e.message || e).slice(0, 300)); }
    finally { scanning = false; }
  }
  if (h.hasTreasury() && ENV.RESUME !== "off") { setTimeout(scanStuck, 5000).unref?.(); setInterval(scanStuck, 60_000).unref?.(); }

  // ---- the switch to season 2 (ECO_SEASON=auto; see app/server.mjs): when season 1 has switchAt or fewer places
  // left and season 2's realms are live, wait until no job is under way and the last scan for stuck releases found
  // none, then mark the switch (h.season.file), save the state and end the process; app/start.sh starts it again
  // within a second and the server boots in season 2. Checked every 2 minutes.
  let switching = false;
  async function seasonCheck() {
    if (!AUTO || SEASON !== 1 || switching) return;
    try {
      const left = await h.season.s1Left();
      if (left > h.season.switchAt || !(await season2Ready())) return;
      const busy = [...h.jobs.values()].filter((j) => !j.done && Date.now() - (j.t0 || 0) < 3 * 3_600_000);
      // with no place left, a release still on its way cannot enter season 1 anyway: only the jobs under way count
      // (with RESUME=off this server scans for none: nothing of season 1 is resumed, so nothing is waited for)
      const scanOn = h.hasTreasury() && ENV.RESUME !== "off";
      const scanFresh = left <= 0 || !scanOn || (lastScan && Date.now() - lastScan.at < 3 * 60_000), pend = left <= 0 || !scanOn || !lastScan ? [] : lastScan.pending;
      if (busy.length || !scanFresh || pend.length) {
        console.error("season: season 1 has " + left + " places left; switching to season 2 once " + (busy.length ? busy.length + " job(s) under way finish" : !scanFresh ? "the scan for stuck releases has run" : pend.length + " stuck release(s) of season 1 have entered (" + pend.join(", ").slice(0, 300) + ")"));
        return;
      }
      switching = true;
      fs.mkdirSync(path.dirname(h.season.file), { recursive: true });
      fs.writeFileSync(h.season.file, "2");
      try { h.season.save(); } catch {}
      console.error("season: season 1 has " + left + " places left and nothing of it is under way: switching to season 2 (the process ends and app/start.sh starts it again)");
      setTimeout(() => process.exit(0), 1500);
    } catch (e) { console.error("season: check: " + String(e.message || e).slice(0, 300)); }
  }
  if (AUTO && SEASON === 1) { setTimeout(seasonCheck, 90_000).unref?.(); setInterval(seasonCheck, +ENV.ECO_SEASON_CHECK_MS || 120_000).unref?.(); }

  // the reads every visitor's first page makes, kept warm (see snap above)
  const HOTREADS = {
    "eco-state": [4000, async () => ({ ...(await qE("StateJSON()")), ecology: ECO, league: LEAGUE, legends: `gno.land/p/${ADMIN}/legends` })],
    "eco-hist": [30_000, () => historyOf(CW, 700)],
    "eco-matrix": [30_000, () => qE("MatrixJSON()")],
    "eco-founding": [600_000, async () => ({ ...(await qE("FoundingJSON()")), parity })],
    "eco-league": [4000, () => qL("LeagueJSON()")],
    "eco-replays": [5000, async () => {
      const [b, st] = await Promise.all([qR("BoardJSON()"), qR("StateJSON()")]);
      for (const e of b.entries) e.headline = runHeadline(e);
      await withClaims(b, "clean");
      return { ...b, state: st, ecology2: ECO2, page: h.gnoweb + "/r/" + ECO2.replace(/^gno\.land\/r\//, "") };
    }],
    ...(NW.on ? {
      "n-eco-state": [4000, async () => ({ ...(await NW.qE("StateJSON()")), ecology: NECO, league: NLEAGUE, replay: NREPLAY, noise: "1% of moves misread, 5 games per pair" })],
      "n-eco-hist": [30_000, () => historyOf(NW, 500)],
      "n-eco-league": [4000, () => NW.qL("LeagueJSON()")],
      "n-eco-replays": [5000, async () => {
        const [b, st] = await Promise.all([NW.qR("BoardJSON()"), NW.qR("StateJSON()")]);
        for (const e of b.entries) { e.headline = runHeadline(e); if (UNENTRY.has(e.id)) e.cleanId = UNENTRY.get(e.id); }
        await withClaims(b, "noisy");
        return { ...b, state: st, replay: NREPLAY, page: h.gnoweb + "/r/" + NREPLAY.replace(/^gno\.land\/r\//, "") };
      }],
    } : {}),
  };
  // a visitor waits at most 0.4 s for a fresh read; after that the page gets the last good copy, labelled with its block
  const HOTREAD = (k) => snap(k, HOTREADS[k][0], () => read(HOTREADS[k][1]), { hot: true, wait: 400 });
  // read them all at boot and every 25 s, one after another (a few queries, no processor time to speak of), so the
  // 30-second ones are fresh for most visitors
  const warm = async () => { for (const k of Object.keys(HOTREADS)) { HOT.add(k); await snapRead(k, () => read(HOTREADS[k][1])).catch(() => {}); } };
  setTimeout(warm, 2000); setInterval(warm, h.readOnly ? 120_000 : 25_000);
  // an entry's claims on checked/ecology (its replay of 1980 and the shared-population run it joined, in each
  // world) and its share at the end of the latest population claim that holds it
  async function claimsOf(p) {
    if (!h.claims.state.claims.length) await h.claims.refresh().catch(() => {});
    const list = h.claims.state.claims.filter((c) => c.entry === p).map((c) => ({ id: c.id, world: c.world, kind: c.kind, status: c.status, posted: c.posted, until: c.until }));
    const [clean, noisy] = await Promise.all(["clean", "noisy"].map((w) => h.claims.programOf(w, p).catch(() => null)));
    const brief = (x) => (x ? { share: x.program.share, peak: x.program.peak, peakGen: x.program.peakGen, extinctGen: x.program.extinctGen, gen: x.program.gen, claim: x.claim.id, status: x.claim.status } : null);
    return { list, clean: brief(clean), noisy: brief(noisy), realm: h.claims.realm, page: h.claims.page };
  }
  // after an entry has played, the next read of each is a fresh one
  const expire = () => { for (const x of snaps.values()) x.t = 0; };

  return {
    "GET /api/eco/state": async () => ({ ...(await HOTREAD("eco-state")), playing: !!playState.busy, playError: playState.error }),
    // the stride asked for is a ceiling on detail: the kept history (about 700 records) is thinned to it when coarser
    "GET /api/eco/history": async (req, res, url) => {
      const s = +(url.searchParams.get("stride") || 1);
      if (!Number.isInteger(s) || s < 1 || s > 10000) throw bad("stride is a whole number from 1 to 10000");
      return thin(await HOTREAD("eco-hist"), s);
    },
    "GET /api/eco/program": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      if (!ID_RE.test(id)) throw bad("bad program id: 1980/<name> or a realm path");
      return snap("eco-prog" + id, 5000, () => read(async () => {
        const st = await qE("StateJSON()");
        if (!st.programs.some((p) => p.id === id)) throw notFound("no program " + id + " in ecology/v1's population");
        return { ...(await qE("ProgJSON(" + JSON.stringify(id) + ")")), page: page(id) };
      }));
    },
    // every entry's replay of 1980 (ecology/v2): the leaderboard, and one entry's run
    "GET /api/eco/pace": async () => pace(),
    "GET /api/eco/replays": async () => replaySummary(await HOTREAD("eco-replays")),
    "GET /api/eco/replay": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      if (!PATH_RE.test(id)) throw bad("bad entry id: a realm path gno.land/r/<address>/<name>");
      return snap("eco-replay" + id, 10_000, () => read(() => replayOf(id)));
    },
    "GET /api/eco/matrix": async () => HOTREAD("eco-matrix"),
    "GET /api/eco/founding": async () => HOTREAD("eco-founding"),
    "GET /api/eco/league": async () => HOTREAD("eco-league"),
    "GET /api/eco/stuck": async () => snap("eco-stuck", 4000, () => read(async () => ({ stuck: await qL("StuckJSON()") }))),
    // the kept answers of the hot reads, for tools/eco-snap.mjs (baked into the image at deploy time)
    // ---- class rooms
    "GET /api/eco/rooms": async () => ({ rooms: await snap("rooms-list", 10_000, () => read(() => q(ROOMS, "RoomsJSON()"))), realm: ROOMS, page: h.gnoweb + "/r/" + ROOMS.replace(/^gno\.land\/r\//, "") }),
    "GET /api/eco/room": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      if (!ROOM_ID.test(id)) throw bad("bad room id");
      const r = await snap("room:" + id, 5000, () => read(() => q(ROOMS, "RoomJSON(" + JSON.stringify(id) + ")")).catch((e) => { throw /no room/.test(String(e.message)) ? Object.assign(new Error("there is no room " + id), { code: 404 }) : e; }));
      const [clean, noisy] = await Promise.all([HOTREAD("eco-replays"), NW.on ? HOTREAD("n-eco-replays") : null]);
      const treasury = h.hasTreasury() ? await h.getTreasury() : null;
      return { ...r, rows: rankRoom(r.entries, clean, noisy), byServer: !!treasury && r.creator === treasury.addr, realm: ROOMS, page: h.gnoweb + "/r/" + ROOMS.replace(/^gno\.land\/r\//, "") + ":" + id,
        // asOf: the block the room was read at, and whether the replays came from a fresh read (live) or the last good one
        asOf: clean && clean.asOf || roomAsOf("room:" + id) };
    },
    "POST /api/eco/rooms": async (req) => {
      const b = await h.body(req);
      const name = typeof b.name === "string" ? b.name.trim() : "";
      if (!/^[\p{L}\p{N} .,:;'()&/+-]{3,60}$/u.test(name)) throw bad("a room name has 3 to 60 letters, digits, spaces and . , : ; ' ( ) & / + -");
      if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key; call Create on " + ROOMS + " with gnokey"), { code: 503 });
      roomQuota(h.clientIp(req), "create");
      const treasury = await h.getTreasury();
      let tx;
      try { tx = await h.locked(treasury.name, () => h.call(treasury, "Create", [name], { pkg: ROOMS, max: 30_000_000, deposit: 1_000_000 })); }
      catch (e) { throw Object.assign(new Error(roomPanic(e) || h.chainError(e)), { code: 502 }); }
      if (!tx.result) throw Object.assign(new Error("the room's transaction did not return its id"), { code: 502 });
      return { id: tx.result, tx: { hash: tx.hash, height: tx.height, gasUsed: tx.gasUsed } };
    },
    "POST /api/eco/room/join": async (req) => {
      const b = await h.body(req);
      if (typeof b.id !== "string" || !ROOM_ID.test(b.id)) throw bad("bad room id");
      if (typeof b.path !== "string" || !ENTRY_PATH.test(b.path)) throw bad("that is not an entry's realm path (gno.land/r/<address>/<name>)");
      return joinRoom(b.id, b.path, h.clientIp(req));
    },
    "GET /api/eco/snapshot": async () => { const o = {}; for (const k of HOT) if (snaps.has(k)) { const { v, at, height } = snaps.get(k); o[k] = { v, at, height }; } return o; },
    "GET /api/eco/forecast": async (req, res, url) => {
      const p = url.searchParams.get("path") || "", g = +(url.searchParams.get("gens") || 0);
      if (!PATH_RE.test(p)) throw bad("that is not a realm path of the form gno.land/r/<address>/<name>");
      if (!Number.isInteger(g) || g < 0 || g > 1000) throw bad("gens is 0 (the default, 1,000) to 1,000");
      return cached("eco-fc" + p + "|" + g, 20_000, () => read(async () => {
        try { return await qE("Forecast(" + JSON.stringify(p) + "," + g + ")"); }
        catch (e) { const m = /(not entered here[^"\n]*|already in the population[^"\n]*|has not started[^"\n]*|is not in the old open field[^"\n]*)/.exec(String(e.message)); if (m) throw bad(m[1]); throw e; }
      }));
    },
    "POST /api/eco/check": async (req) => {
      const { name, body } = input(await h.body(req));
      try { return short(await ecodry({ name, slug: h.slugify(name).slice(0, 24) + "dry", author: "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy", body })); }
      catch (e) { if (e.busy) return { ok: false, stage: "busy", error: e.message, retryS: e.retryS }; throw e; }
    },
    "POST /api/eco/wrap": async (req) => {
      const b = await h.body(req);
      if (typeof b.author !== "string" || !/^g1[02-9ac-hj-np-z]{38}$/.test(b.author)) throw bad("that is not a gno.land address");
      const { name, body } = input(b);
      const slug = slugFor(name);
      let w;
      try { w = h.wrap({ name, slug, author: b.author, body, eco: true }); } catch (e) { if (e instanceof h.WrapError) throw bad(e.message); throw e; }
      let r;
      try { r = await ecodry({ name, slug, author: b.author, body }); } catch (e) { if (e.busy) return { ok: false, stage: "busy", error: e.message, retryS: e.retryS }; throw e; }
      if (!r.ok) return short(r);
      return { ok: true, name, slug, path: w.path, files: Object.entries(w.files).map(([n, src]) => ({ name: n, body: src })).sort((a, c) => (a.name < c.name ? -1 : 1)),
        replay: r.replay, forecast: r.forecast, noisy: r.noisy || undefined, league: LEAGUE, ecology: ECO, ecology2: ECO2, noisyLeague: NLEAGUE, noisyEcology: NECO, noisyReplay: NREPLAY, chain: h.chain, rpc: h.rpc };
    },
    // what is left today (UTC) of the no-wallet ecology entries, for everyone and for this visitor
    // Onyx's package approver right now: the last enables on chain, how long they took, its checker's status
    "GET /api/eco/approver": async () => approverStatus(),
    "GET /api/eco/quota": async (req) => {
      if (!h.hasTreasury()) return { left: 0, perDay: ECO_DAILY_ENTRIES, visitorLeft: 0, perVisitor: ECO_IP_ENTRIES, treasury: false, why: "treasury" };
      const b = await budgetLeft();
      const used = ipEntries.get(h.clientIp(req)) || 0;
      const funded = b.bal >= ECO_NEED + h.reserve && b.left >= ECO_NEED;
      const left = funded ? Math.max(0, ECO_DAILY_ENTRIES - entriesToday) : 0;
      const visitorLeft = Math.min(left, Math.max(0, ECO_IP_ENTRIES - used));
      // why: when visitorLeft is 0, the reason the page states (the same checks POST /api/eco/enter and the job make)
      const why = visitorLeft ? "" : !funded ? "budget" : used >= ECO_IP_ENTRIES ? "visitor" : "day";
      // dayLimited: the visitor has more of their own left than all visitors together have today
      // the leagues' room (each caps its entries; see leagueRoom) and the free rule table slots
      const lr = (x) => (x && x.maxEntries ? x.maxEntries - (x.size - 15) : null);
      const quick = (p) => Promise.race([p, sleep(3000).then(() => [])]);
      const [cl, nl, sl] = await Promise.all([HOTREAD("eco-league").catch(() => null), NW.on ? HOTREAD("n-eco-league").catch(() => null) : null, TABLES ? quick(readSlots().catch(() => [])) : []]);
      const league = { left: Math.min(...[lr(cl), lr(nl)].filter((x) => x != null)), max: cl && cl.maxEntries };
      // with ECO_SEASON=auto, season 1 counts as full for new releases at RESERVE_S1 places left (kept for those on their way)
      const full = league.left != null && league.left <= RESERVE_S1;
      if (RESERVE_S1) Object.assign(league, { kept: RESERVE_S1, season2: await season2Ready().catch(() => false) });
      // slots: how many this server uses; live: enabled on chain (each is a new package: it needs Onyx's approval)
      const tables = TABLES ? { slots: sl.length, live: sl.filter((s) => s.live).length, free: sl.filter((s) => s.live && s.table === "").length } : null;
      return { season: SEASON, auto: AUTO || undefined, left: full ? 0 : left, perDay: ECO_DAILY_ENTRIES, visitorLeft: full ? 0 : visitorLeft, perVisitor: ECO_IP_ENTRIES, treasury: true, why: full ? "full" : why, used, dayLimited: left < ECO_IP_ENTRIES - used, league, tables };
    },
    // the rule table slots (app/tables.mjs) and whether Onyx's approver is down right now
    "GET /api/eco/tables": async () => {
      if (!TABLES) return { on: false, slots: [] };
      const [sl, a] = await Promise.all([readSlots().catch(() => []), approverDown()]);
      return { on: true, approverDown: !!a, slots: sl.map((s) => ({ path: s.path, live: s.live, free: s.live && s.table === "", name: s.name || undefined, owner: s.owner || undefined, replaces: s.replaces || undefined, table: s.table || undefined, entered: s.entered || undefined })) };
    },
    "POST /api/eco/enter": async (req, res) => {
      const b = await h.body(req);
      if (typeof b.name !== "string") throw bad("bad request");
      const { name, body } = input(b);
      if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key, so it cannot play on chain"), { code: 503 });
      await budgetLeft();
      const ip = h.clientIp(req);
      if ((ipEntries.get(ip) || 0) >= ECO_IP_ENTRIES) throw Object.assign(new Error(`your network address has used its ${ECO_IP_ENTRIES} free no-wallet ecology entries for today (UTC; they are counted per address, so others on the same network count too); the forecast is still free, and Sign with Adena has no daily limit`), { code: 429 });
      if (entriesToday >= ECO_DAILY_ENTRIES) throw Object.assign(new Error("today's no-wallet ecology entries are used up (testnet GNOT is limited); the dry run and every result still work, and Sign with Adena plays from your own wallet"), { code: 429 });
      const key = await h.guest(req, res, true);
      const slug = slugFor(name);
      // a release by our own test tools (the x-builder-test header with the secret token) carries the builder test mark
      // in its realm's source and is labelled a builder test entry (app/ours.mjs)
      const test = isTestRelease(req);
      if (!test && /^\s*builder\b/i.test(name)) throw bad("names that start with \"Builder\" are kept for the builder's own test entries; pick another name");
      let w;
      try { w = h.wrap({ name, slug, author: key.addr, body, eco: true, note: test ? markLine("gno.land/r/" + key.addr + "/" + slug) : "" }); } catch (e) { if (e instanceof h.WrapError) throw bad(e.message); throw e; }
      if (test) addTest(w.path);
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eco-strat-"));
      for (const [f, src] of Object.entries(w.files)) fs.writeFileSync(path.join(dir, f), src);
      const job = { id: jobIdOf(w.path), kind: "eco-enter", path: w.path, name, steps: [], t0: Date.now(), done: false };
      h.jobs.set(job.id, job);
      const room = typeof b.room === "string" && ROOM_ID.test(b.room) ? b.room : "";
      enterJob(job, key, { ...w, name, slug, body, dir, room }, ip);
      return { job: job.id, path: w.path, address: key.addr };
    },
    "POST /api/eco/play": async () => {
      if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key; call the league's and the ecology's Play with gnokey"), { code: 503 });
      const job = { id: crypto.randomBytes(8).toString("hex"), kind: "eco-play", steps: [], t0: Date.now(), done: false };
      h.jobs.set(job.id, job);
      playAll(job).then((st) => { job.result = st ? { gen: st.gen, left: st.left, programs: st.programs.length } : null; job.done = true; h.bust(); expire(); },
        (e) => { const s = job.steps.find((x) => x.status === "running"); const msg = typeof e.code === "number" ? e.message : h.chainError(e); if (s) h.step(job, s.key, { status: "failed", error: msg }); job.error = msg; job.done = true; });
      return { job: job.id };
    },
    // ---- the noisy world: the same reads on noisy/league, noisy/ecology and noisy/replay
    "GET /api/eco/noisy/state": async () => ({ ...(await HOTREAD("n-eco-state")), playing: !!playState.busy, playError: playState.error }),
    "GET /api/eco/noisy/history": async (req, res, url) => {
      const s = +(url.searchParams.get("stride") || 1);
      if (!Number.isInteger(s) || s < 1 || s > 10000) throw bad("stride is a whole number from 1 to 10000");
      return thin(await HOTREAD("n-eco-hist"), s);
    },
    "GET /api/eco/noisy/program": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      if (!ID_RE.test(id)) throw bad("bad program id: 1980/<name> or a realm path");
      return snap("n-eco-prog" + id, 5000, () => read(async () => {
        const st = await NW.qE("StateJSON()");
        if (!st.programs.some((p) => p.id === id)) throw notFound("no program " + id + " in the noisy population (yet)");
        return { ...(await NW.qE("ProgJSON(" + JSON.stringify(id) + ")")), page: h.gnoweb + "/r/" + NECO.replace(/^gno\.land\/r\//, "") + ":prog/" + id };
      }));
    },
    "GET /api/eco/noisy/replays": async () => replaySummary(await HOTREAD("n-eco-replays")),
    "GET /api/eco/noisy/replay": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      if (!PATH_RE.test(id)) throw bad("bad entry id: a realm path gno.land/r/<address>/<name>");
      return snap("n-eco-replay" + id, 10_000, () => read(() => replayOf(id, NW)));
    },
    "GET /api/eco/noisy/parity": async () => {
      const c = noisyParity.cells, f = noisyParity.founding;
      if (!c && !f) throw notFound("this server has no noisy parity files (ref/noisy_parity.json, ref/noisy_eco_parity.json)");
      return { cells: c && { ...c, differing: c.differing.slice(0, 20) }, founding: f && { ...f, perProgram: undefined } };
    },
    "GET /api/eco/noisy/league": async () => HOTREAD("n-eco-league"),
    "GET /api/eco/noisy/stuck": async () => snap("n-eco-stuck", 4000, () => read(async () => ({ stuck: await NW.qL("StuckJSON()") }))),
    // one match of the noisy league, game by game, with the moves each side misread (lower case)
    "GET /api/eco/noisy/match": async (req, res, url) => {
      const a = url.searchParams.get("a") || "", b = url.searchParams.get("b") || "";
      if (!ID_RE.test(a) || !ID_RE.test(b)) throw bad("a and b are program ids");
      return snap("n-eco-match" + a + "|" + b, 600_000, () => read(() => NW.qL("MatchJSON(" + JSON.stringify(a) + "," + JSON.stringify(b) + ")")));
    },
    // one program in both worlds: its replay of 1980 clean (ecology/v2) and noisy (noisy/replay).
    // An entry of the clean league before the noisy world existed has its noisy counterpart in the
    // builder's re-entry gno.land/r/<admin>/noisy/e/<slug> (the same code, entering the noisy league).
    "GET /api/eco/worlds": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      if (!PATH_RE.test(id)) throw bad("bad entry id: a realm path gno.land/r/<address>/<name>");
      return snap("eco-worlds" + id, 10_000, () => read(async () => {
        const nid = REENTRY.get(id) || id;
        // a world without a run for this id is null; any other error (a node not answering) fails the request, so it is not cached
        const none = (e) => (e.code === 404 || notDeployed(e) !== e ? null : Promise.reject(e));
        const [clean, noisy] = await Promise.all([replayOf(id).catch(none), replayOf(nid, NW).catch(none)]);
        return { id, noisyId: nid, reentry: nid !== id, clean, noisy };
      }));
    },
    "GET /api/eco/where": async (req, res, url) => {
      const p = url.searchParams.get("path") || "";
      if (!ID_RE.test(p)) throw bad("bad path");
      return read(async () => {
        const [cells, lg, st] = await Promise.all([qL("CellsJSON()"), qL("LeagueJSON()"), qE("StateJSON()")]);
        const i = cells.members.findIndex((m) => m.id === p);
        const slots = TABLES ? await Promise.race([readSlots().catch(() => []), sleep(3000).then(() => [...slotInfo.values()])]) : [];
        const tbl = slots.find((s) => s.path === p && s.table), by = slots.find((s) => s.replaces === p);
        const table = tbl ? { table: tbl.table, reading: readTable(tbl.table), owner: tbl.owner, replaces: tbl.replaces, entered: tbl.entered } : undefined;
        if (i < 0) {
          if (by) return { path: p, league: null, ecology: null, claims: null, pending: null, replacedBy: { slot: by.path, name: by.name, entered: by.entered } };
          // not in the league yet: a release of it this server is still finishing (waiting for Onyx's approver)
          const j = h.jobs.get(jobIdOf(p)), run = j && !j.done && j.steps.find((s) => s.status === "running");
          return { path: p, league: null, ecology: null, claims: null, pending: j && !j.done ? { job: j.id, step: run ? run.key : null, since: j.deployedAt || j.t0, approver: j.approver || null } : null };
        }
        const m = cells.members[i], qi = lg.queue.findIndex((x) => x.i === i), qm = lg.queue[qi], bm = lg.benched.find((x) => x.i === i);
        const pr = st.programs.find((x) => x.id === p);
        return { path: p,
          league: { i, queued: qi >= 0 ? qi : null, drawn: m.drawn, joined: m.joined, benched: m.benched, why: bm ? bm.why : "", played: qm && qm.joining ? qm.played : null, of: qm && qm.joining ? qm.of : null,
            // season 2: retired from the field (its block and why), and whether it is in the live field now
            ...(cells.sparse ? { season: 2, retired: m.retired, retiredWhy: ((lg.retired || []).find((x) => x.i === i) || {}).why || "", live: cells.live.includes(i) } : {}) },
          ecology: pr ? { k: pr.k, share: pr.share, startGen: pr.startGen, extinctGen: pr.extinctGen, page: page(p) } : null,
          // since 11 December 2026 an entry's runs are claims on checked/ecology (app/claims.mjs)
          claims: await claimsOf(p), table };
      });
    },
  };
}
