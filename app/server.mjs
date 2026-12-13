// Arena of Realms web front end. Reads the arena realm through the chain's RPC; for
// visitors without a wallet it keeps a per-visitor testnet key (encrypted in their own
// cookie), deploys their strategy as a realm under that key, and asks the arena to play it.
import http from "node:http";
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import zlib from "node:zlib";
import os from "node:os";
import path from "node:path";
import { wrap, slugify, normalizeBody, paramMismatch, WrapError } from "../tools/wrap.mjs";
import { writeStrategy, writerReady, writerDown } from "./writer.mjs";
import * as openLeague from "./league.mjs";
import { ecoApi } from "./eco.mjs";
import { claimsApi } from "./claims.mjs";
import { strikeApi } from "./strike.mjs";
import { mainnetApi } from "./mainnet.mjs";
import { gameApi, strategyFile, LEGEND_SLUGS, LEGEND_NAMES } from "./game.mjs";
import { cardApi } from "./card.mjs";
import { dailyApi } from "./daily.mjs";
import { mcpApi } from "./mcp.mjs";
import { markOurs, displayName, startMarkCheck, testCookie, isTestRelease } from "./ours.mjs";
import { keyFrom, signTx } from "./signer.mjs";
import { slotInfo, tableBody } from "./tables.mjs";

const PORT = +process.env.PORT || 8080;
// Entries made by us are labelled in every /api/eco answer (ours: true, and test: true with the name shown as
// "Builder test: ..." for our test entries): app/ours.mjs.
// GNO_RPC first; GNO_RPC_FALLBACK (comma-separated, other public onyx-1 nodes) is used while GNO_RPC is down or
// catching up (Onyx's own RPC went 502 or answered from a node thousands of blocks behind for hours on 2026-12-11)
const RPCS = [...new Set([process.env.GNO_RPC || "https://rpc.onyx.testnets.gno.land:443", ...(process.env.GNO_RPC_FALLBACK || "").split(",").map((s) => s.trim()).filter(Boolean)])];
let RPC = RPCS[0];
async function rpcHeight(u) {
  try {
    const r = await fetch(u.replace(/\/$/, "") + "/status", { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return -1;
    const s = (await r.json()).result.sync_info;
    return s.catching_up ? -1 : +s.latest_block_height;
  } catch { return -1; }
}
let rpcGood = 0; // checks in a row the first RPC was in sync
async function pickRpc() {
  if (RPCS.length < 2) return;
  const hs = await Promise.all(RPCS.map(rpcHeight));
  const best = Math.max(...hs);
  if (best < 0) return;
  rpcGood = hs[0] >= best - 3 ? rpcGood + 1 : 0;
  // back to the first RPC only after 3 good checks in a row; else the first in sync
  const i = rpcGood >= 3 || (RPC === RPCS[0] && rpcGood > 0) ? 0 : hs.findIndex((h, k) => k > 0 && h >= best - 3);
  if (i >= 0 && RPCS[i] !== RPC && !(rpcBad.get(RPCS[i]) > Date.now())) { console.log("rpc: now", RPCS[i], "heights", hs.join(",")); RPC = RPCS[i]; }
}
pickRpc(); setInterval(pickRpc, 60_000).unref();
const CHAIN = process.env.GNO_CHAIN || "onyx-1";
const GNOWEB = process.env.GNOWEB || "https://onyx.testnets.gno.land";
const PKG = process.env.PKG || "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena";
const GNOKEY = process.env.GNOKEY || "gnokey";
const DRYRUN = process.env.DRYRUN || ""; // path to tools/dryrun; empty = skip the local check
const KEYHOME = process.env.KEYHOME || "/tmp/gnokeys";
if (!process.env.APP_SECRET) throw new Error("APP_SECRET is not set; refusing to start (it encrypts guest keys)");
const SECRET = crypto.createHash("sha256").update(process.env.APP_SECRET).digest();
const TREASURY = process.env.TREASURY_MNEMONIC || "";
const FUND = 1_500_000;          // ugnot for a guest: the package deposit (charged when Onyx enables it, ~0.7 GNOT for a short body) plus the addpkg fee
const LOW = 1_200_000;
const GAS_MAX = 300_000_000;     // ordinary calls
const CHALLENGE_GAS = 2_900_000_000; // one Challenge plays 80 matches of 200 moves
const feeFor = (gas) => Math.ceil(gas / 1000) + "ugnot"; // gas price on onyx is 1ugnot per 1000 gas
const MAX_TOPUPS = 3, IP_GUESTS_PER_DAY = 6, IP_ENTRIES_PER_DAY = +process.env.IP_ENTRIES_PER_DAY || 3, DAILY_BUDGET = +process.env.DAILY_BUDGET || 25_000_000, DAILY_ENTRIES = +process.env.DAILY_ENTRIES || 12;
const PUBLIC = path.join(path.dirname(new URL(import.meta.url).pathname), "public");

// ---------- chain reads ----------
// A read (abci_query, /status) is tried on the chosen RPC first, then on every other one in turn, so one node
// answering 502, timing out or refusing a heavy query (its own query gas limit) does not fail the read.
// Errors from reads carry read: true, so a page never calls a failed read "a transaction the chain did not accept".
const readErr = (m, code = 503) => Object.assign(new Error(m), { code, read: true });
async function rpcFetch(url, opts, ms = 10_000) {
  let r;
  try { r = await fetch(url, { ...opts, signal: AbortSignal.timeout(ms) }); }
  catch (e) { throw readErr("the RPC " + new URL(url).host + " is not answering (" + (e.name === "TimeoutError" ? "no answer in " + ms / 1000 + " s" : e.message) + ")"); }
  if (r.status >= 500) throw readErr("the RPC " + new URL(url).host + " answers HTTP " + r.status);
  return r;
}
// an RPC that just failed goes to the end of the line for a minute, so the next reads do not wait on it again
const rpcBad = new Map();
const rpcOrder = () => { const now = Date.now(), all = [RPC, ...RPCS.filter((u) => u !== RPC)]; return [...all.filter((u) => !(rpcBad.get(u) > now)), ...all.filter((u) => rpcBad.get(u) > now)]; };
// the query's own answer (a panic in the realm, "no run for ...") is the same on every node: it is not retried
async function abciAt(u, p, data) {
  const r = await rpcFetch(u, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: p, data: Buffer.from(data).toString("base64") } }) });
  const j = await r.json().catch(() => null);
  const rb = j?.result?.response?.ResponseBase;
  if (!rb) throw readErr("the RPC " + new URL(u).host + " gave no answer to the query");
  if (rb.Error) {
    const t = rb.Error["@type"] || "", log = rb.Log || "";
    // a query too heavy for one node (its query gas limit) is too heavy for the others too: not retried
    if (/OutOfGas|out of gas/i.test(t + log + (rb.Error.value || ""))) throw Object.assign(readErr("the query needs more gas than the node " + new URL(u).host + " allows"), { final: true });
    if (/Timeout/i.test(t + log)) throw Object.assign(readErr("the node " + new URL(u).host + " timed out on the query"), { heavy: true });
    const line = log.split("\n").find((l) => l.includes("Msg") || l.includes("Data")) || rb.Error.value || t || "query failed";
    throw Object.assign(new Error("rpc: " + line), { read: true, final: true });
  }
  return rb.Data ? Buffer.from(rb.Data, "base64").toString() : "";
}
async function abci(p, data = "") {
  let last, heavy = null;
  for (let pass = 0; pass < 2 && !heavy; pass++) {
    for (const u of rpcOrder()) {
      try { return await abciAt(u, p, data); }
      catch (e) { if (e.final) throw e; if (e.heavy) heavy = e; else rpcBad.set(u, Date.now() + 60_000); last = e; }
    }
    if (pass === 0 && !heavy) await new Promise((r) => setTimeout(r, 1500));
  }
  throw heavy || last;
}
const render = (p) => abci("vm/qrender", PKG + ":" + p);
const unq = (s) => { const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim()); return m ? JSON.parse('"' + m[1] + '"') : s; };
const qjson = async (expr) => JSON.parse(unq(await abci("vm/qeval", PKG + "." + expr)));
// qeval reads the realm's state without a transaction (used for the "what one more rating would do" preview)
const qeval = (expr) => abci("vm/qeval", PKG + "." + expr);
// the open round: every entrant against every other entrant and the 15 programs of 1980
const SECOND = process.env.SECOND || PKG.replace(/\/arena$/, "/second");
// The open round is played by the future realm (each match ends at an unknown move); programs still
// join through the second realm, whose field the future realm reads.
const OPEN = process.env.OPEN_ROUND || PKG.replace(/\/arena$/, "/future");
const qjson2 = async (expr) => JSON.parse(unq(await abci("vm/qeval", OPEN + "." + expr)));
// The open league: a program plays every member the moment it joins (see gno/.../openleague).
const LEAGUE = process.env.LEAGUE || PKG.replace(/\/arena$/, "/openleague");
const qjsonL = async (expr) => JSON.parse(unq(await abci("vm/qeval", LEAGUE + "." + expr)));
const pendingL = async () => +unq(await abci("vm/qeval", LEAGUE + ".Pending()")).replace(/[^0-9]/g, "") || 0;
async function balance(addr) {
  const s = await abci("bank/balances/" + addr);
  const m = /(\d+)ugnot/.exec(s);
  return m ? +m[1] : 0;
}
const cache = new Map();
async function cached(key, ms, fn) {
  const c = cache.get(key);
  if (c && Date.now() - c.t < ms) return c.v;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  return v;
}
const bust = () => cache.clear();

// The league's wall: every match of the open league, each replayed by the league realm's read-only Match
// query, then checked against the league's own table (the sums must agree). A played league match never
// changes, so each pair is fetched once and the wall only adds the matches of programs that joined since.
const leagueMatches = new Map();
let leagueWall = null;
async function buildLeagueWall() {
  const lg = await qjsonL("LeagueJSON()");
  if (leagueWall && leagueWall.total === lg.matches) return leagueWall;
  const ids = lg.field.filter((f) => !f.out).map((f) => f.id);
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
  let k = 0;
  const one = async (a, b) => qjsonL("Match(" + JSON.stringify(a) + "," + JSON.stringify(b) + ")");
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (k < pairs.length) {
      const [a, b] = pairs[k++], key = a + "|" + b;
      if (leagueMatches.has(key)) continue;
      const m = await one(a, b).catch(() => one(a, b));
      leagueMatches.set(key, { a, b, as: m.aScore, bs: m.bScore, am: m.aMoves, bm: m.bMoves, len: m.len, height: m.height });
    }
  }));
  const out = pairs.map(([a, b]) => leagueMatches.get(a + "|" + b));
  const sum = new Map();
  for (const m of out) { sum.set(m.a, (sum.get(m.a) || 0) + m.as); if (m.b !== m.a) sum.set(m.b, (sum.get(m.b) || 0) + m.bs); }
  const agrees = lg.field.filter((f) => !f.out).every((f) => sum.get(f.id) === f.score);
  leagueWall = { league: true, total: lg.matches, minLen: lg.minLen, maxLen: lg.maxLen, agrees,
    field: lg.field.filter((f) => !f.out).map((f) => ({ id: f.id, name: f.name, place: f.place, score: f.score })), matches: out };
  return leagueWall;
}
let leagueWallP = null;
const leagueWallOnce = () => (leagueWallP ||= buildLeagueWall().finally(() => { leagueWallP = null; }));

// The wall of a finished round of the future realm, kept for links to it.
const walls = new Map();
async function buildWall(n) {
  const rd = await qjson2("RoundJSON(" + n + ")");
  if (!rd || !rd.done) throw Object.assign(new Error("round " + n + " is not finished"), { code: 404 });
  const ids = rd.field.filter((f) => !f.out).map((f) => f.id);
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
  const out = new Array(pairs.length);
  let k = 0;
  const one = async (a, b) => qjson2("Match(" + JSON.stringify(a) + "," + JSON.stringify(b) + "," + n + ")");
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (k < pairs.length) {
      const i = k++, [a, b] = pairs[i];
      const m = await one(a, b).catch(() => one(a, b));
      out[i] = { a, b, as: m.aScore, bs: m.bScore, am: m.aMoves, bm: m.bMoves, len: m.len || 200 };
    }
  }));
  const sum = new Map();
  for (const m of out) { sum.set(m.a, (sum.get(m.a) || 0) + m.as); if (m.b !== m.a) sum.set(m.b, (sum.get(m.b) || 0) + m.bs); }
  const agrees = rd.field.filter((f) => !f.out).every((f) => sum.get(f.id) === f.score);
  return { round: n, seed: rd.seed, minLen: rd.minLen, maxLen: rd.maxLen, startHeight: rd.startHeight, doneHeight: rd.doneHeight, agrees,
    field: rd.field.filter((f) => !f.out).map((f) => ({ id: f.id, name: f.name, place: f.place, score: f.score })), matches: out };
}

// Strategy names: 2 to 40 letters (any script), digits, spaces and - ' . , ( ) & / % + and dashes.
// Same rule for the dry run and the on-chain entry; the message names the first bad character.
function cleanName(raw) {
  const name = String(raw || "").trim().replace(/\s+/g, " ");
  const chars = [...name];
  if (chars.length < 2 || chars.length > 40) throw bad("give the strategy a name of 2 to 40 characters");
  const badc = chars.find((c) => !/[\p{L}\p{M}\p{N} '\-.,()&/%+\u2013\u2014]/u.test(c));
  if (badc) {
    const cp = "U+" + badc.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
    const shown = /[\p{C}\p{Z}]/u.test(badc) ? `an invisible character (${cp})` : `"${badc}"`;
    throw bad(`${shown} can't be used in a name; use letters, digits, spaces or - ' . , ( ) & / % +`);
  }
  if (!/^[\p{L}\p{N}]/u.test(name)) throw bad("start the name with a letter or a digit");
  return name;
}

// ---------- keys ----------
// Transactions are signed in this process (app/signer.mjs) from each key's mnemonic and broadcast with gnokey
// broadcast. gnokey's own maketx decrypts its keybase with bcrypt on every command, about 0.35 s of processor time,
// and a release sends about ten transactions: on a shared CPU that has used up its burst (1/16 of a core) that was
// minutes. Signing here takes about a millisecond; gnokey broadcast takes about 30 ms.
const homeOf = () => KEYHOME;
// timeout: a broadcast normally answers within a block or two (3 to 8 s); one node held a broadcast 75 s on
// 12 December 2026 and never put it in a block, so a broadcast is given 30 s and then checked (sendMsgs)
function run(args, input, home = KEYHOME, timeout = 90_000) {
  return new Promise((res, rej) => {
    const p = execFile(GNOKEY, [...args, "-home", home], { timeout, maxBuffer: 4 << 20 }, (err, stdout, stderr) => {
      const out = String(stdout) + String(stderr);
      if (err && err.killed) return rej(Object.assign(new Error("unable to send request: no answer within " + Math.round(timeout / 1000) + " s (context deadline exceeded)"), { out }));
      // keep the lines that say why (Data:, "deliver transaction failed", "exceeds") with the last three
      if (err) { const ls = out.trim().split("\n"); return rej(Object.assign(new Error([...ls.filter((l) => /Data:|transaction failed|exceeds/.test(l)).slice(0, 3), ...ls.slice(-3)].join(" ") || err.message), { out })); }
      res(out);
    });
    if (input != null) p.stdin.end(input);
  });
}
const signers = new Map(); // key name -> signer (app/signer.mjs)
// index: the BIP44 address index under the same mnemonic (0 is what gnokey add --recover makes)
async function ensureKey(mnemonic, index = 0) {
  const name = "k" + crypto.createHash("sha256").update(mnemonic + (index ? "/" + index : "")).digest("hex").slice(0, 20);
  if (!signers.has(name)) signers.set(name, keyFrom(mnemonic, index));
  return { name, addr: signers.get(name).addr };
}
const locks = new Map();
function locked(name, fn) {
  const prev = locks.get(name) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  locks.set(name, next);
  return next;
}
function parseTx(out) {
  const g = (re) => (re.exec(out) || [])[1];
  return { height: +g(/HEIGHT:\s+(\d+)/) || 0, gasUsed: +g(/GAS USED:\s+(\d+)/) || 0, hash: g(/TX HASH:\s+(\S+)/) || "", storage: +g(/STORAGE DELTA:\s+(-?\d+)/) || 0,
    result: (g(/\("((?:[^"\\]|\\.)*)" string\)/) || "").replace(/\\"/g, '"') };
}
function chainError(e) {
  const s = String(e.message || e);
  if (s.includes("insufficient")) return "not enough testnet GNOT";
  if (s.includes("out of gas")) return "your strategy used more gas than one transaction allows";
  if (TRANSPORT.test(s)) return "the chain's RPC nodes did not answer in time, so this step stopped; try again in a minute";
  if (s.includes("readonly tainted")) return "the chain refused: your strategy tried to write to state it does not own (readonly tainted object)";
  const m = /arena: ([^"\n]+)/.exec(s);
  return m ? m[1].trim() : "the chain did not accept the transaction";
}
// A transaction goes through the chosen RPC; when that node fails before it has the transaction (the
// simulation could not reach it, the connection was refused, a 5xx), the next RPC is tried and the failing one
// is set aside for two minutes. A broadcast that timed out is not sent again: it may have been delivered.
const TRANSPORT = /unable to send request|context deadline exceeded|connection refused|no such host|i\/o timeout|Bad Gateway|Service Unavailable|Gateway Timeout|unexpected EOF/i;
async function onRpc(build, input, home, simulateOnly = false) {
  let last;
  for (const u of rpcOrder()) {
    try { return await run(build(u), input, home, simulateOnly ? 90_000 : 30_000); }
    catch (e) {
      last = e; e.rpc = u;
      const m = String(e.message || e);
      if (!TRANSPORT.test(m) || !(simulateOnly || /simulate tx|connection refused|no such host|Bad Gateway|Service Unavailable/i.test(m))) throw e;
      rpcBad.set(u, Date.now() + 120_000);
      if (u === RPC) { const nx = RPCS.find((x) => x !== u && !(rpcBad.get(x) > Date.now())); if (nx) { console.log("rpc: now", nx, "after a transaction could not reach", u); RPC = nx; rpcGood = 0; } }
    }
  }
  throw last;
}
// the account's number and next sequence; a node a block behind can report the sequence before this server's
// last transaction, so the sequence this server last used is remembered and the larger one is taken
const nextSeq = new Map();
async function account(addr) {
  const s = await abci("auth/accounts/" + addr);
  const j = s && s !== "null" ? JSON.parse(s) : null, a = j && (j.BaseAccount || j);
  if (!a || a.account_number == null) throw new Error("account " + addr + " does not exist on chain yet (it has never received GNOT)");
  return { num: +a.account_number, seq: Math.max(+a.sequence || 0, nextSeq.get(addr) || 0) };
}
const coins = (n) => (n ? n + "ugnot" : "");
// sign and send msgs from key in one transaction. gas: a fixed gas wanted (no simulation), else the simulation's
// gas plus 15%, at most max (the fee is charged on gas wanted). Called inside locked(key.name).
async function sendMsgs(key, msgs, { max = GAS_MAX, gas = 0, simulateOnly = false, memo = "" } = {}) {
  const k = signers.get(key.name);
  const file = path.join(os.tmpdir(), "tx-" + crypto.randomBytes(6).toString("hex") + ".json");
  try {
    for (let attempt = 0; ; attempt++) {
      const acc = await account(k.addr);
      const put = (g) => fs.writeFileSync(file, JSON.stringify(signTx(k, { msg: msgs, fee: { gas_wanted: String(g), gas_fee: feeFor(g) }, signatures: null, memo }, CHAIN, acc.num, acc.seq)));
      let want = gas;
      if (!want) {
        put(max);
        const sim = parseTx(await onRpc((u) => ["broadcast", "-dry-run", "-remote", u, file], null, KEYHOME, true));
        if (simulateOnly) return sim;
        want = Math.min(max, Math.ceil((sim.gasUsed || max / 1.2) * 1.15));
      }
      put(want);
      try {
        const r = parseTx(await onRpc((u) => ["broadcast", "-remote", u, file], null, KEYHOME));
        nextSeq.set(k.addr, acc.seq + 1);
        return r;
      } catch (e) {
        const s = String(e.out || "") + " " + String(e.message || e);
        // the node stopped waiting for the block (broadcast_tx_commit's own timeout) after taking the transaction:
        // it is in the mempool and usually lands a block or two later. The account's sequence says when it has.
        if (/request timeout|timed out waiting for tx/i.test(s)) {
          for (let i = 0; i < 20; i++) {
            await new Promise((r) => setTimeout(r, 2500));
            const now = await account(k.addr).catch(() => null);
            if (now && now.seq > acc.seq) { nextSeq.set(k.addr, acc.seq + 1); return { height: await height().catch(() => 0), gasUsed: 0, hash: "", storage: 0, result: "", unconfirmed: true }; }
          }
        }
        // the node did not answer (no connection, or no answer within 30 s): if the account's sequence has not moved
        // after 10 s the transaction is not in a block, and it is signed again with the same sequence and sent to the
        // next node (two transactions with one sequence can never both land), twice at most
        if (TRANSPORT.test(s) && attempt < 2) {
          let landed = false;
          for (let i = 0; i < 4 && !landed; i++) { await new Promise((r) => setTimeout(r, 2500)); const now = await account(k.addr).catch(() => null); landed = !!(now && now.seq > acc.seq); }
          if (landed) { nextSeq.set(k.addr, acc.seq + 1); return { height: await height().catch(() => 0), gasUsed: 0, hash: "", storage: 0, result: "", unconfirmed: true }; }
          if (e.rpc) { rpcBad.set(e.rpc, Date.now() + 120_000); if (RPC === e.rpc) { const nx = RPCS.find((x) => x !== e.rpc && !(rpcBad.get(x) > Date.now())); if (nx) { console.log("rpc: now", nx, "after a broadcast got no answer from", e.rpc); RPC = nx; rpcGood = 0; } } }
          continue;
        }
        // refused before a block (a node behind on the sequence): read the account again and sign again, twice
        if (/signature verification failed|wrong sequence|unauthorized/i.test(s) && attempt < 2) { nextSeq.delete(k.addr); await new Promise((r) => setTimeout(r, 2500)); continue; }
        // the transaction was in a block and failed there: its sequence is used
        if (/deliver transaction failed/.test(s)) nextSeq.set(k.addr, acc.seq + 1); else nextSeq.delete(k.addr);
        throw e;
      }
    }
  } finally { fs.rm(file, { force: true }, () => {}); }
}
const callMsg = (key, func, args, { pkg = PKG, deposit = 0, send = 0 } = {}) =>
  ({ "@type": "/vm.m_call", caller: key.addr, send: coins(send), max_deposit: coins(deposit), pkg_path: pkg, func, ...(args.length ? { args: args.map(String) } : {}) });
// simulate first to learn the gas, then send with 15% headroom (the fee is charged on gas wanted)
async function call(key, func, args, { pkg = PKG, max = GAS_MAX, deposit = 0, send = 0, memo = "" } = {}) {
  return sendMsgs(key, [callMsg(key, func, args, { pkg, deposit, send })], { max, memo });
}
// several calls from one key in one transaction (one block instead of one each)
async function callMany(key, calls, { max = GAS_MAX } = {}) {
  return sendMsgs(key, calls.map((c) => callMsg(key, c.func, c.args || [], c)), { max });
}
// simulate only: throws if the call would fail (the ecology's unsticking uses it to search for free)
function simulate(key, func, args, { pkg = PKG, max = GAS_MAX, deposit = 0 } = {}) {
  return locked(key.name, () => sendMsgs(key, [callMsg(key, func, args, { pkg, deposit })], { max, simulateOnly: true }));
}
// a send of ugnot from key to addr
const sendUgnot = (key, to, amount, gas) => sendMsgs(key, [{ "@type": "/bank.MsgSend", from_address: key.addr, to_address: to, amount: amount + "ugnot" }], { gas });
// the package's files as gnokey addpkg reads them (every file of the directory, sorted by name); the chain marks
// the package MPUserAll itself. A package's source is signature-checked even in simulation, so this sends with a
// fixed gas wanted, as gnokey addpkg did here before.
async function addpkg(key, dir, pkgpath, depositUgnot) {
  const files = fs.readdirSync(dir).filter((f) => !f.startsWith(".") && fs.statSync(path.join(dir, f)).isFile()).sort().map((f) => ({ name: f, body: fs.readFileSync(path.join(dir, f), "utf8") }));
  const first = files.find((f) => f.name.endsWith(".gno") && !f.name.endsWith("_test.gno")) || files.find((f) => f.name.endsWith(".gno"));
  const name = first && (/^\s*package\s+([A-Za-z_][A-Za-z0-9_]*)/m.exec(first.body) || [])[1];
  if (!name) throw new Error("no package clause in " + dir);
  return sendMsgs(key, [{ "@type": "/vm.m_addpkg", creator: key.addr, package: { name, path: pkgpath, files }, send: "", max_deposit: coins(depositUgnot) }], { gas: GAS_MAX });
}
// a package is live once any RPC we know answers its files (a node that lags behind still says "invalid package")
async function isLive(pkgpath) {
  try { const s = await abci("vm/qfile", pkgpath); if (s.length > 0) return true; } catch {}
  for (const u of RPCS.slice(1)) { try { const s = await abciAt(u, "vm/qfile", pkgpath); if (s && s.length > 0) return true; } catch {} }
  return false;
}

// ---------- guests ----------
function seal(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", SECRET, iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url");
}
function unseal(s) {
  try {
    const b = Buffer.from(s, "base64url"), d = crypto.createDecipheriv("aes-256-gcm", SECRET, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch { return null; }
}
const cookies = (req) => Object.fromEntries((req.headers.cookie || "").split(/;\s*/).filter(Boolean).map((c) => { const i = c.indexOf("="); return [c.slice(0, i), c.slice(i + 1)]; }));
const ipDay = new Map(), topups = new Map();
let spentDay = "", spent = 0;
function today() { return new Date().toISOString().slice(0, 10); }
async function guest(req, res, create) {
  const c = cookies(req).ar_guest;
  const mn = c && unseal(c);
  if (mn) return ensureKey(mn);
  if (!create) return null;
  const ip = (req.headers["fly-client-ip"] || req.socket.remoteAddress || "") + today();
  if ((ipDay.get(ip) || 0) >= IP_GUESTS_PER_DAY) throw Object.assign(new Error("too many new guest accounts from your network today; try again tomorrow, or deploy with gnokey (see the README)"), { code: 429 });
  ipDay.set(ip, (ipDay.get(ip) || 0) + 1);
  const gen = await run(["generate"]);
  const words = gen.trim().split("\n").pop().trim();
  if (words.split(" ").length < 12) throw new Error("could not make a key");
  res.setHeader("set-cookie", `ar_guest=${seal(words)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
  return ensureKey(words);
}
let treasury = null;
// The noisy lane: the treasury mnemonic's second address (BIP44 index 1) plays the noisy world and posts its claims,
// so the clean world's transactions never wait behind the noisy world's. It is topped up from the treasury.
const LANE_LOW = +process.env.LANE_LOW || 8_000_000, LANE_FILL = +process.env.LANE_FILL || 20_000_000;
let lane = null, laneChecked = 0;
// need: what the caller is about to spend (the claims poster's bonds, deposits and fees); the balance is read
// then even inside the minute, and the lane is filled when it is below that
async function getLane(need = 0) {
  lane = lane || (await ensureKey(TREASURY, 1));
  if (need > 0 || Date.now() - laneChecked > 60_000) {
    laneChecked = Date.now();
    const bal = await balance(lane.addr).catch(() => null);
    if (bal != null && bal < Math.max(LANE_LOW, need)) {
      treasury = treasury || (await ensureKey(TREASURY));
      await locked(treasury.name, () => sendUgnot(treasury, lane.addr, LANE_FILL - bal, 3_000_000)).catch((e) => console.error(new Date().toISOString(), "lane top-up", String(e.message || e).slice(0, 200)));
    }
  }
  return lane;
}
// The rule tables' key (app/tables.mjs): the treasury mnemonic's third address (BIP44 index 2). It deploys the slot
// realms gno.land/r/<it>/ruletable1..N and fills them; it is not in the leagues' builders list, so the chain does not
// mark a visitor's table as the builder's. Topped up from the treasury like the lane.
let tablesKey = null, tablesChecked = 0;
async function getTables() {
  tablesKey = tablesKey || (await ensureKey(TREASURY, 2));
  if (Date.now() - tablesChecked > 60_000) {
    tablesChecked = Date.now();
    const bal = await balance(tablesKey.addr).catch(() => null);
    if (bal != null && bal < LANE_LOW) {
      treasury = treasury || (await ensureKey(TREASURY));
      await locked(treasury.name, () => sendUgnot(treasury, tablesKey.addr, LANE_FILL - bal, 3_000_000)).catch((e) => console.error(new Date().toISOString(), "tables top-up", String(e.message || e).slice(0, 200)));
    }
  }
  return tablesKey;
}
async function sweep(key) {
  const amt = (await balance(key.addr)) - 1000;
  if (amt < 50_000) return;
  treasury = treasury || (await ensureKey(TREASURY));
  await locked(key.name, () => sendUgnot(key, treasury.addr, amt, 1_000_000));
}
async function fund(key) {
  const bal = await balance(key.addr);
  if (bal >= LOW) return bal;
  if (!TREASURY) throw new Error("guest accounts are not funded on this server");
  if (spentDay !== today()) { spentDay = today(); spent = 0; }
  const n = topups.get(key.addr) || 0;
  if (n >= MAX_TOPUPS || spent + FUND > DAILY_BUDGET) throw Object.assign(new Error("the guest budget is used up for today; deploy with gnokey and your own testnet GNOT (see the README)"), { code: 429 });
  treasury = treasury || (await ensureKey(TREASURY));
  await locked(treasury.name, () => sendUgnot(treasury, key.addr, FUND, 3_000_000));
  topups.set(key.addr, n + 1); spent += FUND;
  return bal + FUND;
}


// ---------- state on disk ----------
// The jobs of the last two hours and every daily counter (no-wallet entries, guest accounts, AI writes, checks,
// rooms) are written to STATE_FILE every 3 s and read back at start, so a restart of the server process (a crash,
// or the kernel stopping it for memory; the image's start script starts it again within a second) loses nothing.
// Fly gives this machine no volume: a deploy or a restart of the whole machine starts from the image, and then
// the file is gone too.
const STATE_FILE = process.env.STATE_FILE || "/tmp/arena-state/state.json";
const BOOT = new Date().toISOString();
const persisted = new Map();
let bootState = null;
try { bootState = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch {}
const asMap = (m) => [...m.entries()];
// name: a key in the file; get: what to save; set: called once with what was saved before the restart
function persist(name, get, set) {
  persisted.set(name, get);
  if (bootState && bootState[name] !== undefined) { try { set(bootState[name]); } catch (e) { console.error("state: could not restore " + name + ": " + e.message); } }
}
function saveState() {
  const o = { at: new Date().toISOString(), boot: BOOT, since: bootState ? bootState.since || bootState.boot : BOOT };
  for (const [k, get] of persisted) { try { o[k] = get(); } catch {} }
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE + ".tmp", JSON.stringify(o));
  fs.renameSync(STATE_FILE + ".tmp", STATE_FILE);
}
setInterval(() => { try { saveState(); } catch (e) { console.error("state: " + e.message); } }, 3000).unref();
const restartedAt = bootState ? { at: bootState.at, boot: BOOT } : null;
if (restartedAt) console.log("state: restored from", STATE_FILE, "written", bootState.at);

// ---------- jobs ----------
const jobs = new Map();
// a job that was running when the process stopped cannot go on; it says so, and what of it is already on chain
persist("jobs", () => [...jobs.values()].filter((j) => Date.now() - j.t0 < 2 * 3_600_000), (xs) => {
  for (const j of xs) {
    if (!j.done) {
      const run = (j.steps || []).find((s) => s.status === "running"), entered = (j.steps || []).some((s) => s.key === "enter" && s.status === "ok");
      const deployed = j.kind === "eco-enter" && (j.steps || []).some((s) => s.key === "deploy" && s.status === "ok");
      const msg = `the server process restarted at ${BOOT.slice(11, 19)} UTC while this ran${run ? ` (at: ${String(run.label || run.key).split(/[.:;]/)[0]})` : ""}.` +
        (entered ? " Your realm had already entered: the league plays it and the server's regular rounds post its claims within a few minutes; its program page shows them."
          : deployed ? " Your realm is deployed: the server picks this release up again within a minute and finishes it (this page keeps following it)." : " Nothing of it reached the chain after the last step marked done.");
      if (run) Object.assign(run, { status: "failed", error: msg, t1: Date.now() });
      Object.assign(j, { done: true, error: msg, restarted: true, resuming: undefined });
    }
    jobs.set(j.id, j);
  }
});
let entriesDay = "", entries = 0, quotaBal = null;
const entriesByIp = new Map(); // free no-wallet entries per visitor (IP) today, so one busy visitor cannot use up everyone's
const clientIp = (req) => String(req.headers["fly-client-ip"] || req.socket.remoteAddress || "");
function rollDay() { if (entriesDay !== today()) { entriesDay = today(); entries = 0; entriesByIp.clear(); } }
// entries whose Challenge failed on chain for good (numbers.json), so the page can say so
const FAILED = (() => { try { const c = JSON.parse(fs.readFileSync(new URL("../numbers.json", import.meta.url), "utf8")).cheatOnChain; return c ? { [c.path]: { height: c.failedHeight, error: c.error.split(" (")[0], explorer: c.explorer } } : {}; } catch { return {}; } })();
function step(job, key, patch) {
  let s = job.steps.find((x) => x.key === key);
  if (!s) { s = { key, status: "running", t0: Date.now() }; job.steps.push(s); }
  Object.assign(s, patch);
  if (patch.status && patch.status !== "running") s.t1 = Date.now();
}
async function enterJob(job, key, w) {
  try {
    if (DRYRUN) {
      step(job, "check", { label: "Type-check and dry run against the 15 legends (off chain)" });
      if (dryWaiting) step(job, "check", { label: `Type-check and dry run against the 15 legends (off chain; ${dryWaiting} ahead in the queue)` });
      const out = await runDry(["--name", w.name, "--slug", w.slug, "--author", key.addr, "--body-file", w.bodyFile, "--json"]);
      step(job, "check", { label: "Type-check and dry run against the 15 legends (off chain)" });
      let r; try { r = JSON.parse(out.out); } catch { r = { ok: false, error: (out.errOut || out.out || "dry run failed").trim().split("\n").slice(-6).join("\n") }; }
      if (r.ok && r.gas && !r.gas.fits) r = { ok: false, error: `the challenge would use about ${(r.gas.chainEstimate / 1e9).toFixed(2)} billion gas, over the 3 billion a transaction may use, so it cannot be played on chain: ${GAS_ADVICE}` };
      if (!r.ok) { step(job, "check", { status: "failed", error: r.error }); job.done = true; job.error = r.error; return; }
      step(job, "check", { status: "ok", dry: r });
      // testnet GNOT is scarce: take the entry only if the treasury can pay for all of it (funding, the measured
      // Challenge, and its league matches), so an accepted entry never stops halfway
      treasury = treasury || (await ensureKey(TREASURY));
      const need = FUND + Math.ceil((r.gas?.chainEstimate || CHALLENGE_GAS) / 1000) + LEAGUE_NEED, have = await balance(treasury.addr);
      if (have < need) { const msg = `the arena's testnet GNOT is too low to play this entry (it needs about ${(need / 1e6).toFixed(1)} GNOT, ${(have / 1e6).toFixed(1)} are left); the dry run above is still its place, and Sign with Adena plays it from your own wallet`; step(job, "check", { status: "failed", error: msg }); job.done = true; job.error = msg; return; }
    }
    entries++;
    if (w.ip) entriesByIp.set(w.ip, (entriesByIp.get(w.ip) || 0) + 1);
    step(job, "fund", { label: "Fund your guest address with testnet GNOT" });
    await fund(key);
    step(job, "fund", { status: "ok", address: key.addr });
    step(job, "deploy", { label: "Deploy your strategy as a realm under your address" });
    const tx1 = await locked(key.name, () => addpkg(key, w.dir, w.path, 1_000_000));
    step(job, "deploy", { status: "ok", tx: tx1, path: w.path });
    step(job, "live", { label: "Wait for Onyx's code approvers to enable the package" });
    const t0 = Date.now();
    while (!(await isLive(w.path))) {
      if (Date.now() - t0 > 600_000) throw Object.assign(new Error("the package was not enabled within 10 minutes; it stays parked and will be played once Onyx enables it"), { code: 504 });
      await new Promise((r) => setTimeout(r, 2000));
    }
    step(job, "live", { status: "ok", seconds: Math.round((Date.now() - t0) / 1000) });
    // the deposit is paid; send what the guest did not use back to the treasury for the next visitor
    sweep(key).catch((e) => console.error(new Date().toISOString(), "sweep", String(e.message || e).slice(0, 200)));
    step(job, "enter", { label: "Your realm calls arena.Enter and is registered under your address" });
    // anyone may send the transaction; the strategy realm itself is the caller arena.Enter sees and records
    treasury = treasury || (await ensureKey(TREASURY));
    const tx2 = await locked(treasury.name, () => call(treasury, "Enter", [], { pkg: w.path, max: 60_000_000 }));
    step(job, "enter", { status: "ok", tx: tx2 });
    step(job, "play", { label: "Play the 15 legends and yourself: 80 matches, 16,000 moves" });
    treasury = treasury || (await ensureKey(TREASURY));
    const tx3 = await locked(treasury.name, () => call(treasury, "Challenge", [w.path], { max: CHALLENGE_GAS }));
    step(job, "play", { status: "ok", tx: tx3 });
    bust();
    job.result = await qjson("EntrantJSON(" + JSON.stringify(w.path) + ")");
    // the open league: the new program plays every member now, so its place there is part of the answer
    try {
      const lg0 = await qjsonL("LeagueJSON()");
      step(job, "league", { label: `Play every program of the open league: ${lg0.programs + 1} matches` });
      await playLeague(10 * 60_000);
      const lg = await qjsonL("LeagueJSON()"), me = lg.field.find((f) => f.id === w.path);
      if (me) step(job, "league", { status: "ok", place: me.place, of: lg.field.filter((f) => !f.out).length, per200: me.moves ? Math.round((me.score * 2000) / me.moves) / 10 : null });
      else step(job, "league", { status: "failed", error: "it joins the open league within a few minutes" });
    } catch (e) {
      step(job, "league", { status: "failed", error: "it joins the open league within a few minutes" });
      console.error(new Date().toISOString(), "league", String(e.message || e).slice(0, 300));
    }
    bust();
    job.done = true;
  } catch (e) {
    const code = typeof e.code === "number" ? e.code : 0;
    if (!code) console.error(new Date().toISOString(), "job", job.id, String(e.message || e).slice(0, 800));
    const s = job.steps.find((x) => x.status === "running");
    const msg = code ? e.message : chainError(e);
    if (s) step(job, s.key, { status: "failed", error: msg });
    job.error = msg; job.done = true;
  } finally {
    if (w.dir) fs.rm(w.dir, { recursive: true, force: true }, () => {});
  }
}

// ---------- the open round ----------
// Every ROUND_EVERY_H hours, if challenged entrants are waiting, the server starts a round of the
// future realm (programs join through the second realm) and plays it with Step from the treasury. Anyone may do the same with gnokey.
const ROUND_EVERY_H = +process.env.ROUND_EVERY_H || 12;
const STEP_RESERVE = 4_000_000; // keep this much on top of RESERVE for new entries
const roundState = { busy: false, k: 40, last: null, error: null, steps: [] };
async function blockTime(h) {
  const r = await fetch(RPC.replace(/\/$/, "").replace(/:443$/, "") + "/block?height=" + h).then((x) => x.json());
  return Date.parse(r.result.block.header.time);
}
async function playRound() {
  treasury = treasury || (await ensureKey(TREASURY));
  for (;;) {
    const r = await qjson2("RoundJSON(0)");
    if (!r || r.done) return r;
    if ((await balance(treasury.addr)) < RESERVE + STEP_RESERVE) throw new Error("treasury too low to play the round");
    try {
      const tx = await locked(treasury.name, () => call(treasury, "Step", [String(roundState.k)], { pkg: OPEN, max: CHALLENGE_GAS }));
      roundState.steps.push({ round: r.round, k: roundState.k, height: tx.height, gas: tx.gasUsed, hash: tx.hash });
      if (roundState.steps.length > 50) roundState.steps.shift();
      bust();
    } catch (e) {
      if (/out of gas/i.test(String(e.message || e)) && roundState.k > 1) { roundState.k = Math.floor(roundState.k / 2); continue; }
      throw e;
    }
  }
}
// Plays the open league until nobody is waiting to join (or the deadline passes): each Play call plays up to
// leagueState.k matches, halved after an out-of-gas. Serialized: one caller at a time.
const leagueState = { k: 40, busy: null, steps: [], error: null };
const LEAGUE_NEED = 1_300_000; // what one entry's league matches cost now (about 1.1 billion gas for 31 matches, plus storage)
const LEAGUE_FLOOR = 1_500_000; // one Play of every match for a field of 30 or so; below RESERVE, so an accepted entry can still join
function playLeague(deadlineMs = 15 * 60_000) {
  if (leagueState.busy) return leagueState.busy;
  leagueState.busy = (async () => {
    const t0 = Date.now();
    treasury = treasury || (await ensureKey(TREASURY));
    while (Date.now() - t0 < deadlineMs && (await pendingL()) > 0) {
      if ((await balance(treasury.addr)) < LEAGUE_FLOOR) throw new Error("treasury too low to play the league");
      try {
        const tx = await locked(treasury.name, () => call(treasury, "Play", [String(leagueState.k)], { pkg: LEAGUE, max: CHALLENGE_GAS, deposit: 3_000_000 }));
        leagueState.steps.push({ k: leagueState.k, height: tx.height, gas: tx.gasUsed, hash: tx.hash });
        if (leagueState.steps.length > 50) leagueState.steps.shift();
        bust();
      } catch (e) {
        if (/out of gas/i.test(String(e.message || e)) && leagueState.k > 1) { leagueState.k = Math.floor(leagueState.k / 2); continue; }
        throw e;
      }
    }
    leagueState.error = null;
  })().catch((e) => { leagueState.error = String(e.message || e).slice(0, 300); console.error(new Date().toISOString(), "league", leagueState.error); throw e; })
    .finally(() => { leagueState.busy = null; });
  return leagueState.busy;
}
async function leagueTick() {
  if (!TREASURY || process.env.ROUNDS === "off" || leagueState.busy || Date.now() - (leagueState.tick || 0) < 60_000) return;
  leagueState.tick = Date.now();
  try { if ((await pendingL()) > 0) await playLeague(); } catch {}
}
if (TREASURY && process.env.ROUNDS !== "off") { setTimeout(leagueTick, 20_000); setInterval(leagueTick, 2 * 60_000); }

// The future realm's 12-hourly rounds: off since the league took over (ROUNDS_FUTURE=on brings them back).
async function roundTick() {
  if (process.env.ROUNDS_FUTURE !== "on") return;
  if (!TREASURY || roundState.busy || process.env.ROUNDS === "off" || Date.now() - (roundState.tick || 0) < 60_000) return;
  roundState.tick = Date.now();
  roundState.busy = true;
  try {
    let r = await qjson2("RoundJSON(0)");
    if (r && !r.done) { roundState.playing = true; r = await playRound(); }
    const waiting = +unq(await abci("vm/qeval", OPEN + ".Waiting()")).replace(/[^0-9]/g, "") || 0;
    if (!waiting) return;
    if (r && Date.now() - (await blockTime(r.startHeight)) < ROUND_EVERY_H * 3600_000) return;
    treasury = treasury || (await ensureKey(TREASURY));
    if ((await balance(treasury.addr)) < RESERVE + STEP_RESERVE) return;
    roundState.playing = true;
    await locked(treasury.name, () => call(treasury, "Start", [], { pkg: OPEN, max: CHALLENGE_GAS }));
    bust();
    roundState.last = await playRound();
    roundState.error = null;
  } catch (e) {
    roundState.error = String(e.message || e).slice(0, 300);
    console.error(new Date().toISOString(), "round", roundState.error);
  } finally { roundState.busy = false; roundState.playing = false; }
}
if (TREASURY && process.env.ROUNDS !== "off") { setTimeout(roundTick, 30_000); setInterval(roundTick, 10 * 60_000); }
// build the latest finished round's wall ahead of the first visitor
function warmWall() { leagueWallOnce().catch(() => {}); }
setTimeout(warmWall, 5_000); setInterval(warmWall, 10 * 60_000);
// copy the league members' sources once, so the first dry run after a boot does not wait for them
setTimeout(() => qjsonL("LeagueJSON()").then((lg) => openLeague.spec(abci, lg, fs.mkdtempSync(path.join(os.tmpdir(), "warm-")))).catch((e) => console.error("league warm-up: " + e.message)), 15_000);

// ---------- http ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".ico": "image/x-icon", ".woff2": "font/woff2" };
function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
async function body(req) {
  let s = "";
  for await (const ch of req) { s += ch; if (s.length > 400_000) throw Object.assign(new Error("the request is over 400 KB; a strategy's function body may be at most 6,000 bytes"), { code: 413 }); }
  try { return JSON.parse(s || "{}"); }
  catch { throw Object.assign(new Error("the request body is not valid JSON"), { code: 400 }); }
}
const bad = (m) => Object.assign(new Error(m), { code: 400 });
const tooBig = (body) => { const n = Buffer.byteLength(body, "utf8"); if (n > 6000) throw bad(`the function body is ${n.toLocaleString("en")} bytes; the limit is 6,000`); };
const ID_RE = /^(?:1980\/[a-z]{2,30}|gno\.land\/r\/g1[02-9ac-hj-np-z]{38}\/[a-z][a-z0-9]{1,29})$/;
// What to do about a strategy over the gas cap; the same words wherever the cap refuses one.
const GAS_ADVICE = "it does too much work on every move. For counts over the whole match use defections(theirs) or cooperations(theirs), which cost the same on move 200 as on move 1; for anything else look only at the last few moves; and avoid deep recursion";
const PATH_RE = /^gno\.land\/r\/g1[0-9a-z]{38}\/[a-z][a-z0-9_]{0,30}$/;
const RESERVE = +process.env.TREASURY_RESERVE || 6_000_000; // keep this much for demos; refuse new entries below it
async function height() {
  let last;
  for (const u of rpcOrder()) {
    try { const j = await (await rpcFetch(u.replace(/\/$/, "") + "/status", {}, 8_000)).json(); const s = j.result.sync_info; if (!s.catching_up) return +s.latest_block_height; }
    catch (e) { last = e; }
  }
  throw last || readErr("no RPC is in sync");
}
// Two dry runs at a time, the rest wait. Each dry run limits itself by processor time, not wall
// time, so two sharing the CPU slow each other down without either being refused for it, and an
// endless loop is stopped within seconds of processor time instead of holding a slot.
const DRY_SLOTS = +process.env.DRY_SLOTS || 2;
let dryActive = 0, dryWaiting = 0, checking = 0;
const dryLine = [];
function runDry(args) {
  dryWaiting++;
  return new Promise((res) => {
    const go = () => {
      dryWaiting--; dryActive++;
      execFile(DRYRUN, args, { timeout: 120_000, maxBuffer: 4 << 20 }, (err, so, se) => {
        dryActive--;
        const next = dryLine.shift(); if (next) next();
        res({ err, out: String(so), errOut: String(se) });
      });
    };
    if (dryActive < DRY_SLOTS) go(); else dryLine.push(go);
  });
}

// ---------- AI writer: plain words -> Go body -> the same dry run as typed code ----------
const WRITES_PER_DAY = +process.env.WRITES_PER_DAY || 400, WRITES_PER_IP = +process.env.WRITES_PER_IP || 40;
let writesDay = "", writes = 0;
const writeIp = new Map();
// the daily counters, kept across a restart of the process (see "state on disk")
persist("quota", () => ({ entriesDay, entries, entriesByIp: asMap(entriesByIp), ipDay: asMap(ipDay), topups: asMap(topups), spentDay, spent, writesDay, writes, writeIp: asMap(writeIp) }), (o) => {
  ({ entriesDay, entries, spentDay, spent, writesDay, writes } = o);
  for (const [m, xs] of [[entriesByIp, o.entriesByIp], [ipDay, o.ipDay], [topups, o.topups], [writeIp, o.writeIp]]) for (const [k, v] of xs || []) m.set(k, v);
});
async function dryCheck(name, body) {
  const slug = slugify(name).slice(0, 24) + "dry";
  try { wrap({ name, slug, author: "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy", body }); } catch (e) { if (e instanceof WrapError) return { ok: false, stage: "input", error: e.message }; throw e; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dry-"));
  const bodyFile = path.join(dir, ".body");
  fs.writeFileSync(bodyFile, body);
  try {
    const out = await runDry(["--name", name, "--slug", slug, "--author", "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy", "--body-file", bodyFile, "--json"]);
    try { return JSON.parse(out.out); } catch { return { ok: false, stage: "internal", error: (out.errOut || out.out || "dry run failed").trim().split("\n").slice(-6).join("\n") }; }
  } finally { fs.rm(dir, { recursive: true, force: true }, () => {}); }
}
// The ecology build checks the model's code with the ecology's own dry run (POST /api/eco/check: type-check,
// matches against the population on chain, the realm's Forecast), not the arena's 15-legend dry run.
async function ecoCheck(name, body) {
  const req = { headers: {}, socket: {}, async *[Symbol.asyncIterator]() { yield JSON.stringify({ name, body }); } };
  try { return await handlers["POST /api/eco/check"](req); }
  catch (e) { return { ok: false, stage: e.code === 429 ? "busy" : e.code === 400 ? "input" : "internal", error: e.message }; }
}
// the ecology's dry-run pace (GET /api/eco/pace): a slow last check is said in the step's label, so the page never looks hung
async function ecoPaceNote() {
  const p = await handlers["GET /api/eco/pace"]?.().catch(() => null);
  if (p && p.lastOk === false) return ` The last check ran out of time after ${Math.round(p.lastMs / 1000)} s because the server was busy; this one may take long too.`;
  return p && p.lastMs > 25_000 ? ` The last check took ${Math.round(p.lastMs / 1000)} s: this small server's shared processor slows down after many checks in a row.` : "";
}
// the writer's own probes (writer.mjs parts[].probe), played on the native build of the code (game.probe); returns the
// parts whose probe the code fails, as a step of the job. A probe whose move depends on the seed, or that the code
// cannot be built or run for, is not counted (the dry run reports a code that does not build).
// bad.tft: the code made exactly Tit for Tat's moves against every one of TFT_SEQS, though the request has two parts
// or more and does not simply ask for Tit for Tat (a punishment counted down before the new defection is checked,
// for example, leaves plain Tit for Tat).
const TFT_SEQS = ["CDDCCCCCCCCC", "CDCDCDCDCCCC", "DDDCCCDCCCCC", "CCCDDDDCCCCD", "DCCCCCDDCCCC", "CDDDDDDDDCCC"];
const tftOf = (s) => "C" + s.slice(0, -1);
const JUST_TFT = (idea) => /tit[\s-]*for[\s-]*tat|\btft\b/i.test(idea) && !/\d|\b(but|except|unless|then|after|aber|pero|mais|mutta)\b|doubl|forgiv|punish|alternat|retaliat|test|probe|grudg|random|chance/i.test(idea);
async function probeParts(job, attempt, w, body, final) {
  const ps = (w.parts || []).map((p, i) => ({ ...p.probe, asked: p.asked, i })).filter((p) => p.expect && !/^not done/i.test(w.parts[p.i].code));
  const askTft = (w.parts || []).length >= 2 && !JUST_TFT(job.idea || "");
  if ((!ps.length && !askTft) || !game.probe) return [];
  const pk = "probe" + attempt;
  step(job, pk, { label: "Play the code against each part's own example moves (" + ps.length + (ps.length === 1 ? " probe" : " probes") + (askTft ? " and " + TFT_SEQS.length + " test sequences that tell it from Tit for Tat" : "") + ", off chain)" });
  let got = null;
  try { got = await game.probe(strategyFile(wrap({ name: w.name, slug: "probe", author: "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", body, eco: true }).files), ps, askTft ? TFT_SEQS : []); } catch {}
  if (!got) { step(job, pk, { status: "ok", note: "not run (the code does not build natively; the check below decides)" }); return []; }
  const bad = ps.map((p, k) => ({ ...p, got: got[k] })).filter((p) => p.got && p.got !== p.expect);
  bad.tft = askTft && got.plays.length === TFT_SEQS.length && got.plays.every((m, k) => m === tftOf(TFT_SEQS[k]));
  step(job, pk, bad.length ? { status: "failed", error: bad.length + " of " + ps.length + " parts do not do what they say" } : bad.tft && !final ? { status: "failed", error: "it plays exactly like Tit for Tat on " + TFT_SEQS.length + " test sequences, though its parts ask for more" } : bad.tft ? { status: "ok", note: "it plays exactly like Tit for Tat on " + TFT_SEQS.length + " test sequences" } : { status: "ok" });
  return bad;
}
async function writeJob(job, idea) {
  const history = [];
  let probeRetried = false;
  try {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const wk = "write" + attempt, ck = "check" + attempt;
      step(job, wk, { label: attempt === 1 ? "An AI model writes the Gno from your words" : "The model reads the error and rewrites its code" });
      const w = await writeStrategy(job.idea, history, { eco: job.eco });
      if (w.refuse) { step(job, wk, { status: "failed", error: "The model declined: " + w.refuse }); job.error = "The model declined: " + w.refuse; job.done = true; return; }
      let body = normalizeBody(w.body);
      step(job, wk, { status: "ok", model: w.model, how: w.how, lines: body.split("\n").length });
      job.model = w.model;
      job.attempts.push({ name: w.name, body, how: w.how, differs: w.differs, parts: w.parts });
      if (Buffer.byteLength(body, "utf8") > 6000) { history.push({ ...w, error: "the body is over 6,000 bytes; make it shorter" }); continue; }
      // each part's probe: the code is played against the opponent's moves the part names, and its next move checked
      if (job.eco) {
        const bad = await probeParts(job, attempt, w, body, probeRetried || attempt >= 3);
        if ((bad.length || bad.tft) && !probeRetried && attempt < 3) {
          probeRetried = true;
          const tftErr = "against each of the opponent's move sequences " + TFT_SEQS.join(", ") + " the code makes exactly Tit for Tat's moves (C first, then the opponent's last move), yet the parts describe more than Tit for Tat. If the request asks for exactly Tit for Tat, reply with the same JSON. Otherwise the code drops a part: a common slip is a punishment counter lowered before the new defection is checked, which restarts it at 1 every time. Fix it, and give each part a probe on which the move it asks for differs from Tit for Tat's";
          const err = bad.map((x) => "for \u201c" + x.asked + "\u201d, after the opponent's moves " + (x.theirs || "(none: the first move)") + " the code plays " + x.got + ", but this part asks for " + x.expect).concat(bad.tft ? [tftErr] : []).join("; ");
          job.attempts[job.attempts.length - 1].error = "the code does not do what its parts say: " + err;
          history.push({ ...w, probe: true, error: err + ". Fix the code so that every part does what was asked; if a part cannot be done, say so in \"differs\"." });
          continue;
        }
        if (bad.length) {
          for (const x of bad) { const p = w.parts[x.i]; p.code = "not done (checked by playing it): after " + (x.theirs || "no moves") + " it plays " + x.got + ", not " + x.expect; }
          const note = "Checked by playing the code: " + bad.map((x) => "\u201c" + x.asked + "\u201d is not done (after the opponent's moves " + (x.theirs || "(none)") + " it plays " + x.got + ", not " + x.expect + ")").join("; ") + ".";
          w.differs = (w.differs ? w.differs + " " : "") + note;
          Object.assign(job.attempts[job.attempts.length - 1], { parts: w.parts, differs: w.differs });
        }
      }
      const check = job.eco ? ecoCheck : dryCheck;
      step(job, ck, { label: job.eco ? "Type-check, play it against the fifteen programs of 1980 and replay 1980 with it under 8 forecast seeds (off chain)." + (await ecoPaceNote()) : "Type-check and dry run against the 15 legends (off chain)" + (dryWaiting ? `; ${dryWaiting} ahead in the queue` : "") });
      let r = await check(w.name, body);
      // other visitors' dry runs held the one CPU past the type-check limit: wait and try once more
      if (r.stage === "busy") { step(job, ck, { label: "The server is busy; checking again in 15 s" }); await new Promise((res) => setTimeout(res, 15_000)); r = await check(w.name, body); }
      if (r.stage === "busy") { // not the program's fault: give the visitor's write back
        writes = Math.max(0, writes - 1); if (job.ip) writeIp.set(job.ip, Math.max(0, (writeIp.get(job.ip) || 1) - 1));
        step(job, ck, { status: "failed", error: r.error + " (this write was not counted against today's limit)" });
        job.result = { name: w.name, body, how: w.how, parts: w.parts, differs: w.differs || "", model: w.model, failed: r.error + " This write was not counted against today's limit; the code above is the model's, unchecked.", attempts: attempt };
        job.done = true;
        return;
      }
      if (r.ok && !job.eco && !r.gas?.fits) r = { ok: false, stage: "gas", error: `it plays correctly off chain but would use about ${(r.gas.chainEstimate / 1e9).toFixed(2)} billion gas, over the 3 billion a transaction may use: ${GAS_ADVICE}` };
      if (r.ok) {
        step(job, ck, { status: "ok", dry: job.eco ? undefined : r });
        job.result = { name: w.name, body, how: w.how, parts: w.parts, differs: w.differs || "", model: w.model, dry: job.eco ? undefined : { place: r.place, avg: r.avg, gas: r.gas }, forecast: job.eco ? r.forecast : undefined, replay: job.eco ? r.replay : undefined, noisy: job.eco ? r.noisy || undefined : undefined, ms: job.eco ? r.ms : undefined, attempts: attempt, earlier: job.attempts.slice(0, -1).map((a) => a.error).filter(Boolean) };
        job.done = true;
        return;
      }
      const err = (r.line && !/line \d/i.test(r.error || "") ? "line " + r.line + ": " : "") + (r.error || "dry run failed");
      step(job, ck, { status: "failed", error: err });
      job.attempts[job.attempts.length - 1].error = err;
      // The VM refused what the program tried (e.g. writing to the arena's history): that is the answer, not a bug to fix.
      if (/Gno VM refused|readonly|read-only|cannot modify|unauthorized|external realm|not owned/i.test(err) || r.stage === "timeout" || r.stage === "internal" || (/panic|crashed/i.test(err) && /\bpanic\(/.test(body))) {
        job.result = { name: w.name, body, how: w.how, parts: w.parts, differs: w.differs || "", model: w.model, failed: err, attempts: attempt };
        job.done = true;
        return;
      }
      history.push({ ...w, error: err });
    }
    const last = job.attempts[job.attempts.length - 1];
    job.result = { ...last, model: job.model, failed: last.error || "the model's code did not pass the dry run in three tries", attempts: job.attempts.length };
    job.done = true;
  } catch (e) {
    job.error = e.message; job.done = true;
    // the writer being out (its provider's spend limit) is ours, not the visitor's: the write is not counted
    if (e.code === 503 && writes > 0) { writes--; if (job.ip && writeIp.get(job.ip) > 0) writeIp.set(job.ip, writeIp.get(job.ip) - 1); }
    const s = job.steps.find((x) => x.status === "running");
    if (s) Object.assign(s, { status: "failed", error: e.message, t1: Date.now() });
  }
}
const handlers = {
  // video: VIDEO_URL (fly.eco.toml [env], or a Fly secret, which wins); empty until the ecology's video is published
  "GET /api/eco/config": async () => handlers["GET /api/config"](),
  "GET /api/config": async () => ({ writer: !writerReady() ? "none" : writerDown() ? "down" : "up", rpc: RPC, chain: CHAIN, pkg: PKG, gnoweb: GNOWEB, repo: process.env.REPO_URL || "", video: process.env.VIDEO_URL || "", failed: FAILED, builderUntil: +process.env.BUILDER_UNTIL || 0, season: +process.env.ECO_SEASON || 1 }),
  // how many free no-wallet entries are left today, so nobody writes code only to be refused
  "GET /api/quota": async (req) => {
    rollDay();
    const mine = entriesByIp.get(clientIp(req)) || 0;
    let open = !!TREASURY && entries < DAILY_ENTRIES;
    if (open) { if (!quotaBal || Date.now() - quotaBal.t > 60_000) { treasury = treasury || (await ensureKey(TREASURY)); quotaBal = { t: Date.now(), v: await balance(treasury.addr) }; } open = quotaBal.v >= RESERVE; }
    return { open, left: open ? DAILY_ENTRIES - entries : 0, daily: DAILY_ENTRIES, mineLeft: open ? Math.max(0, Math.min(IP_ENTRIES_PER_DAY - mine, DAILY_ENTRIES - entries)) : 0, perVisitor: IP_ENTRIES_PER_DAY };
  },
  "GET /api/board": async () => cached("board", 4000, async () => { const [b, h] = await Promise.all([qjson("BoardJSON()"), height().catch(() => 0)]); return { ...b, height: h }; }),
  "GET /api/matrix": async () => cached("matrix", 60_000, () => qjson("MatrixJSON()")),
  "GET /api/round": async () => { leagueTick(); return cached("round", 5000, async () => {
    const [league, field, pending] = await Promise.all([qjsonL("LeagueJSON()"), qjson2("FieldJSON()"), pendingL()]);
    return { pkg: LEAGUE, entryPkg: SECOND, futurePkg: OPEN, league, field, pending, playing: !!leagueState.busy };
  }); },
  // every match of a finished round, replayed by free read-only queries (built once: a finished round never changes)
  "GET /api/wall": async (req, res, url) => {
    if (!url.searchParams.get("round")) return leagueWallOnce();
    let n = +(url.searchParams.get("round") || 0);
    if (!Number.isInteger(n) || n < 0 || n > 100000) throw bad("bad round");
    if (!n) { const cur = await cached("round0", 30_000, () => qjson2("RoundJSON(0)")); n = cur && cur.done ? cur.round : (cur?.round || 1) - 1; }
    if (n < 1) throw Object.assign(new Error("no round has been played yet"), { code: 404 });
    if (!walls.has(n)) { const p = buildWall(n); walls.set(n, p); p.catch(() => walls.delete(n)); }
    return walls.get(n);
  },
  // one match between any two programs of the open field: a free read-only query
  "GET /api/match": async (req, res, url) => {
    const a = url.searchParams.get("a") || "", b = url.searchParams.get("b") || "", n = +(url.searchParams.get("round") || 0);
    if (!ID_RE.test(a) || !ID_RE.test(b) || !Number.isInteger(n) || n < 0 || n > 100000) throw bad("bad program id or round");
    const field = await cached("field", 30_000, () => qjson2("FieldJSON()"));
    const ids = new Set((Array.isArray(field) ? field : field.field || []).map((f) => f.id));
    for (const x of [a, b]) if (ids.size && !ids.has(x)) throw Object.assign(new Error("no program with id " + x + " in the open field; the ids are in /api/round"), { code: 404 });
    if (url.searchParams.get("round") === null) { // the league's match if both have joined, else one full 200-move match
      const lg = await cached("leagueField", 10_000, () => qjsonL("LeagueJSON()"));
      const inL = new Set(lg.field.map((f) => f.id));
      if (inL.has(a) && inL.has(b)) return cached("L" + a + "|" + b, 600_000, async () => ({ league: true, ...(await qjsonL("Match(" + JSON.stringify(a) + "," + JSON.stringify(b) + ")")) }));
    }
    return cached("m" + a + "|" + b + "|" + n, 600_000, () => qjson2("Match(" + JSON.stringify(a) + "," + JSON.stringify(b) + "," + n + ")"));
  },
  // 30 seeded dry runs of the sample program and of Tit for Tat (ref/sample30.mjs); static, from the repo.
  "GET /api/seeds": async () => cached("seeds", 3_600_000, async () => {
    const j = JSON.parse(await fs.promises.readFile(path.join(path.dirname(new URL(import.meta.url).pathname), "../ref/sample30.json"), "utf8"));
    const pick = (a) => a.map((x) => ({ place: x.place, avg: x.avg }));
    return { method: j.method, tf2t: pick(j.tf2t), tft: pick(j.tft), stats: j.stats };
  }),
  "GET /api/entrant": async (req, res, url) => { const p = url.searchParams.get("path") || ""; if (!PATH_RE.test(p)) throw bad("that is not a realm path of the form gno.land/r/<address>/<name>"); return cached("e" + p, 4000, () => qjson("EntrantJSON(" + JSON.stringify(p) + ")")); },
  "GET /api/recheck": async (req, res, url) => {
    const p = url.searchParams.get("path") || ""; if (!PATH_RE.test(p)) throw bad("bad path");
    const t0 = Date.now();
    const sim = unq(await abci("vm/qeval", PKG + ".Simulate(" + JSON.stringify(p) + ")"));
    return { path: p, simulate: sim, ms: Date.now() - t0 };
  },
  "GET /api/me": async (req, res) => { const k = await guest(req, res, false); return k ? { address: k.addr, balance: await balance(k.addr) } : { address: null }; },
  "GET /api/job": async (req, res, url) => {
    const j = jobs.get(url.searchParams.get("id") || "");
    if (!j) throw Object.assign(new Error(`this server has no job with that id. The server started at ${BOOT.slice(0, 16).replace("T", " ")} UTC (a new version was deployed or the machine restarted; the machine keeps no disk across that), so a job from before then is gone. If a release had reached Enter, its program is still played: open its realm path on the program page.`), { code: 404, boot: BOOT });
    return j;
  },
  "GET /api/boot": async () => ({ boot: BOOT, restoredFrom: restartedAt, stateFile: STATE_FILE }),
  "POST /api/check": async (req) => {
    const b = await body(req);
    if (typeof b.body !== "string") throw bad("bad request");
    const name = cleanName(typeof b.name === "string" && b.name !== "" ? b.name : "My strategy");
    { const pm = paramMismatch(b.body); if (pm) throw bad(pm); }
    b.body = normalizeBody(b.body);
    tooBig(b.body);
    if (!DRYRUN) throw Object.assign(new Error("this server has no dry run"), { code: 503 });
    if (dryWaiting >= 6) throw Object.assign(new Error(`${dryWaiting} dry runs are queued on this small server; try again in a minute`), { code: 429 });
    const slug = slugify(name).slice(0, 24) + "dry";
    try { wrap({ name, slug, author: "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy", body: b.body }); } catch (e) { if (e instanceof WrapError) throw bad(e.message); throw e; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dry-"));
    const bodyFile = path.join(dir, ".body");
    fs.writeFileSync(bodyFile, b.body);
    checking++;
    try {
      // the open league as it stands now, so the dry run can also say where the program would place there
      let lg = null, lspec = null;
      try { lg = await cached("leagueField", 10_000, () => qjsonL("LeagueJSON()")); lspec = await openLeague.spec(abci, lg, dir); } catch (e) { console.error("league estimate skipped: " + e.message); lg = null; }
      const out = await runDry(["--name", name, "--slug", slug, "--author", "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy", "--body-file", bodyFile, "--json", ...(lspec ? ["--league", lspec] : [])]);
      let r; try { r = JSON.parse(out.out); } catch { r = { ok: false, error: (out.errOut || out.out || "dry run failed").trim().split("\n").slice(-6).join("\n") }; }
      if (r.ok && r.gas && !r.gas.fits) r = { ...r, ok: false, stage: "gas", error: `it plays correctly off chain but would use about ${(r.gas.chainEstimate / 1e9).toFixed(2)} billion gas, over the 3 billion a transaction may use, so it cannot be played on chain: ${GAS_ADVICE}` };
      return { ok: !!r.ok, place: r.place, avg: r.avg, gas: r.gas, line: r.line, stage: r.stage, error: r.error, ms: r.ms,
        opponents: Array.isArray(r.opponents) ? r.opponents.map((o) => ({ name: o.name, paperPlace: o.paperPlace, mine: o.mine, theirs: o.theirs })) : undefined,
        league: r.ok && lg ? openLeague.estimate(r.league, lg) : null };
    } finally { checking--; fs.rm(dir, { recursive: true, force: true }, () => {}); }
  },
  // Your own wallet (Adena): the server wraps and dry-runs the code under the wallet's
  // address and the exact path it will have, so the dry-run place is the on-chain place.
  // The browser then signs addpkg, Enter and Challenge itself; the server sends nothing.
  "POST /api/wrap": async (req) => {
    const b = await body(req);
    if (typeof b.body !== "string" || typeof b.author !== "string") throw bad("bad request");
    if (!/^g1[02-9ac-hj-np-z]{38}$/.test(b.author)) throw bad("that is not a gno.land address");
    const name = cleanName(typeof b.name === "string" && b.name !== "" ? b.name : "My strategy");
    { const pm = paramMismatch(b.body); if (pm) throw bad(pm); }
    b.body = normalizeBody(b.body);
    tooBig(b.body);
    if (!DRYRUN) throw Object.assign(new Error("this server has no dry run"), { code: 503 });
    if (dryWaiting >= 6) throw Object.assign(new Error(`${dryWaiting} dry runs are queued on this small server; try again in a minute`), { code: 429 });
    const slug = slugify(name).slice(0, 24) + crypto.randomBytes(2).toString("hex");
    let w;
    try { w = wrap({ name, slug, author: b.author, body: b.body }); } catch (e) { if (e instanceof WrapError) throw bad(e.message); throw e; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wrap-"));
    const bodyFile = path.join(dir, ".body");
    fs.writeFileSync(bodyFile, b.body);
    checking++;
    try {
      const out = await runDry(["--name", name, "--slug", slug, "--author", b.author, "--body-file", bodyFile, "--json"]);
      let r; try { r = JSON.parse(out.out); } catch { r = { ok: false, error: (out.errOut || out.out || "dry run failed").trim().split("\n").slice(-6).join("\n") }; }
      if (r.ok && r.gas && !r.gas.fits) r = { ok: false, error: `the challenge would use about ${(r.gas.chainEstimate / 1e9).toFixed(2)} billion gas, over the 3 billion a transaction may use, so it cannot be played on chain: ${GAS_ADVICE}` };
      if (!r.ok) return { ok: false, error: r.error, stage: r.stage, line: r.line };
      return { ok: true, name, slug, path: w.path, files: Object.entries(w.files).map(([n, src]) => ({ name: n, body: src })).sort((a, b) => (a.name < b.name ? -1 : 1)), dry: { place: r.place, avg: r.avg, gas: r.gas }, arena: PKG, chain: CHAIN, rpc: RPC };
    } finally { checking--; fs.rm(dir, { recursive: true, force: true }, () => {}); }
  },
  "GET /api/live": async (req, res, url) => { const p = url.searchParams.get("path") || ""; if (!PATH_RE.test(p)) throw bad("bad path"); return { path: p, live: await isLive(p) }; },
  "POST /api/write": async (req) => {
    const b = await body(req);
    const idea = typeof b.idea === "string" ? b.idea.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim() : "";
    if (idea.length < 3 || !/\p{L}{2,}/u.test(idea)) throw bad("describe the strategy in a few words first");
    if (idea.length > 1000) throw bad(`the description is ${idea.length} characters; the limit is 1,000: keep the rule itself (when to cooperate, when to defect, for how long) and leave out the reasons`);
    if (!writerReady()) throw Object.assign(new Error("this server has no AI writer configured; write the code by hand or pick a known strategy"), { code: 503 });
    if (writerDown()) throw Object.assign(new Error(writerDown()), { code: 503 });
    if (!DRYRUN) throw Object.assign(new Error("this server has no dry run"), { code: 503 });
    if (writesDay !== today()) { writesDay = today(); writes = 0; writeIp.clear(); }
    const ip = req.headers["fly-client-ip"] || req.socket.remoteAddress || "";
    if (writes >= WRITES_PER_DAY) throw Object.assign(new Error("the AI writer has used today's budget; write the code by hand or pick a known strategy above"), { code: 429 });
    if ((writeIp.get(ip) || 0) >= WRITES_PER_IP) throw Object.assign(new Error(`you have used today's ${WRITES_PER_IP} AI-written programs from this network; write the code by hand, or come back tomorrow`), { code: 429 });
    if (dryWaiting >= 6) throw Object.assign(new Error(`${dryWaiting} dry runs are queued on this small server; try again in a minute`), { code: 429 });
    writes++; writeIp.set(ip, (writeIp.get(ip) || 0) + 1);
    for (const [id, j] of jobs) if (j.done && Date.now() - j.t0 > 3_600_000) jobs.delete(id);
    const job = { id: crypto.randomBytes(8).toString("hex"), kind: "write", idea, eco: b.eco === true, steps: [], attempts: [], t0: Date.now(), done: false };
    Object.defineProperty(job, "ip", { value: ip, enumerable: false }); // kept off the /api/job reply
    jobs.set(job.id, job);
    writeJob(job, idea);
    return { job: job.id };
  },
  "POST /api/enter": async (req, res) => {
    const b = await body(req);
    if (typeof b.name !== "string" || typeof b.body !== "string") throw bad("bad request");
    const name = cleanName(b.name);
    { const pm = paramMismatch(b.body); if (pm) throw bad(pm); }
    b.body = normalizeBody(b.body);
    tooBig(b.body);
    if (!TREASURY) throw Object.assign(new Error("this server has no treasury key, so it cannot play on chain"), { code: 503 });
    rollDay();
    const ip = clientIp(req);
    if ((entriesByIp.get(ip) || 0) >= IP_ENTRIES_PER_DAY) throw Object.assign(new Error(`you have used your ${IP_ENTRIES_PER_DAY} free no-wallet entries for today (UTC), so other visitors get theirs; dry runs are still free, and Sign with Adena has no daily limit`), { code: 429 });
    if (entries >= DAILY_ENTRIES) throw Object.assign(new Error("today's on-chain entries are used up (testnet GNOT is limited); the board and every past result still load, and you can deploy with gnokey (see the README)"), { code: 429 });
    treasury = treasury || (await ensureKey(TREASURY));
    if ((await balance(treasury.addr)) < RESERVE) throw Object.assign(new Error("the arena's testnet GNOT for new entries is used up; dry runs, the board and every past result still work, and Sign with Adena (or gnokey, see the README) plays from your own wallet"), { code: 429 });
    const key = await guest(req, res, true);
    const slug = slugify(name).slice(0, 24) + crypto.randomBytes(2).toString("hex");
    let w;
    try { w = wrap({ name, slug, author: key.addr, body: b.body }); } catch (e) { if (e instanceof WrapError) throw bad(e.message); throw e; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strat-"));
    for (const [f, src] of Object.entries(w.files)) fs.writeFileSync(path.join(dir, f), src);
    const bodyFile = path.join(dir, ".body");
    fs.writeFileSync(bodyFile, b.body);
    const job = { id: crypto.randomBytes(8).toString("hex"), path: w.path, name, steps: [], t0: Date.now(), done: false };
    jobs.set(job.id, job);
    enterJob(job, key, { ...w, name, slug, dir, bodyFile, ip });
    return { job: job.id, path: w.path, address: key.addr };
  },
};
// ---------- the season releases enter ----------
// ECO_SEASON=auto: season 1 while its leagues have room; season 2 once season 1 is full, or has ECO_SWITCH_AT (2) or
// fewer places left and no season 1 release is still on its way (those places are kept for it). Decided here, at
// boot, from the chain: season 1's room, and whether season 2's realms are live (both leagues founded, the claims
// realm answering). The switch itself happens in app/eco.mjs (seasonCheck): it waits for every release under way to
// finish, writes SEASON_FILE and ends this process; app/start.sh starts it again within a second, in season 2.
// ECO_SEASON=1 or 2 fixes the season. ECO_TEST_S1_LEFT (tests only) replaces season 1's room as read from the chain
// (for the switch; the release's own room check still reads the chain).
const S1A = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", S1 = { checked: `gno.land/r/${S1A}/checked/ecology`, clean: `gno.land/r/${S1A}/ecoleague/v1`, noisy: `gno.land/r/${S1A}/noisy/league` };
const S2P = { clean: `gno.land/r/${S1A}/season2/league`, noisy: `gno.land/r/${S1A}/season2/noisy`, checked: `gno.land/r/${S1A}/season2/claims` };
const SEASON_AUTO = process.env.ECO_SEASON === "auto", SWITCH_AT = +process.env.ECO_SWITCH_AT || 2;
const SEASON_FILE = path.join(path.dirname(STATE_FILE), "season");
const leagueOf = async (p) => JSON.parse(unq(await abci("vm/qeval", p + ".LeagueJSON()")));
async function s1Left() {
  const t = process.env.ECO_TEST_S1_LEFT; // tests only: a number, or the path of a file that holds one
  if (t) return t.startsWith("/") ? +fs.readFileSync(t, "utf8").trim() : +t;
  const [a, b] = await Promise.all([leagueOf(S1.clean), leagueOf(S1.noisy)]);
  return Math.min(a.maxEntries - (a.size - 15), b.maxEntries - (b.size - 15));
}
async function season2Live() {
  try {
    const [a, b] = await Promise.all([leagueOf(S2P.clean), leagueOf(S2P.noisy), abci("vm/qeval", S2P.checked + ".ClaimsJSON(0,0)")]);
    return a.done >= 15 && b.done >= 15;
  } catch { return false; }
}
if (SEASON_AUTO) {
  let season = 1, why = "";
  try {
    const marked = (() => { try { return fs.readFileSync(SEASON_FILE, "utf8").trim() === "2"; } catch { return false; } })();
    const [left, live2] = await Promise.race([Promise.all([s1Left(), season2Live()]), new Promise((_, no) => setTimeout(() => no(new Error("no answer in 30 s")), 30_000))]);
    if (live2 && (left <= 0 || marked)) season = 2;
    why = "season 1 has " + left + " places left; season 2 is " + (live2 ? "live" : "not live") + (marked ? "; this machine switched to season 2 before" : "");
  } catch (e) { why = "could not read the leagues (" + String(e.message || e).slice(0, 120) + "): season 1 for now; app/eco.mjs checks again"; }
  process.env.ECO_SEASON = String(season);
  if (season === 2) Object.assign(process.env, { ECOLEAGUE: S2P.clean, NOISY_LEAGUE: S2P.noisy, CHECKED: S2P.checked });
  console.log("season: " + season + " (auto: " + why + ")");
}
// ---------- the ecology (app/eco.mjs): /api/eco/*; its claims (app/claims.mjs): /api/eco/claims* ----------
const claims = claimsApi({ persist, asMap, abci, unq, cached, get rpc() { return RPC; }, gnoweb: GNOWEB, locked, call, callMany, balance, body, clientIp, getLane: TREASURY ? getLane : null,
  hasTreasury: () => !!TREASURY, getTreasury: async () => (treasury = treasury || (await ensureKey(TREASURY))) });
Object.assign(handlers, claims.handlers);
// "Strike a lie" (app/strike.mjs): the first screen. The bounty key is the treasury mnemonic's fourth address
// (BIP44 index 3), funded once from tavern; it posts the bounty's lies and is our backstop watcher.
let bountyKey = null;
const NUMBERS = (() => { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "..", "numbers.json"), "utf8")); } catch { return {}; } })();
const strike = strikeApi({ rpcs: RPCS, gnoweb: GNOWEB, numbers: NUMBERS, persist, asMap, body, clientIp, balance, locked, call, guest, isTest: isTestRelease, isLive,
  hasTreasury: () => !!TREASURY,
  getBounty: async () => (bountyKey = bountyKey || (await ensureKey(TREASURY, 3))),
  ourKey: async (k) => (!TREASURY ? null : k === "bounty" ? (await ensureKey(TREASURY, 3)).addr : (await ensureKey(TREASURY)).addr),
  // fill key up to need from the treasury, if the treasury stays at or above floor
  topUp: async (key, need, floor) => {
    const bal = await balance(key.addr);
    if (bal >= need) return bal;
    treasury = treasury || (await ensureKey(TREASURY));
    const amt = need - bal + 50_000, tb = await balance(treasury.addr);
    if (tb - amt < floor) throw Object.assign(new Error("the page's testnet GNOT for test lies is used up (the treasury keeps " + Math.round(floor / 1e6) + " GNOT for other visitors); run the open watcher with your own key: npx github:ToukoUrsin/arena-of-realms#ecology"), { code: 429 });
    await locked(treasury.name, () => sendUgnot(treasury, key.addr, amt, 3_000_000));
    return bal + amt;
  } });
Object.assign(handlers, strike.handlers);
// Gno.land mainnet (app/mainnet.mjs): the deployed packages and their claims, read live
Object.assign(handlers, mainnetApi().handlers);
// season 2 (ECO_SEASON=2, with ECOLEAGUE, NOISY_LEAGUE and CHECKED set to the season2 realms): season 1's leagues are
// full (45 entries) and stay as they are; their claims are served read-only under /api/eco/s1/*
const ECO_SEASON = +process.env.ECO_SEASON || 1;
const s1cached = (k, ms, fn) => cached("s1:" + k, ms, fn);
const s1claims = ECO_SEASON === 2 ? claimsApi({ abci, unq, cached: s1cached, get rpc() { return RPC; }, gnoweb: GNOWEB, hasTreasury: () => false },
  { realm: S1.checked, leagues: { clean: S1.clean, noisy: S1.noisy }, readOnly: true, prefix: "/api/eco/s1" }) : null;
if (s1claims) Object.assign(handlers, s1claims.handlers);
Object.assign(handlers, { // season 1's leagues: entries after the 15 programs of 1980, of their 45 (LeagueJSON of each, read from the chain)
    "GET /api/eco/s1/room": () => cached("s1-room", 60_000, async () => {
      const lj = async (p) => { const x = JSON.parse(unq(await abci("vm/qeval", p + ".LeagueJSON()"))); return { entries: x.size - 15, max: x.maxEntries }; };
      const [clean, noisy] = await Promise.all([lj(S1.clean), lj(S1.noisy).catch(() => null)]);
      return { clean, noisy };
    }),
  });
Object.assign(handlers, ecoApi({ persist, asMap, boot: BOOT, claims, abci, unq, bad, cached, bust, chain: CHAIN, get rpc() { return RPC; }, gnoweb: GNOWEB, step, jobs, locked, call, callMany, simulate, getLane: TREASURY ? getLane : null, getTables: TREASURY ? getTables : null, withProgram: (files, fn) => game.withProgram(files, fn), addpkg, isLive, fund, sweep, guest, balance, body,
  cleanName, paramMismatch, normalizeBody, tooBig, slugify, wrap, WrapError, chainError, clientIp, height, reserve: RESERVE,
  season: { auto: SEASON_AUTO, switchAt: SWITCH_AT, file: SEASON_FILE, s1Left, season2Live, save: saveState },
  hasTreasury: () => !!TREASURY, getTreasury: async () => (treasury = treasury || (await ensureKey(TREASURY))) }));
// season 2: season 1's ecology pages, read-only, under /api/eco/s1/* (its leagues, populations, replays, programs);
// the same code as /api/eco/*, on season 1's realms, with no key, no ticks, no slots and no releases
if (s1claims) {
  const s1eco = ecoApi({ asMap, boot: BOOT, claims: s1claims, abci, unq, bad, cached: s1cached, bust, chain: CHAIN, get rpc() { return RPC; }, gnoweb: GNOWEB, step, jobs, locked, call, callMany, simulate,
    getLane: null, getTables: null, withProgram: (files, fn) => game.withProgram(files, fn), addpkg, isLive, fund, sweep, guest, balance, body,
    cleanName, paramMismatch, normalizeBody, tooBig, slugify, wrap, WrapError, chainError, clientIp, height, reserve: RESERVE, readOnly: true,
    env: { ECO_SEASON: "1", ECOLEAGUE: S1.clean, NOISY_LEAGUE: S1.noisy, ECODRY: "", TABLES: "off", ECO_TICK: "off", RESUME: "off" },
    hasTreasury: () => false, getTreasury: async () => { throw new Error("read-only"); } });
  for (const [k, fn] of Object.entries(s1eco)) if (k.startsWith("GET /api/eco/")) { const k1 = k.replace("/api/eco/", "/api/eco/s1/"); if (!handlers[k1]) handlers[k1] = fn; }
}
// ---------- "Play it yourself" (app/game.mjs), the share cards (app/card.mjs), the MCP server (app/mcp.mjs) ----------
// a rule table's program page and game opponent: the table's own code (app/tables.mjs tableBody), wrapped as a realm
async function tableSource(p) {
  const x = slotInfo.get(p);
  if (!x || !x.table) return null;
  const files = (name) => wrap({ name, slug: p.split("/").pop(), author: p.split("/")[2], body: tableBody(x.table, x.name), eco: true }).files;
  let f; try { f = files(x.name); } catch { f = files("Rule table"); }
  return strategyFile(f);
}
const game = gameApi({ abci, bad, body, clientIp, tableSource, live: () => handlers["GET /api/eco/live"]() });
Object.assign(handlers, game.handlers);
// the daily challenge and its human board (app/daily.mjs); the board goes on chain to humans/v1 once that realm is live
const HUMANS = process.env.HUMANS_REALM || `gno.land/r/${S1A}/humans/v1`;
async function rpcJson(p) {
  let last;
  for (const u of rpcOrder()) {
    try { const j = await (await rpcFetch(u.replace(/\/$/, "").replace(/:443$/, "") + p, {}, 8_000)).json(); if (j.result) return j.result; last = readErr("the RPC " + new URL(u).host + " gave no result for " + p); }
    catch (e) { last = e; }
  }
  throw last;
}
const daily = dailyApi({ rpcJson, persist, body, bad, clientIp, game, legends: LEGEND_SLUGS.map((s, k) => ({ id: "1980/" + s, name: LEGEND_NAMES[k] })),
  // the leagues' entries in league order: season 1's clean league, then season 2's when this server runs season 2
  pool: async () => {
    const lists = ECO_SEASON === 2 ? [handlers["GET /api/eco/s1/league"], handlers["GET /api/eco/league"]] : [handlers["GET /api/eco/league"]];
    const out = [];
    for (const f of lists) { const lg = markOurs(await f()); out.push(...[...(lg.standings || [])].sort((a, b) => a.i - b.i)); }
    return out;
  },
  chain: { realm: HUMANS, gnoweb: GNOWEB, live: () => isLive(HUMANS), read: async (expr) => unq(await abci("vm/qeval", HUMANS + "." + expr)),
    sender: async () => (TREASURY ? (treasury = treasury || (await ensureKey(TREASURY))).addr : null),
    send: async (text) => { treasury = treasury || (await ensureKey(TREASURY)); return locked(treasury.name, () => call(treasury, "Record", [text], { pkg: HUMANS, deposit: 2_000_000 })); } } });
Object.assign(handlers, daily.handlers);
const originOf = (req) => (req.headers["x-forwarded-proto"] || (req.socket.encrypted ? "https" : "http")) + "://" + (req.headers.host || "localhost");
startMarkCheck({ source: game.source, persist });
const card = cardApi({ result: (id) => daily.result(id), live: async () => markOurs(await handlers["GET /api/eco/live"]()), describe: async (id) => { const d = await game.describe(id); return { ...d, name: displayName(id, d.name) }; }, legendName: (id) => LEGEND_NAMES[LEGEND_SLUGS.indexOf(id.replace(/^1980\//, ""))] || id,
  where: (id) => handlers["GET /api/eco/where"]({ headers: {}, socket: {} }, null, new URL("http://x/?path=" + encodeURIComponent(id))) });
const mcp = mcpApi({ handlers, jobs, origin: originOf, mark: markOurs });
const INDEX = path.join(PUBLIC, "index.html");
// text responses go gzipped when the browser accepts it (a phone's first view: HTML, CSS and scripts in fewer bytes);
// static files are kept in memory with their gzip
const fileCache = new Map(), zipCache = new Map();
function sendZipped(req, res, code, headers, buf, key) {
  const zip = /\bgzip\b/.test(req.headers["accept-encoding"] || "") && buf.length > 1024 && /text|javascript|json|svg/.test(headers["content-type"] || "");
  if (!zip) { res.writeHead(code, { ...headers, "content-length": buf.length }); return res.end(buf); }
  let z = key && zipCache.get(key);
  if (!z) { z = zlib.gzipSync(buf, { level: 6 }); if (key) zipCache.set(key, z); }
  res.writeHead(code, { ...headers, "content-encoding": "gzip", vary: "accept-encoding", "content-length": z.length });
  res.end(z);
}
function bakeStrike(html) {
  const snap = strike.snapshot() || (NUMBERS.strike ? { height: NUMBERS.strike.height, tally: NUMBERS.strike.tally } : null);
  if (!snap || !snap.tally) return html;
  const t = snap.tally, fmt = (x) => (x == null ? "–" : Number(x).toLocaleString("en"));
  return html.replace('<b id="t-lies">–</b>', '<b id="t-lies">' + fmt(t.lies) + "</b>").replace('<b id="t-struck">–</b>', '<b id="t-struck">' + fmt(t.struck) + "</b>")
    .replace('<b id="t-median">–</b>', '<b id="t-median">' + fmt(t.medianBlocksToStrike) + "</b>").replace('<b id="t-addrs">–</b>', '<b id="t-addrs">' + fmt(t.strikers) + "</b>")
    .replace('<p class="cap sc-who" id="sc-who"></p>', '<p class="cap sc-who" id="sc-who">Tally at block ' + fmt(snap.height) + ", read from the chain; reading newer blocks…</p>");
}
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/mcp") return await mcp(req, res);
    if (url.pathname === "/og.png" && req.method === "GET") return await card.serve(req, res, url);
    const h = handlers[req.method + " " + url.pathname];
    if (h) { const out = await h(req, res, url); return send(res, 200, url.pathname.startsWith("/api/eco/") ? markOurs(out) : out); }
    if (url.pathname.startsWith("/api/")) return send(res, 404, { error: "not found" });
    let f = path.normalize(path.join(PUBLIC, url.pathname === "/" ? "index.html" : url.pathname));
    if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(PUBLIC, "index.html");
    // the page with its Open Graph tags (a program's card at ?p=<id>), so a posted link shows the card
    if (f === INDEX) {
      // ?bt=<token>: this browser's later releases are builder test entries (app/ours.mjs); the token never reaches the tags
      if (url.searchParams.has("bt")) { const c = testCookie(url.searchParams.get("bt")); if (c) res.setHeader("set-cookie", c); url.searchParams.delete("bt"); }
      const m = await card.meta(url, originOf(req)).catch(() => null);
      let html = fs.readFileSync(INDEX, "utf8");
      if (m) { html = html.replace(/(<meta name="description"[^>]*>)/, (x) => x + "\n" + m.tags); if (url.searchParams.get("p") || url.searchParams.get("r")) html = html.replace(/<title>[^<]*<\/title>/, () => "<title>" + m.title.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]) + "</title>"); }
      // the strike console's tally, baked in from the server's last chain read (else numbers.json), labelled with its block,
      // so a phone's first view has the numbers before the page's own read lands (app/public/strike.js replaces them)
      if (f === INDEX && !url.searchParams.get("p")) html = bakeStrike(html);
      return sendZipped(req, res, 200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }, Buffer.from(html));
    }
    const st = fs.statSync(f), key = f + ":" + st.mtimeMs;
    if (!fileCache.has(key)) fileCache.set(key, fs.readFileSync(f));
    return sendZipped(req, res, 200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": f.endsWith(".html") ? "no-cache" : "public, max-age=300" }, fileCache.get(key), key);
  } catch (e) {
    const code = typeof e.code === "number" ? e.code : 0;
    if (!code) console.error(new Date().toISOString(), req.method, url.pathname, String(e.message || e).slice(0, 600));
    // a failed read is never called a refused transaction
    send(res, code || (e.read || req.method === "GET" ? 503 : 502), { error: code ? e.message : e.read || req.method === "GET" ? "could not read from the chain: " + String(e.message || e).replace(/^rpc: /, "") : chainError(e) });
  }
}).listen(PORT, () => console.log("arena on", PORT, "pkg", PKG, "rpc", RPC));
