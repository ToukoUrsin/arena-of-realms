// daily.mjs: the daily challenge and the board of people who played it.
//
// Every UTC day has one opponent, the same for everyone, drawn from the chain: the seed is
// sha256("arena-daily|" + day + "|" + hash), where hash is the hex hash of the first block of gno.land's
// Onyx testnet made at or after 00:00 UTC that day. The pool is the fifteen programs of 1980 (in their
// order in the 1980 tournament's list here, LEGEND_SLUGS) and then the league entries that joined before that block,
// in league order, leaving out the entries our test agents released (labelled "Builder test" everywhere)
// and benched ones. The opponent is pool[first 16 hex digits of the seed mod pool size]; a program the game
// cannot run natively (one that uses a map or cap()) is passed over for the next in the pool. The match
// length is 12 + (hex digits 33-34 mod 9) rounds, and the game id (which seeds a random program's draws, so
// every player meets the same draws) is hex digits 17-32. Everything here can be recomputed from the chain.
//
// The server scores every game itself: a finished game's moves come back to it, it plays the program's
// moves again from its own build, and counts the points. A player may then put a name (and, if they want,
// a gno.land address; no wallet is needed) on that day's board; each name once per day, the first game it
// is given. The board is kept in this server's state and, once the realm r/<admin>/humans/v1 is live on
// chain, sent there in batches (at most one transaction a minute, from this server's key, which the realm
// shows as the sender). Until then the page says the board is not yet on chain.
import crypto from "node:crypto";
import fs from "node:fs";

const PAY = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] };
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ADDR_RE = /^g1[02-9ac-hj-np-z]{38}$/;
const today = () => new Date().toISOString().slice(0, 10);
const dayBefore = (d) => new Date(Date.parse(d + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10);
export const freeLen = (game) => 12 + (parseInt(game.slice(0, 2), 16) % 9);
export function score(mine, theirs) {
  let a = 0, b = 0;
  for (let t = 0; t < theirs.length; t++) { const p = PAY[mine[t] + theirs[t]]; a += p[0]; b += p[1]; }
  return [a, b];
}
// a name as the board shows it: letters, digits, spaces and . _ - ' only, 1 to 24 characters
export function cleanName(s) {
  const n = String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (!n) return null;
  if (n.length > 24 || !/^[\p{L}\p{N} ._'-]+$/u.test(n)) return null;
  return n;
}
export function drawFrom(seed, pool) {
  return Number(BigInt("0x" + seed.slice(0, 16)) % BigInt(pool.length));
}

// h: { rpcJson(path), pool(): [{id, name, joined, benched, test}] in league order, legends: [{id, name}],
//      game: { replay(opp, game, mine), playable(id) }, persist, body, bad, clientIp,
//      chain: { realm, gnoweb, live(), read(expr), sender(), send(text) } }
export function dailyApi(h) {
  const days = new Map();      // day -> the day's challenge
  const results = new Map();   // id -> a scored game
  let chainState = { batchesRead: 0, last: null, error: null, restored: 0 };
  h.persist?.("humans", () => ({ days: [...days.values()].slice(-40), results: [...results.values()], chain: chainState }), (o) => {
    for (const d of o.days || []) days.set(d.date, d);
    for (const r of o.results || []) results.set(r.id, r);
    if (o.chain) chainState = { ...chainState, ...o.chain, error: null };
  });
  // a deploy starts from a fresh disk: tools/humans-snap.mjs bakes the live board into the image first
  // (ref/eco-state/humans.json, not in git), and its rows come back here; a game baked without its key can no longer be named
  try {
    const o = JSON.parse(fs.readFileSync(new URL("../ref/eco-state/humans.json", import.meta.url), "utf8"));
    for (const d of o.days || []) if (!days.has(d.date)) days.set(d.date, d);
    for (const r of o.results || []) {
      if (results.has(r.id) || (r.name && [...results.values()].some((x) => x.day === r.day && x.name && x.name.toLowerCase() === r.name.toLowerCase()))) continue;
      results.set(r.id, { ...r, key: "" });
    }
  } catch {}

  // ---- the day's first block: binary search on block times (blocks only move forward in time)
  const blockAt = async (height) => {
    const r = await h.rpcJson("/block?height=" + height);
    return { height, time: Date.parse(r.block_meta.header.time), hash: Buffer.from(r.block_meta.block_id.hash, "base64").toString("hex") };
  };
  async function firstBlockAfter(t) {
    const st = await h.rpcJson("/status");
    let hi = +st.sync_info.latest_block_height;
    if (Date.parse(st.sync_info.latest_block_time) < t) throw Object.assign(new Error("the day's first block is not made yet; try again in a minute"), { code: 503 });
    let step = 2000, lo = Math.max(1, hi - step);
    while ((await blockAt(lo)).time >= t) { hi = lo; if (lo === 1) return blockAt(1); step *= 2; lo = Math.max(1, hi - step); }
    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if ((await blockAt(mid)).time >= t) hi = mid; else lo = mid; }
    return blockAt(hi);
  }
  const making = new Map();
  async function challenge(day) {
    if (days.has(day)) return days.get(day);
    if (making.has(day)) return making.get(day);
    const p = (async () => {
      const b = await firstBlockAfter(Date.parse(day + "T00:00:00Z"));
      const seed = crypto.createHash("sha256").update("arena-daily|" + day + "|" + b.hash).digest("hex");
      const entries = (await h.pool()).filter((e) => !e.test && !e.legend && !(e.benched > 0) && e.joined > 0 && e.joined < b.height);
      const pool = [...h.legends.map((l) => ({ id: l.id, name: l.name, legend: true })), ...entries.map((e) => ({ id: e.id, name: e.name, legend: false }))];
      const index = drawFrom(seed, pool), skipped = [];
      let k = index;
      for (let n = 0; n < pool.length; n++, k = (k + 1) % pool.length) { if (await h.game.playable(pool[k].id)) break; skipped.push(pool[k].id); }
      const d = { date: day, block: b, seed, pool: pool.map((x) => x.id), index, picked: k, skipped, opp: pool[k].id, name: pool[k].name, legend: pool[k].legend,
        game: seed.slice(16, 32), len: 12 + (parseInt(seed.slice(32, 34), 16) % 9) };
      days.set(day, d);
      for (const x of [...days.keys()].sort().slice(0, -40)) days.delete(x);
      return d;
    })();
    making.set(day, p);
    try { return await p; } finally { making.delete(day); }
  }

  // ---- the board
  const pub = (r) => r && ({ id: r.id, at: r.at, day: r.day || null, opp: r.opp, oppName: r.oppName, you: r.you, them: r.them, rounds: r.rounds, outcome: r.outcome, ppm: +(r.you / r.rounds).toFixed(3), name: r.name || "", addr: r.addr || "", chain: r.chain || null });
  function board(day) {
    const rows = [...results.values()].filter((r) => r.day === day && r.name).sort((a, b) => b.you / b.rounds - a.you / a.rounds || a.at - b.at).slice(0, 100).map(pub);
    const per = new Map();
    for (const r of results.values()) {
      if (!r.day || !r.name) continue;
      const k = r.name.toLowerCase(), x = per.get(k) || { name: r.name, addr: "", days: 0, beat: 0, tied: 0, lost: 0, points: 0, rounds: 0, last: 0 };
      x.days++; x[r.outcome]++; x.points += r.you; x.rounds += r.rounds;
      if (r.at > x.last) { x.last = r.at; x.name = r.name; x.addr = r.addr || x.addr; }
      per.set(k, x);
    }
    const all = [...per.values()].map((x) => ({ name: x.name, addr: x.addr, days: x.days, beat: x.beat, tied: x.tied, lost: x.lost, ppm: +(x.points / x.rounds).toFixed(3) }))
      .sort((a, b) => b.beat - a.beat || b.ppm - a.ppm || b.days - a.days).slice(0, 50);
    return { day, today: rows, all, players: per.size };
  }
  const line = (r) => [r.day, r.opp, r.name, r.addr || "", r.you, r.them, r.rounds, r.outcome].join("|");

  // ---- to the chain: at most one transaction a minute, only lines not sent yet
  let liveAt = 0, isLive = false, sending = false;
  async function realmLive() {
    if (isLive || Date.now() - liveAt < 5 * 60_000) return isLive;
    liveAt = Date.now();
    isLive = await h.chain.live().catch(() => false);
    if (isLive) restore().catch((e) => { chainState.error = "reading the realm: " + String(e.message || e).slice(0, 160); });
    return isLive;
  }
  async function flush() {
    if (sending || !(await h.chain.sender())) return;
    const pending = [...results.values()].filter((r) => r.day && r.name && !r.chain).sort((a, b) => a.at - b.at).slice(0, 25);
    if (!pending.length || !(await realmLive())) return;
    sending = true;
    try {
      const tx = await h.chain.send(pending.map(line).join("\n"));
      for (const r of pending) r.chain = { height: tx.height || null, hash: tx.hash || null };
      chainState.last = { at: Date.now(), height: tx.height || null, hash: tx.hash || null, lines: pending.length }; chainState.error = null;
    } catch (e) { chainState.error = String(e.message || e).slice(0, 200); }
    finally { sending = false; }
  }
  // after a lost disk: the rows this server's key sent to the realm come back (names, scores, days)
  async function restore() {
    const me = await h.chain.sender();
    if (!me) return;
    for (let guard = 0; guard < 200; guard++) {
      const bs = JSON.parse(await h.chain.read("SinceJSON(" + chainState.batchesRead + ")"));
      if (!bs.length) break;
      for (const b of bs) {
        if (b.sender === me) for (const l of b.lines) {
          const [day, opp, name, addr, you, them, rounds, outcome] = l.split("|");
          if (!DAY_RE.test(day) || !name || [...results.values()].some((r) => r.day === day && r.name && r.name.toLowerCase() === name.toLowerCase())) continue;
          const id = crypto.createHash("sha256").update("chain|" + l).digest("hex").slice(0, 12);
          results.set(id, { id, key: "", at: Date.parse(day + "T12:00:00Z"), day, opp, oppName: (days.get(day) || {}).name || opp, you: +you, them: +them, rounds: +rounds, outcome, name, addr, chain: { height: b.height, hash: null } });
          chainState.restored++;
        }
        chainState.batchesRead = b.i + 1;
      }
    }
  }
  // the day's challenge is drawn soon after midnight UTC (and after a boot), so the first visitor does not wait for it
  if (process.env.DAILY_WARM !== "off") { const warm = () => challenge(today()).catch(() => {}); setTimeout(warm, 30_000).unref?.(); setInterval(warm, 5 * 60_000).unref(); }
  if (h.chain && process.env.HUMANS_FLUSH !== "off") setInterval(() => { flush().catch(() => {}); }, +process.env.HUMANS_FLUSH_MS || 60_000).unref();
  async function chainInfo() {
    const live = await realmLive();
    const sender = await h.chain.sender().catch(() => null);
    const pending = [...results.values()].filter((r) => r.day && r.name && !r.chain).length;
    return { realm: h.chain.realm, page: h.chain.gnoweb + "/r/" + h.chain.realm.replace(/^gno\.land\/r\//, ""), live, sender, pending, last: chainState.last, error: live ? chainState.error : null };
  }

  // a visitor posts at most 60 finished games and names 6 board rows an hour
  const calls = new Map();
  function limit(req, kind, max) {
    const k = kind + h.clientIp(req), now = Date.now(), c = calls.get(k);
    if (!c || now - c.t > 3_600_000) { calls.set(k, { t: now, n: 1 }); return; }
    if (++c.n > max) throw Object.assign(new Error("that is a lot from your network this hour; try again later"), { code: 429 });
  }
  setInterval(() => { const now = Date.now(); for (const [k, c] of calls) if (now - c.t > 3_600_000) calls.delete(k); }, 600_000).unref();
  function trim() {
    if (results.size <= 20_000) return;
    for (const r of [...results.values()].filter((r) => !r.name).sort((a, b) => a.at - b.at).slice(0, results.size - 20_000)) results.delete(r.id);
  }
  const how = (d) => "The opponent is drawn from block " + d.block.height.toLocaleString("en-US") + ", the first block of gno.land's Onyx testnet at or after 00:00 UTC on " + d.date +
    ": seed = sha256(\"arena-daily|" + d.date + "|\" + its hash), and the opponent is number (first 16 hex digits of the seed) mod " + d.pool.length + " in a pool of the fifteen programs of 1980 and the " +
    (d.pool.length - 15) + " league entries that joined before that block (entries our test agents released are left out)" + (d.skipped.length ? "; " + d.skipped.length + " program" + (d.skipped.length > 1 ? "s" : "") + " this game cannot run natively " + (d.skipped.length > 1 ? "were" : "was") + " passed over" : "") +
    ". The match length is 12 + (hex digits 33 and 34 mod 9) rounds.";

  const handlers = {
    // today's challenge (or ?date=YYYY-MM-DD, a day already drawn), with its board
    "GET /api/eco/daily": async (req, res, url) => {
      const q = url?.searchParams.get("date") || "", day = DAY_RE.test(q) && q <= today() ? q : today();
      if (day !== today() && !days.has(day)) throw Object.assign(new Error("no challenge was drawn on " + day + " here"), { code: 404 });
      const d = await challenge(day);
      const next = Date.parse(today() + "T00:00:00Z") + 86_400_000;
      return { date: d.date, today: day === today(), opp: d.opp, name: d.name, legend: d.legend, len: d.len, game: d.game, block: d.block, seed: d.seed, pool: { size: d.pool.length, index: d.index, picked: d.picked, skipped: d.skipped }, how: how(d),
        nextIn: next - Date.now(), board: board(day), chain: await chainInfo() };
    },
    "GET /api/eco/board": async (req, res, url) => {
      const q = url?.searchParams.get("date") || "", day = DAY_RE.test(q) ? q : today();
      return { ...board(day), chain: await chainInfo() };
    },
    // body: { opp, game, mine }: a finished game. The server plays the program's moves again and scores it.
    "POST /api/eco/game/result": async (req) => {
      limit(req, "r", 60);
      const b = await h.body(req);
      const opp = String(b.opp || ""), game = String(b.game || ""), mine = String(b.mine || "");
      if (!/^[0-9a-f]{8,32}$/.test(game)) throw h.bad("game is 8 to 32 hex digits");
      if (!/^[CD]{12,20}$/.test(mine)) throw h.bad("a finished game is 12 to 20 moves, each C or D");
      let day = null, len = freeLen(game);
      for (const dd of [today(), dayBefore(today())]) { const d = days.get(dd); if (d && d.opp === opp && d.game === game) { day = dd; len = d.len; break; } }
      if (mine.length !== len) throw h.bad("this game lasts " + len + " rounds, not " + mine.length);
      const p = await h.game.replay(opp, game, mine);
      const theirs = String(p.moves).slice(0, mine.length);
      const [you, them] = score(mine, theirs);
      const id = crypto.randomBytes(6).toString("hex"), key = crypto.randomBytes(12).toString("hex");
      const r = { id, key, at: Date.now(), day, opp, oppName: day ? days.get(day).name : p.name, you, them, rounds: mine.length, outcome: you > them ? "beat" : you === them ? "tied" : "lost", mine, theirs, name: "", addr: "", chain: null };
      results.set(id, r); trim();
      return { ...pub(r), key, theirs };
    },
    // body: { id, key, name, addr? }: put a daily game on its day's board (each name once a day)
    "POST /api/eco/game/board": async (req) => {
      const b = await h.body(req);
      const r = results.get(String(b.id || ""));
      if (!r || !r.key || String(b.key || "") !== r.key) throw Object.assign(new Error("no such game"), { code: 404 });
      if (!r.day) throw h.bad("only the daily challenge has a board");
      if (r.name) return { ...pub(r), board: board(r.day) };
      if (r.day !== today() && r.day !== dayBefore(today())) throw h.bad("that day's board is closed");
      const name = cleanName(b.name);
      if (!name) throw h.bad("a name is 1 to 24 letters, digits, spaces or . _ - '");
      const addr = String(b.addr || "").trim();
      if (addr && !ADDR_RE.test(addr)) throw h.bad("a gno.land address starts with g1 and has 40 characters");
      if ([...results.values()].some((x) => x.day === r.day && x.name && x.name.toLowerCase() === name.toLowerCase())) throw Object.assign(new Error("someone already played today's challenge as " + name + "; pick another name"), { code: 409 });
      limit(req, "n", 6);
      r.name = name; r.addr = addr;
      return { ...pub(r), board: board(r.day) };
    },
    // the board and recent games without their keys, for tools/humans-snap.mjs
    "GET /api/eco/board/export": async () => ({ at: Date.now(), days: [...days.values()].slice(-14), results: [...results.values()].filter((r) => r.name || Date.now() - r.at < 14 * 86_400_000).map(pub) }),
    "GET /api/eco/game/result": async (req, res, url) => {
      const r = results.get(url?.searchParams.get("id") || "");
      if (!r) throw Object.assign(new Error("no such game"), { code: 404 });
      return pub(r);
    },
  };
  return { handlers, result: (id) => pub(results.get(id)), challenge, board, flush, restore };
}
