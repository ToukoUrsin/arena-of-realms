// strike.mjs: "Strike a lie", the first screen. p/claimcheck lets a realm accept a long computation as a bonded
// claim the chain checks one interval at a time; here a visitor (no wallet: this server's guest key for their
// browser, funded from the treasury) can try to cheat it and catch the cheat:
//   POST /api/strike/lie    the guest key posts a deliberately wrong claim to checked/hashchain (a wrong step in an
//                           interval the visitor picks), with the minimum bond; the seed and the memo say it is a test lie
//   POST /api/strike/catch  the guest key calls Check on the claim's first wrong interval (found here, as the open
//                           watcher tools/strike-watch.mjs does); the chain re-runs only that interval, strikes the
//                           claim and pays the bond to the guest address
//   GET  /api/strike        every claim with its verdict (recomputed here), the tally (all from the chain and the tx
//                           indexer), the bounty and this browser's guest address
// The bounty: at random times our bounty key (the treasury mnemonic's fourth address, labelled ours on chain by its
// memo) posts a wrong claim with a 1 GNOT bond. Whoever strikes it first takes the bond. Our own backstop (the same
// key) strikes any wrong open claim only after BACKSTOP blocks of its 300-block window, so others can win first.
import * as S from "../tools/strike-core.mjs";

const MEMO = {
  testLie: "strike-a-lie: builder test through the page (Arena of Realms, ours)",
  testCatch: "strike-a-lie: builder test Catch through the page (Arena of Realms, ours)",
  guestLie: "strike-a-lie: test lie posted from the page (a test key for one browser, guest key held by hk-gnome-tavern-eco)",
  guestCatch: "strike-a-lie: Catch pressed on the page (a test key for one browser, guest key held by hk-gnome-tavern-eco)",
  bountyLie: "strike-a-lie bounty: lie posted by our bounty bot (Arena of Realms, ours)",
  backstop: "strike-a-lie: our backstop watcher (Arena of Realms, ours)",
};
const env = (k, d) => (process.env[k] != null && process.env[k] !== "" ? process.env[k] : d);

export function strikeApi(h) {
  const REALM = S.HASHCHAIN, FIRST_BLOCK = 1790999;
  const R = S.reader({ rpcs: h.rpcs });
  const BACKSTOP = +env("STRIKE_BACKSTOP_AFTER", S.BACKSTOP);                     // blocks into the window before our watcher strikes
  const BOUNTY = env("STRIKE_BOUNTY", "on") === "on" && h.hasTreasury();
  const BOUNTY_BOND = +env("STRIKE_BOUNTY_BOND", 1_000_000);
  let BOUNTY_MEAN_MIN = +env("STRIKE_BOUNTY_MEAN_MIN", 150);
  let BOUNTY_PER_DAY = +env("STRIKE_BOUNTY_PER_DAY", 9); const BOUNTY_FLOOR = +env("STRIKE_BOUNTY_FLOOR", 2_000_000);
  // pace: spend the bounty key's GNOT evenly until the deadline, one lie at a time (about LIE_COST each besides a bond
  // that comes back when our backstop strikes it); a judge finds an open lie as often as that allows
  const DEADLINE = Date.parse(env("STRIKE_BOUNTY_UNTIL", "2026-12-18T01:00:00Z")), LIE_COST = +env("STRIKE_LIE_COST", 950_000);
  function pace(bal) {
    const days = Math.max(0.25, (DEADLINE - Date.now()) / 86_400_000), lies = Math.max(0, (bal - BOUNTY_BOND - BOUNTY_FLOOR) / LIE_COST);
    BOUNTY_PER_DAY = Math.max(1, Math.min(72, Math.floor(lies / days)));
    BOUNTY_MEAN_MIN = Math.max(20, Math.round(1440 / BOUNTY_PER_DAY));
  }
  const LIES_PER_IP = +env("STRIKE_LIES_PER_IP", 2), LIES_PER_DAY = +env("STRIKE_LIES_PER_DAY", 8);
  const CATCHES_PER_IP = +env("STRIKE_CATCHES_PER_IP", 6), CATCHES_PER_DAY = +env("STRIKE_CATCHES_PER_DAY", 60);
  const TREASURY_FLOOR = +env("STRIKE_TREASURY_FLOOR", 31_000_000);      // judges' guest paths keep at least 30 GNOT
  const LIE_FUND = 1_400_000, CATCH_FUND = 250_000;                          // what a guest needs: bond + fee + deposit; a Check's fee
  const OURS = new Set([...S.OUR_KEYS, ...String(env("OUR_ADDRESSES", "")).split(",").filter(Boolean)]);
  const note = (...a) => console.log(new Date().toISOString(), "strike:", ...a);

  const st = { claims: [], height: 0, at: 0, txs: [], txTo: FIRST_BLOCK - 1, error: null };
  const verdicts = new Map(); // id -> { interval } (-1: right)
  const inflight = new Set();  // claim ids with a Check on its way (a page Catch or our backstop)
  const struckHere = new Map(); // claim id -> the block this server's Check struck it at (before every node shows it)
  const posts = new Map();    // id -> the post (seed, leaves, ...): our own posts right away, the others from the indexer
  const bounty = { nextAt: Date.now() + (5 + Math.random() * 20) * 60_000, day: "", n: 0, addr: null, posted: [], last: null };
  const day = { d: "", lies: 0, catches: 0, ip: new Map() };
  if (h.persist) {
    h.persist("strike-quota", () => ({ ...day, ip: h.asMap(day.ip) }), (o) => Object.assign(day, o, { ip: new Map(o.ip) }));
    h.persist("strike-bounty", () => ({ nextAt: bounty.nextAt, day: bounty.day, n: bounty.n }), (o) => Object.assign(bounty, o));
  }
  for (const k of ["bounty", "treasury"]) h.ourKey?.(k).then((a) => a && OURS.add(a)).catch(() => {});

  // ---- reading: the claims (the realm), their transactions (the tx indexer)
  async function refresh() {
    const [n, height] = await Promise.all([R.count(), R.height()]);
    const want = [];
    for (let i = 0; i < n; i++) if (!st.claims[i] || st.claims[i].status === "open") want.push(i);
    const got = await Promise.all(want.map((i) => R.claim(i)));
    for (const c of got) st.claims[c.id] = c;
    // a claim open at the last read may have passed its window since: its status follows from the height
    for (const c of all()) if (c.status === "open" && height >= c.until) c.status = "final";
    st.height = height;
    try {
      const xs = await R.txs(st.txTo + 1);
      const seen = new Set(st.txs.map((t) => t.hash));
      for (const t of xs) if (!seen.has(t.hash)) st.txs.push(t);
      if (xs.length) st.txTo = Math.max(st.txTo, xs.at(-1).block_height - 1); // the last block again next time (it may grow)
    } catch (e) { st.error = "tx indexer: " + String(e.message || e).slice(0, 160); }
    st.at = Date.now();
    for (const c of all()) await judge(c);
    return st;
  }
  // a claim's verdict: recomputed once from its Post arguments (500,000 hashes, yielding to requests as it goes); this
  // server's own lies are known when posted
  const judging = new Map();
  async function judge(c) {
    if (verdicts.has(c.id)) return verdicts.get(c.id);
    if (c.status === "struck") { const v = { interval: c.interval, struck: true }; verdicts.set(c.id, v); return v; }
    const p = posts.get(c.id) || S.postOf(c, st.txs);
    if (!p) return null;
    posts.set(c.id, p);
    if (!judging.has(c.id)) judging.set(c.id, S.verdictAsync(p).then((v) => { verdicts.set(c.id, { interval: v.interval, honest: v.honest }); return verdicts.get(c.id); }).finally(() => judging.delete(c.id)));
    return judging.get(c.id);
  }
  const all = () => st.claims.filter(Boolean);
  const fresh = () => (Date.now() - st.at > 10_000 ? refresh() : st);

  const txOf = (pred) => st.txs.find((t) => (t.messages || []).some((m) => pred(m.value || {}, t)));
  const postTx = (c) => txOf((v, t) => v.func === "Post" && t.block_height === c.posted && v.args && v.args[3] === c.final);
  const strikeTx = (c) => txOf((v, t) => v.func === "Check" && t.block_height === c.struckAt && v.caller === c.challenger && v.args && +v.args[0] === c.id);
  // a striker's kind from its address and, when the indexer has it, the strike's memo (strike-core kindOf)
  const kindOf = (addr, memo) => (OURS.has(addr) ? "ours" : S.kindOf(addr, memo));
  const txLink = (hash) => hash ? S.GNOSCAN + "/transactions/details?txhash=" + encodeURIComponent(hash) + "&chainId=onyx-1" : null;
  function view(c) {
    const v = verdicts.get(c.id), p = postTx(c), s = c.status === "struck" ? strikeTx(c) : null;
    const memo = p ? p.memo || "" : undefined, poster = kindOf(c.poster, memo);
    return { id: c.id, status: c.status, poster: c.poster, posterKind: poster, bounty: /bounty/.test(memo), memo: memo || undefined, bond: c.bond, posted: c.posted, until: c.until,
      steps: c.steps, every: c.every, points: c.points, wrongFrom: v ? v.interval : null, right: v ? v.interval < 0 : null,
      post: p ? { hash: p.hash, link: txLink(p.hash), gasUsed: +p.gas_used } : null,
      struckAt: c.struckAt || undefined, blocksToStrike: c.struckAt ? c.struckAt - c.posted : undefined, interval: c.status === "struck" ? c.interval : undefined,
      challenger: c.challenger || undefined, challengerKind: c.challenger ? kindOf(c.challenger, s ? s.memo || "" : undefined) : undefined,
      strike: s ? { hash: s.hash, link: txLink(s.hash), gasUsed: +s.gas_used } : null };
  }
  function tally() {
    const lies = all().filter((c) => { const v = verdicts.get(c.id); return c.status === "struck" || (v && v.interval >= 0); });
    const struck = all().filter((c) => c.status === "struck");
    const d = struck.map((c) => c.struckAt - c.posted).sort((a, b) => a - b);
    const by = new Map();
    for (const c of struck) { const k = kindOf(c.challenger, (strikeTx(c) ? strikeTx(c).memo || "" : undefined)); const e = by.get(c.challenger) || { address: c.challenger, kind: k, strikes: 0 }; e.strikes++; const rank = { ours: 3, guest: 2, other: 1, unread: 0 }; if (rank[k] > rank[e.kind]) e.kind = k; by.set(c.challenger, e); }
    const addrs = [...by.values()];
    const gasOf = (f) => st.txs.filter((t) => t.messages?.length === 1 && t.messages[0].value?.func === f).map((t) => +t.gas_used);
    const checks1000 = struck.filter((c) => c.every === 1000).map((c) => strikeTx(c)).filter(Boolean).map((t) => +t.gas_used).sort((a, b) => a - b);
    return { claims: all().length, lies: lies.length, struck: struck.length, open: all().filter((c) => c.status === "open").length, openLies: lies.filter((c) => c.status === "open").length,
      medianBlocksToStrike: d.length ? (d.length % 2 ? d[(d.length - 1) / 2] : (d[d.length / 2 - 1] + d[d.length / 2]) / 2) : null, blocksToStrike: d.length ? { min: d[0], max: d.at(-1) } : null,
      strikers: addrs.length, strikersOurs: addrs.filter((a) => a.kind === "ours").length, strikersGuest: addrs.filter((a) => a.kind === "guest").length, strikersOther: addrs.filter((a) => a.kind === "other").length, strikersUnread: addrs.filter((a) => a.kind === "unread").length,
      strikesOurs: struck.filter((c) => kindOf(c.challenger, (strikeTx(c) ? strikeTx(c).memo || "" : undefined)) === "ours").length, strikesGuest: struck.filter((c) => kindOf(c.challenger, (strikeTx(c) ? strikeTx(c).memo || "" : undefined)) === "guest").length,
      strikesOther: struck.filter((c) => kindOf(c.challenger, (strikeTx(c) ? strikeTx(c).memo || "" : undefined)) === "other").length,
      bountyLies: all().filter((c) => /bounty/.test(postTx(c)?.memo || "")).length,
      liesBy: (() => { const o = { ours: 0, guest: 0, other: 0 }; for (const c of lies) { const k = kindOf(c.poster, postTx(c) ? postTx(c).memo || "" : undefined); o[k] = (o[k] || 0) + 1; } return o; })(),
      strikeGas: checks1000.length ? { n: checks1000.length, min: checks1000[0], median: checks1000[Math.floor((checks1000.length - 1) / 2)], max: checks1000.at(-1) } : null,
      postGas: (() => { const g = gasOf("Post").sort((a, b) => a - b); return g.length ? { n: g.length, median: g[Math.floor((g.length - 1) / 2)] } : null; })(),
      by: addrs };
  }

  // ---- limits: a day (UTC) of lies and catches, per network address and in all
  function allow(req, what) {
    const ip = h.clientIp(req), d = new Date().toISOString().slice(0, 10);
    if (day.d !== d) Object.assign(day, { d, lies: 0, catches: 0, ip: new Map() });
    const mine = day.ip.get(ip) || { lies: 0, catches: 0 };
    const [perIp, perDay] = what === "lies" ? [LIES_PER_IP, LIES_PER_DAY] : [CATCHES_PER_IP, CATCHES_PER_DAY];
    if (day[what] >= perDay) throw Object.assign(new Error("today's " + perDay + " " + (what === "lies" ? "test lies" : "catches") + " from this page are used up (testnet GNOT is limited); run the open watcher with your own key: npx github:ToukoUrsin/arena-of-realms#ecology"), { code: 429 });
    if (mine[what] >= perIp) throw Object.assign(new Error("you have used your " + perIp + " " + (what === "lies" ? "test lies" : "catches") + " for today (UTC, per network address); the open watcher runs with your own key: npx github:ToukoUrsin/arena-of-realms#ecology"), { code: 429 });
    return () => { day[what]++; mine[what]++; day.ip.set(ip, mine); };
  }
  function left(req) {
    const ip = h.clientIp(req), today = day.d === new Date().toISOString().slice(0, 10), mine = (today && day.ip.get(ip)) || { lies: 0, catches: 0 };
    return { lies: Math.max(0, Math.min(LIES_PER_IP - mine.lies, LIES_PER_DAY - (today ? day.lies : 0))), catches: Math.max(0, Math.min(CATCHES_PER_IP - mine.catches, CATCHES_PER_DAY - (today ? day.catches : 0))) };
  }

  // ---- posting a lie (a guest's or the bounty's) and striking one
  async function postLie(key, { kind, interval, bond, memo, seed }) {
    const L = S.lie(seed, { kind, interval });
    const r = await h.locked(key.name, () => h.call(key, "Post", L.args, { pkg: REALM, send: bond, deposit: 1_000_000, max: 750_000_000, memo }));
    // the id: Post returns it as an int, which the server's tx reader does not parse; the claim in that block with this final
    let id = parseInt(String(r.result).replace(/[^0-9]/g, ""), 10);
    if (!Number.isInteger(id)) {
      const n = await R.count();
      for (let i = n - 1; i >= Math.max(0, n - 10) && !Number.isInteger(id); i--) { const c = await R.claim(i); if (c.posted === r.height && c.final === S.hex(L.final)) id = i; }
    }
    if (Number.isInteger(id)) {
      posts.set(id, { seed, steps: L.steps, every: L.every, final: S.hex(L.final), leaves: L.leaves, hash: r.hash, gasUsed: r.gasUsed, caller: key.addr });
      // the lie's checkpoints up to its wrong interval are the true ones: Check needs only the true state at that checkpoint
      verdicts.set(id, { interval: L.interval, honest: { states: L.states } });
      st.claims[id] = st.claims[id] || { id, status: "open", poster: key.addr, bond, posted: r.height, until: r.height + S.WINDOW, steps: L.steps, every: L.every, points: L.points, final: S.hex(L.final), struckAt: 0, challenger: "", interval: -1 };
      st.txs.push({ hash: r.hash, block_height: r.height, gas_used: r.gasUsed, memo, messages: [{ value: { func: "Post", caller: key.addr, args: [seed, String(L.steps), String(L.every), S.hex(L.final), "(leaves)"] } }] });
    }
    return { id, height: r.height, gasUsed: r.gasUsed, hash: r.hash, link: txLink(r.hash), interval: L.interval, wrongStep: L.wrongStep, steps: L.steps, every: L.every, points: L.points, bond, seed };
  }
  async function strike(key, c, memo) {
    const v = await judge(c);
    if (!v) throw Object.assign(new Error("claim " + c.id + "'s checkpoints are not in the tx indexer yet; try again in a few seconds"), { code: 503 });
    if (v.interval < 0) throw Object.assign(new Error("claim " + c.id + " is right: all " + c.points + " checkpoints match the hash chain recomputed here, so a Check would only agree"), { code: 400 });
    if (!v.honest) v.honest = await S.honestAsync(posts.get(c.id).seed, c.steps, c.every);
    const args = S.checkArgs(c.id, v.interval, v.honest, posts.get(c.id).leaves);
    const r = await h.locked(key.name, () => h.call(key, "Check", args, { pkg: REALM, max: 150_000_000, memo }));
    // the tally reads who struck from the transaction's memo: keep this one until the tx indexer has it
    if (r.result === "struck") struckHere.set(c.id, r.height);
    if (r.hash && !st.txs.some((t) => t.hash === r.hash)) st.txs.push({ hash: r.hash, block_height: r.height, gas_used: r.gasUsed, memo, messages: [{ value: { func: "Check", caller: key.addr, args: [String(c.id), String(v.interval)] } }] });
    refresh().catch(() => {});
    return { result: r.result, height: r.height, gasUsed: r.gasUsed, hash: r.hash, link: txLink(r.hash), interval: v.interval, hashes: [S.at(v.interval, c.steps, c.every), S.at(v.interval + 1, c.steps, c.every)] };
  }

  // ---- the bounty and the backstop (every 20 s)
  let busy = null;
  async function tick() {
    if (busy) return busy;
    busy = (async () => {
      try {
        await refresh();
        st.error = null;
        if (!BOUNTY) return;
        const key = await h.getBounty();
        bounty.addr = key.addr; OURS.add(key.addr);
        // backstop: a wrong open claim, anyone's, BACKSTOP blocks into its window
        for (const c of all()) {
          if (c.status !== "open" || st.height - c.posted < BACKSTOP) continue;
          const v = await judge(c);
          if (!v || v.interval < 0 || v.tried || inflight.has(c.id)) continue;
          v.tried = true; inflight.add(c.id);
          try { const r = await strike(key, c, MEMO.backstop); note("backstop struck", c.id, r.result, r.height, r.gasUsed); }
          catch (e) { v.tried = false; note("backstop", c.id, String(e.message || e).slice(0, 200)); }
          finally { inflight.delete(c.id); }
        }
        // a new bounty lie: at a random time, one open at a time, a few a day, while the key has the GNOT
        const d = new Date().toISOString().slice(0, 10);
        if (bounty.day !== d) Object.assign(bounty, { day: d, n: 0 });
        if (!bounty.paceAt || Date.now() - bounty.paceAt > 60_000) { bounty.paceAt = Date.now(); pace(await h.balance(key.addr)); if (bounty.nextAt > Date.now() + BOUNTY_MEAN_MIN * 60_000) bounty.nextAt = Date.now() + BOUNTY_MEAN_MIN * 60_000; }
        const openMine = all().some((c) => c.status === "open" && c.poster === key.addr);
        // the cap counts the bounty key's claims on chain in the last 24,000 blocks (about a day), so a deploy does not reset it
        bounty.n = all().filter((c) => c.poster === key.addr && c.posted > st.height - 24_000).length;
        if (Date.now() >= bounty.nextAt && !openMine && bounty.n < BOUNTY_PER_DAY) {
          const bal = await h.balance(key.addr);
          pace(bal);
          if (bal < BOUNTY_BOND + BOUNTY_FLOOR) { bounty.nextAt = Date.now() + 30 * 60_000; note("bounty key low", bal); return; }
          const seed = "strike-a-lie bounty: a deliberately wrong claim by the Arena of Realms bounty bot (ours), " + new Date().toISOString();
          const r = await postLie(key, { kind: "step", bond: BOUNTY_BOND, memo: MEMO.bountyLie, seed });
          bounty.last = { id: r.id, height: r.height, hash: r.hash, at: new Date().toISOString() };
          // the next one: exponential waiting time around the mean, kept within a third and three times the mean
          // the next one: the paced gap with 10% jitter, so lies follow each other as closely as the GNOT allows
          const m = BOUNTY_MEAN_MIN * 60_000, w = m * (0.9 + 0.2 * Math.random());
          bounty.nextAt = Date.now() + w;
          note("bounty lie", r.id, "block", r.height, "next in", Math.round(w / 60_000), "min");
        }
      } catch (e) { st.error = String(e.message || e).slice(0, 300); note("tick", st.error); }
    })().finally(() => { busy = null; });
    return busy;
  }
  if (env("STRIKE", "on") !== "off") { setTimeout(tick, 8_000); setInterval(tick, 20_000); }

  // the reading realm (gno/r/<second key>/finalleaders): shown once Onyx has enabled it
  const READER = env("READER_REALM", "gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders");
  let readerAt = 0, readerSt = { path: READER, live: false };
  async function reader() {
    if (Date.now() - readerAt < 60_000) return readerSt;
    readerAt = Date.now();
    try {
      const live = await h.isLive(READER);
      const count = live ? +String(await R.abci("vm/qeval", READER + ".Count()")).replace(/[^0-9]/g, "") || 0 : 0;
      readerSt = { path: READER, live, count };
    } catch { readerAt = 0; }
    return readerSt;
  }
  const rules = { realm: REALM, page: h.gnoweb + "/r/" + REALM.replace(/^gno\.land\/r\//, ""), window: S.WINDOW, minBond: S.MIN_BOND, maxEvery: S.MAX_EVERY, steps: S.STEPS, every: S.EVERY,
    points: S.points(S.STEPS, S.EVERY), backstopAfter: BACKSTOP, txGasCap: S.TX_GAS_CAP, bounty: BOUNTY ? { bond: BOUNTY_BOND, meanMinutes: BOUNTY_MEAN_MIN, perDay: BOUNTY_PER_DAY } : null,
    watcher: "npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY" };
  return {
    tick, state: st,
    snapshot: () => (st.height ? { height: st.height, tally: tally() } : null),
    handlers: {
      "GET /api/strike": async (req, res) => {
        await Promise.race([fresh(), new Promise((r) => setTimeout(r, 6000))]).catch(() => {});
        const me = await h.guest(req, res, false).catch(() => null);
        const recent = all().slice(-40).reverse().map(view);
        return { ...rules, bounty: BOUNTY ? { bond: BOUNTY_BOND, meanMinutes: BOUNTY_MEAN_MIN, perDay: BOUNTY_PER_DAY } : null, height: st.height, at: new Date(st.at).toISOString(), error: st.error || undefined, tally: tally(),
          open: all().filter((c) => c.status === "open").map(view), claims: recent,
          me: me ? { address: me.addr, balance: await h.balance(me.addr).catch(() => null) } : null, left: left(req),
          bountyKey: bounty.addr ? { address: bounty.addr, balance: await h.balance(bounty.addr).catch(() => null), nextAt: BOUNTY ? new Date(bounty.nextAt).toISOString() : null, today: bounty.n, last: bounty.last } : null,
          gas: h.numbers?.strike || null, reader: await Promise.race([reader(), new Promise((r) => setTimeout(() => r(readerSt), 3000))]) };
      },
      "POST /api/strike/lie": async (req, res) => {
        const b = await h.body(req);
        const kind = b.kind === "final" ? "final" : "step", n = S.points(S.STEPS, S.EVERY);
        const interval = kind === "final" ? undefined : b.interval == null || b.interval === "" ? undefined : +b.interval;
        if (interval != null && (!Number.isInteger(interval) || interval < 0 || interval > n - 2)) throw Object.assign(new Error("the interval is 0 to " + (n - 2)), { code: 400 });
        if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key; post a lie with the open watcher: strike-watch lie --key YOUR_KEY"), { code: 503 });
        const count = allow(req, "lies");
        const key = await h.guest(req, res, true);
        await h.topUp(key, LIE_FUND, TREASURY_FLOOR);
        count();
        const seed = "test lie posted from the Strike-a-lie page (hk-gnome-tavern-eco) by guest key " + key.addr + " at " + new Date().toISOString();
        const r = await postLie(key, { kind, interval, bond: S.MIN_BOND, memo: h.isTest?.(req) ? MEMO.testLie : MEMO.guestLie, seed });
        return { ...r, address: key.addr, balance: await h.balance(key.addr).catch(() => null) };
      },
      "POST /api/strike/catch": async (req, res) => {
        const b = await h.body(req);
        if (b.id == null || b.id === "" || typeof b.id === "boolean" || Array.isArray(b.id)) throw Object.assign(new Error("give the claim's id (a whole number)"), { code: 400 });
        const id = +b.id;
        if (!Number.isInteger(id) || id < 0) throw Object.assign(new Error("give the claim's id (a whole number)"), { code: 400 });
        // one strike of a claim at a time: a second Catch while the first is on its way would only send a late Check
        if (struckHere.has(id)) throw Object.assign(new Error("claim " + id + " was struck already, at block " + struckHere.get(id)), { code: 409 });
        if (inflight.has(id)) throw Object.assign(new Error("a strike of claim " + id + " is already on its way; its result will show in a few seconds"), { code: 409 });
        inflight.add(id);
        try {
        if (!h.hasTreasury()) throw Object.assign(new Error("this server has no treasury key; catch it with the open watcher: strike-watch watch --key YOUR_KEY"), { code: 503 });
        const c = await R.claim(id).catch(() => null);
        if (!c) throw Object.assign(new Error("no claim " + id), { code: 404 });
        st.claims[id] = c;
        if (c.status === "struck") throw Object.assign(new Error("claim " + id + " was struck already, at block " + c.struckAt + " by " + c.challenger), { code: 409 });
        if (c.status !== "open") throw Object.assign(new Error("claim " + id + "'s 300-block window has passed: it is " + c.status + " and can no longer be struck"), { code: 409 });
        if (!(await judge(c))) await refresh();
        const count = allow(req, "catches");
        const key = await h.guest(req, res, true);
        await h.topUp(key, CATCH_FUND, TREASURY_FLOOR);
        const before = await h.balance(key.addr);
        count();
        const r = await strike(key, c, h.isTest?.(req) ? MEMO.testCatch : MEMO.guestCatch);
        const after = await h.balance(key.addr).catch(() => null);
        return { id, ...r, posted: c.posted, blocks: r.height - c.posted, bond: c.bond, poster: c.poster, address: key.addr, before, after, steps: c.steps, every: c.every, txGasCap: S.TX_GAS_CAP, gas: h.numbers?.strike || null };
        } finally { inflight.delete(id); }
      },
    },
  };
}
