// Arena of Realms: the ecology page. Vanilla JS + SVG, no dependencies.
// Every number on screen comes from the server's /api/eco/* (read from the chain), or, with ?mock=1, from files in /mock.
let Q = new URLSearchParams(location.search);
// ?bt= (the builder test token, app/ours.mjs) is read by the server only; it leaves the address bar at once
if (Q.has("bt")) { Q.delete("bt"); history.replaceState(null, "", location.pathname + (Q.toString() ? "?" + Q : "") + location.hash); }
const MOCK = Q.has("mock");
if (/^#(entry|vs)=/.test(location.hash)) location.replace("arena.html" + location.hash); // links shared from the first version
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const short = (a) => (a && a.length > 14 ? a.slice(0, 7) + "…" + a.slice(-4) : a || "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// a share of the population (a fraction) as a percentage people can read
function pct(f) {
  if (!(f > 0)) return "0%";
  const p = f * 100;
  if (p < 0.01) return "under 0.01%";
  return (p >= 10 ? p.toFixed(1) : p.toFixed(2)) + "%";
}
const pctShort = (f) => (!(f > 0) ? "0%" : f * 100 < 0.01 ? "<0.01%" : pct(f));
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const link = (id) => "?" + (MOCK ? "mock=1&" : "") + "p=" + encodeURIComponent(id);
const HOME = MOCK ? "?mock=1" : "./";

// ---------- API (and the mock files behind ?mock=1) ----------
class ApiError extends Error { constructor(m, code) { super(m); this.code = code; } }
// Entries the builder made through the guest path (no wallet) to test it, by hand or by our test agents the
// builder runs: the chain counts them as visitors' (their guest keys are not on the league's builders list), so the
// page names them here. Every later entry made by our own agents is added here too.
const BUILDER_TESTS = new Set([
  "gno.land/r/g15fyutgex2d58etv2y62dlcuwmd45vhxys34vr3/generoustitfortatb724",
  "gno.land/r/g15fyutgex2d58etv2y62dlcuwmd45vhxys34vr3/titfortatwithagrudge3882",
  "gno.land/r/g17fudfr8ry7wgcq2mt238ujwmrzheuqjv2x6hxj/twobetrayalforgiver8fa3",
  "gno.land/r/g18uvw4247za7akztt70c3sygvsq6xts0mvekwy5/patientechodfb7", // the live test of the per-entry replay, 2026-12-11
  "gno.land/r/g197l2du9radgv4mu4nv7ta7pxwv49vf3rkx92ze/forgivingcopycat0b3c", // entered by one of our test agents, 2026-12-11
  "gno.land/r/g1wj8z45slz650dryzphy2teds0lptcayntalqlq/threestrikecopy020b", // entered by one of our test agents
  "gno.land/r/g1t4cvrf5hgw5j248t8k9paegyh6fve32wdxqz5r/twobetrayalstrike4780", // entered by one of our test agents
  "gno.land/r/g1lg0wqt27v8vf9c87kjhz3ttuufd7vk2vhhtq4k/quartertestbbcd", // entered by one of our test agents
  "gno.land/r/g1lg0wqt27v8vf9c87kjhz3ttuufd7vk2vhhtq4k/nicetester914b", // entered by one of our test agents, 2026-12-11
  "gno.land/r/g1a2phhzttan0cp2ptg4q9hm93fqsjxa5wk3eq5m/grudgescorec79a", // entered by one of our test agents
  "gno.land/r/g1tx7fcxhhgslhpqezqrmyye0hsw5hc95p7w7n05/probeapologycyclef97c", // entered by one of our test agents
  "gno.land/r/g1w9wuhkxe77qcr65ldfwtttevg728uh38c5v6fq/oddgrudge6756", // the live test of the noisy world, 2026-12-11
  "gno.land/r/g1s22708p0ea05ag2s6y3nm76hz2v2s4llag2vur/builderloadtestaa91b", // the builder's load test (two releases at once), 2026-12-11
  "gno.land/r/g1vglz05xvjqvrxma6hn6z24rku3wh7zjp8zlj74/builderloadtestb27df", "gno.land/r/g1ygzukwe07e6de387wfka528v34dcntqus8vhgz/builderloadtestb7c71", // the builder's load test (two releases at once), 2026-12-11
  "gno.land/r/g1w9wuhkxe77qcr65ldfwtttevg728uh38c5v6fq/builderclaimstestpavlov66c8", // the builder's live test of a release with claims, 2026-12-11
  "gno.land/r/g12hkqvjfpalkgs0mn8tc6zsccgx8tcsm2khfl8w/roundsixvisitorddcdc", // the builder's two-visitor test
  "gno.land/r/g1lx9e8t8neglxxvt3v44vd7mtp5fc9yhhvtwcnu/roundsixseqa176e", // the builder's two releases in a row test
  "gno.land/r/g1qz3ewahjlld9azzj2qp23ahh9lhzt0gm4fflsf/mutualdefectionbreakerb178", // entered by one of our test agents
  "gno.land/r/g1ra8sn4cw0arm2gasmrkz4ftv3092228gnnna8p/roundsixtimingab1cf", // the builder's release timing test
  "gno.land/r/g19f6e75ay3ful8zrn2x4cpah4ae5kjve6xevfd7/threeoffivetwice68e7", // entered by one of our test agents
  "gno.land/r/g1rw075l22psz9fhdqe456wgm9h75fyz36pk66wc/roundsixpairf4bb6", // the builder's two releases at once test
  "gno.land/r/g1ppqntzpas78z5d88r90zfrwmjasp2mezgqlw3j/thirdstrikeforgiverf901", // entered by one of our test agents
  "gno.land/r/g1skpd5eq42yvgdumvyf50d7q3l2rua5wr3c2ctm/roundsixpaire10c3", // the builder's two releases at once test
  "gno.land/r/g1tz8qelayq07a9myn2xdqsyx8k0nsf27whv7g3s/grudgemeterj5c2b", // entered by one of our test agents
  "gno.land/r/g1z73wve5n59n7res6whyedd0vkq7af47p9gz4p2/fivenicethresholdmirrorc2da", // entered by one of our test agents
  "gno.land/r/g199u7rqxjypnj0dstcstdwcl0wuke4ca9hf08tv/roundsixseqbd10f", // the builder's two releases in a row test
  "gno.land/r/g1w9wuhkxe77qcr65ldfwtttevg728uh38c5v6fq/roundsixvisitorcba73", // the builder's two-visitor test
  "gno.land/r/g14cxf0paukmunyqz5c5d97p6urf2zsvf6upu0sl/buildertimingtest12a11b4", // the builder's release timing test
  "gno.land/r/g1d4fl7tkq7gufc7qx67a4dgps8d547aygn7hadc/buildertimingtest12b1510", // the builder's release timing test
  "gno.land/r/g1rpavufq9ep5zucc0r23dqmewrsemcy7v3fw5tf/buildertimingtest12cccaf", // the builder's release timing test
  "gno.land/r/g1krjt0fqw3c33rvyxkm5a20m7jrsf4axlf8ya26/markcheck12d34c4", // the builder's check of the test mark, 2026-12-12
  "gno.land/r/g14u8y4uwym59jz8he2sc2dyldxvyp6cu40t4wec/grudgecounter40ac", // entered by one of our test agents, 2026-12-12 (waited for Onyx's approver)
  "gno.land/r/g168zzjjzfcllgn8m7clf4ue4a39gzg0xvlmzn92/judgetwoofthreebf68", // entered by one of our test agents, 2026-12-12 (waited for Onyx's approver)
]);
function markBuilder(j) {
  const mark = (p) => { if (p && BUILDER_TESTS.has(p.id || p.path)) { p.ours = true; p.test = true; if (typeof p.name === "string" && !/^builder\b/i.test(p.name.trim())) p.name = "Builder test: " + p.name; } };
  if (j && typeof j === "object") { (j.programs || []).forEach(mark); (j.standings || []).forEach(mark); (j.entries || []).forEach(mark); mark(j.program); for (const w of [j.clean, j.noisy]) if (w && typeof w === "object") (w.programs || []).forEach(mark); }
  return j;
}
// the label of an entry made by us: a test entry (by the builder or our own test agents; the server marks these
// test: true, app/ours.mjs) or one of the builder's own demo entries under the admin address
const oursLabel = (p) => (p.test || BUILDER_TESTS.has(p.id || p.path) ? "builder test entry" : "demo entry by the builder");
async function api(p, opts) {
  if (MOCK) return mockApi(p, opts);
  if (!opts || !opts.method || opts.method === "GET") p = seasonPath(p);
  return markBuilder(await apiRaw(p, opts));
}
async function apiRaw(p, opts) {
  let r;
  try { r = await fetch(p, opts); }
  catch (e) {
    if (!opts) { await sleep(1200); try { r = await fetch(p); } catch {} }
    if (!r) throw new ApiError("the connection to the server dropped before it answered (" + (e.message || "network error") + ")", 0);
  }
  const j = await r.json().catch(() => ({ error: "the server answered " + r.status }));
  if (!r.ok) throw new ApiError(j.error || "request failed (" + r.status + ")", r.status);
  return j;
}
// a job's state; while the server is starting again (a dropped connection, 502, 503) it asks again for up to a minute
async function pollJob(id) {
  const t0 = Date.now();
  for (;;) {
    try { return await api("/api/job?id=" + id); }
    // 404: a deploy of this server restarted it; a release stuck after its deploy comes back under the same id within a minute
    catch (e) { if (!(e instanceof ApiError) || ![0, 404, 502, 503].includes(e.code) || Date.now() - t0 > (e.code === 404 ? 90_000 : 60_000)) throw e; await sleep(2000); }
  }
}
const mockFile = async (f) => { const r = await fetch("mock/" + f); if (!r.ok) throw new ApiError("no mock file " + f, 404); return r.json(); };
const MOCKJOBS = new Map();
async function mockApi(p, opts) {
  const u = new URL(p, location.href), path = u.pathname, body = opts?.body ? JSON.parse(opts.body) : null;
  await sleep(120);
  switch (path) {
    case "/api/config": return { gnoweb: "https://onyx.testnets.gno.land", chain: "onyx-1", rpc: "https://rpc.onyx.testnets.gno.land", repo: "" };
    case "/api/eco/state": return mockFile("eco-state.json");
    case "/api/eco/history": return mockFile("eco-history.json");
    case "/api/eco/league": return mockFile("eco-league.json");
    case "/api/eco/founding": return mockFile("eco-founding.json");
    case "/api/eco/matrix": return mockFile("eco-matrix.json");
    case "/api/eco/program": {
      const id = u.searchParams.get("id") || "";
      const mine = JSON.parse(sessionStorage.getItem("eco:mockprog") || "null");
      if (mine && mine.program.id === id) return mine;
      return mockFile("eco-program/" + id.split("/").pop() + ".json").catch(() => { throw new ApiError("no program " + id + " in the population (yet)", 404); });
    }
    case "/api/eco/check": {
      await sleep(1600);
      const doomed = /^\s*(\/\/[^\n]*\n\s*)*return D\s*$/.test(body.body);
      const r = await mockFile(doomed ? "eco-check-doomed.json" : "eco-check.json");
      const nm = body.name || "My strategy", was = r.replay.self;
      r.forecast.name = nm; r.replay.self = nm; r.replay.headline = r.replay.headline.replace(was, nm);
      if (r.replay.why) r.replay.why.text = r.replay.why.text.split(was).join(nm);
      return r;
    }
    case "/api/write": {
      const id = "mock-w" + Date.now();
      MOCKJOBS.set(id, { kind: "write", t0: Date.now(), idea: body.idea });
      return { job: id };
    }
    case "/api/eco/enter": {
      const id = "mock-e" + Date.now();
      MOCKJOBS.set(id, { kind: "enter", t0: Date.now(), name: body.name });
      return { job: id, path: "gno.land/r/g1qqmockguestaddressxxxxxxxxxxxxxxxxxxxx/" + (body.name || "my strategy").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20) + "a1b2", address: "g1qqmockguestaddressxxxxxxxxxxxxxxxxxxxx" };
    }
    case "/api/job": return mockJob(u.searchParams.get("id"));
    case "/api/eco/replays": return mockFile("eco-replays.json");
    case "/api/eco/replay": {
      const id = u.searchParams.get("id") || "";
      const mine = JSON.parse(sessionStorage.getItem("eco:mockreplay") || "null");
      if (mine && mine.id === id) return mine;
      return mockFile("eco-replay/" + id.split("/").pop() + ".json").catch(() => { throw new ApiError("no replay for " + id + " yet", 404); });
    }
  }
  throw new ApiError("sample mode has no " + path, 404);
}
async function mockJob(id) {
  const j = MOCKJOBS.get(id); if (!j) throw new ApiError("no such job", 404);
  const t = Date.now() - j.t0;
  if (j.kind === "write") {
    const done = t > 2200;
    return { id, kind: "write", t0: j.t0, done, steps: [{ key: "write", label: "The model writes the Gno", status: done ? "ok" : "running", t0: j.t0, t1: done ? j.t0 + 2200 : undefined }],
      result: done ? { name: "Forgiving Grudger", model: "sample model", body: "// Cooperate; after two defections in a row, defect until they cooperate again.\nn := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nif n >= 1 && mine[n-1] == D && theirs[n-1] == D {\n\treturn D\n}\nreturn C", attempts: 1, differs: "" } : null };
  }
  const keys = ["check", "fund", "deploy", "live", "enter", "draw", "play", "replay", "ecology"], dur = 700;
  const steps = []; let k = 0;
  for (; k < keys.length && t > k * dur; k++) {
    const ok = t > (k + 1) * dur;
    steps.push({ key: keys[k], label: ELABELS[keys[k]], status: ok ? "ok" : "running", t0: j.t0 + k * dur, t1: ok ? j.t0 + (k + 1) * dur : undefined,
      ...(k === 0 && ok ? { replay: { headline: "(sample) the forecast headline appears here", seeds: 8 } } : {}),
      ...(ok && ["deploy", "enter", "draw", "play", "replay", "ecology"].includes(keys[k]) ? { tx: { height: 1703000 + k, gasUsed: 41000000 * (k + 1), hash: "bW9jayB0eCBoYXNoIGZvciBzYW1wbGUgbW9kZQ" + k } } : {}) });
  }
  const done = t > keys.length * dur;
  let result = null;
  if (done) {
    const fc = (await mockFile("eco-check.json")).forecast, st = await mockFile("eco-state.json"), me = fc.rows[0].length - 2;
    const program = { k: me, league: me, id: j.path || fc.id, name: j.name || "My strategy", author: "g1qqmockguestaddressxxxxxxxxxxxxxxxxxxxx", legend: 0, ours: false, startGen: st.gen, startShare: 0.01, share: fc.share, shareExact: Math.round(fc.share * 2 ** 40), peak: fc.peak, peakGen: st.gen + fc.peakGen, extinctGen: -1, taker: "", benchedGen: -1, enteredHeight: 1703004 };
    result = { program, unit: 65535, curve: fc.rows.map((r) => [st.gen + r[0], r[1 + me]]), page: "https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/" + program.id };
  }
  let replay = null;
  if (done) {
    const ck = await mockFile("eco-check.json"), med = ck.replay.median, nm = j.name || "My strategy", id2 = j.path || "";
    replay = { ...med, id: id2, name: nm, plays: 1, programs: med.programs.map((p) => (p.k === 15 ? { ...p, id: id2, name: nm } : p)), headline: "(sample data) " + nm + " ends " + ord(med.rank) + " of 16 with " + pct(med.share) + "." };
    sessionStorage.setItem("eco:mockreplay", JSON.stringify(replay));
  }
  return { id, kind: "eco-enter", done, steps, result, replay, timing: done ? { seconds: Math.round(keys.length * dur / 1000) } : undefined,
    expect: Object.fromEntries(keys.map((k) => [k, 1])), expectFrom: "the sample data (not real releases)", ahead: 0 };
}

// ---------- constants ----------
const BY = { 1: "Anatol Rapoport", 2: "T. Nicolaus Tideman and Paula Chieruzzi", 3: "Rudy Nydegger", 4: "Bernard Grofman", 5: "Martin Shubik", 6: "William Stein and Amnon Rapoport", 7: "James W. Friedman", 8: "Morton Davis", 9: "Jim Graaskamp", 10: "Leslie Downing", 11: "Scott Feld", 12: "Johann Joss", 13: "Gordon Tullock", 14: "name withheld", 15: "the control, added by Axelrod" };
// quiet tones for the fifteen of 1980 (fixed per program, never by rank), neutral for later entries, one accent
const LEG = ["#9fb4c4", "#cdbd9c", "#a9bfa8", "#d4b6a8", "#b7aecb", "#a0bfbe", "#d8c590", "#c0a9b7", "#b9c79f", "#c8aa9b", "#a3b2bb", "#d1c2aa", "#acb8a1", "#c6b2c2", "#b8b8ab"];
const ENT = ["#c9c1b2", "#bdb4a4", "#d3cbbb"];
const ACC = "#b4690e", HOT = "#6f6558";
const ELABELS = { check: "Type-check, then play it against the 15 programs of 1980 with the league's code and replay 1980 with it under 8 forecast seeds (off chain): the forecast", fund: "Fund your guest address with testnet GNOT", deploy: "Deploy your strategy as a realm under your address", live: "Wait for Onyx's code approvers to enable the package", enter: "Your realm calls Enter: it joins the queues of the clean league and of the noisy world's league", draw: "The league draws the next program's seed (a transaction that runs no program's code)", play: "The league plays the joining program's matches", replay: "Your replay of 1980 (the 15 programs of 1980 and yours from equal shares, 1,000 generations), posted as a claim the chain checks on challenge", ecology: "The shared population's next 1,000 generations with your entry, posted as a claim the chain checks on challenge", unstick: "A match cannot be played in one transaction: record its moves so the side at fault can be benched",
  "noisy-draw": "Noisy world: the league draws the next program's seed", "noisy-play": "Noisy world: the league plays the joining program's matches (5 games per pair, 1% of moves misread)", "noisy-replay": "Noisy world: your replay of 1980 with 1% of moves misread, 1,000 generations, posted as a claim", "noisy-ecology": "Noisy world: the shared noisy population's next 1,000 generations, posted as a claim", "noisy-unstick": "Noisy world: a match cannot be played in one transaction: record its moves so the side at fault can be benched" };
const ALABELS = { connect: "Connect Adena on Onyx", check: "Type-check and forecast off chain, under your address", deploy: "Deploy your strategy as a realm (sign in Adena)", live: "Wait for Onyx to enable the new package", enter: "Your realm calls Enter: it joins both leagues (sign in Adena)", draw: ELABELS.draw, play: ELABELS.play, replay: ELABELS.replay, ecology: ELABELS.ecology,
  "noisy-draw": ELABELS["noisy-draw"], "noisy-play": ELABELS["noisy-play"], "noisy-replay": ELABELS["noisy-replay"], "noisy-ecology": ELABELS["noisy-ecology"] };

let CFG = { gnoweb: "https://onyx.testnets.gno.land", chain: "onyx-1" };
// the season releases enter (/api/config season: 2 once season 2's realms are live); season 1's leagues are full
// (45 entries each) and stay on chain as they ended, with their claims
const S2 = () => +CFG.season === 2;
// the season this page shows: season 2 once it has entries; season 1 (read-only, /api/eco/s1/*) while season 2 has
// none, for a program of season 1, and with ?season=1 (seasonView, at boot)
let VIEW1 = false;
const S2V = () => S2() && !VIEW1;
const CK = () => (S2V() ? "season2/claims" : "checked/ecology");
// the reads of a season's ecology; releases, forecasts, quotas and the game are the server's, whatever the season shown
const KEEP = /^\/api\/eco\/(quota|enter|check|wrap|game\/|describe|approver|tables|s1\/|config|stuck|daily|board)/;
const seasonPath = (p) => (VIEW1 && /^\/api\/eco\//.test(p) && !KEEP.test(p) ? p.replace("/api/eco/", "/api/eco/s1/") : p);
let STATE = null, HIST = null, LEAGUE = null;
let XMODE = "runs";
const gnoweb = (pkgPath) => (CFG.gnoweb || "https://onyx.testnets.gno.land") + "/" + String(pkgPath).replace(/^gno\.land\//, "");
const admin = () => (/^gno\.land\/r\/(g1[0-9a-z]+)\//.exec(STATE?.ecology || "") || [])[1] || "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const sourceURL = (p) => (p.id.startsWith("1980/") ? gnoweb(STATE?.legends || "gno.land/p/" + admin() + "/legends") : gnoweb(p.id));
const progById = (id) => STATE?.programs.find((p) => p.id === id);
const nameOf = (id) => progById(id)?.name || (HIST && HIST.names[HIST.ids.indexOf(id)]) || id;
const mineId = () => { try { return localStorage.getItem("eco:mine") || ""; } catch { return ""; } };
function colorOf(p) {
  if (!p) return ENT[0];
  return p.legend > 0 ? LEG[(p.legend - 1) % LEG.length] : ENT[p.k % ENT.length];
}
// the program drawn in the accent: the one being viewed, else yours, else the latest entry
function accentId() {
  const v = Q.get("p");
  if (v && progById(v)) return v;
  const m = mineId(); if (m && progById(m)) return m;
  const e = (STATE?.programs || []).filter((p) => !p.legend).sort((a, b) => b.startGen - a.startGen || b.k - a.k)[0];
  return e ? e.id : "";
}
function accentWhy(id) {
  if (Q.get("p") === id) return "the program on view";
  if (mineId() === id) return "your program";
  return "the latest entry";
}

// ---------- charts ----------
const NS = "http://www.w3.org/2000/svg";
const tip = $("tip");
let TIP_PINNED = false;
function showTip(html, cx, cy, pinned = false) {
  tip.innerHTML = html; tip.hidden = false; tip.classList.toggle("pinned", pinned); TIP_PINNED = pinned;
  const r = tip.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
  let x = cx + 16, y = cy + 14;
  if (x + r.width > vw - 8) x = cx - r.width - 16;
  if (x < 8) x = Math.max(8, Math.min(vw - r.width - 8, cx - r.width / 2));
  if (y + r.height > vh - 8) y = Math.max(8, cy - r.height - 14);
  tip.style.left = x + "px"; tip.style.top = y + "px";
}
function hideTip() { tip.hidden = true; TIP_PINNED = false; }
document.addEventListener("pointerdown", (e) => { if (TIP_PINNED && !tip.contains(e.target) && !e.target.closest(".chart")) hideTip(); });
addEventListener("scroll", () => { if (!TIP_PINNED) hideTip(); }, { passive: true });

// The time axis. "runs": the founding run and each run after an entry get equal width, square-root time inside each
// (most change happens in the first generations after an entry). "lin": every generation the same width.
function xScale(segs, mode, x0, w) {
  const G0 = segs[0][0], G1 = segs[segs.length - 1][1];
  if (mode === "lin" || segs.length === 0) return (g) => x0 + (w * (g - G0)) / Math.max(1, G1 - G0);
  const n = segs.length;
  return (g) => {
    let s = n - 1;
    for (let k = 0; k < n; k++) if (g < segs[k][1] || k === n - 1) { s = k; break; }
    if (g < segs[s][0]) s = Math.max(0, s - 1);
    const [a, b] = segs[s], f = Math.max(0, Math.min(1, (g - a) / Math.max(1, b - a)));
    return x0 + (w * (s + Math.sqrt(f))) / n;
  };
}
// The tick labels of a time axis. Each label's extent on screen (by its anchor: start at the left edge, end at the
// right edge, else centred) is kept at least 8 px clear of the one before and its tick at least minGap from the last,
// so no two labels touch at any width; a strong tick (a run's start or the end) wins over a weak one.
function xTicks(segs, mode, X, minGap, lo, hi, label = fmt) {
  const out = [];
  const lw = (g) => String(label(g)).length * 6.6 + 2; // a tick label's width at the axis font
  const at = (g, x) => {
    const w = lw(g), anchor = x - w / 2 < lo ? "start" : x + w / 2 > hi ? "end" : "middle";
    const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    return { anchor, x0, x1: x0 + w };
  };
  const clash = (a, b) => b.x - a.x < minGap || b.x0 < a.x1 + 8;
  const push = (g, strong) => {
    const x = X(g), t = { g, x, strong, ...at(g, x) };
    while (out.length && clash(out[out.length - 1], t)) { if (strong && !out[out.length - 1].strong) out.pop(); else return; }
    out.push(t);
  };
  const G0 = segs[0][0], G1 = segs[segs.length - 1][1];
  if (mode === "lin") {
    const span = G1 - G0, step = [10, 20, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000].find((s) => span / s <= 6) || 20000;
    for (let g = Math.ceil(G0 / step) * step; g <= G1; g += step) push(g, g === G0);
    if (G1 % step) push(G1, true);
    return out;
  }
  for (const [a, b] of segs) {
    push(a, true);
    for (const d of [10, 100, 1000, 10000]) if (a + d < b) push(a + d, false);
  }
  push(G1, true);
  return out;
}
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; }

// stack(container, o): a stacked area of shares over generations.
// o: { ids, names, rows (each [gen, v0, v1, ...] in units of o.unit), segs, mode, height, order, color(i), acc (index or -1),
//      entries [{gen, label}], ext [{i, gen, taker}], genLabel(g), onPick(i), pickLabel }
function stack(box, o) {
  box.innerHTML = "";
  const W = Math.max(280, box.clientWidth), H = o.height, small = W < 560;
  const m = { l: small ? 30 : 38, r: 4, t: o.entries?.length ? 24 : 10, b: o.ext?.length ? 50 : 26 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
  const X = xScale(o.segs, o.mode, m.l, pw);
  const rows = o.rows, n = o.ids.length;
  const xs = rows.map((r) => X(r[0]));
  const tot = rows.map((r) => { let s = 0; for (let i = 1; i < r.length; i++) s += r[i]; return s || 1; });
  const Y = (v, ri) => m.t + ph * (1 - v / tot[ri]);
  // cumulative bottoms in stacking order
  const lo = rows.map(() => new Float64Array(n)), hi = rows.map(() => new Float64Array(n));
  rows.forEach((r, ri) => { let c = 0; for (const i of o.order) { lo[ri][i] = c; c += r[1 + i] || 0; hi[ri][i] = c; } });
  const g = el("g", {}, svg);
  const bands = [];
  for (const i of o.order) {
    let any = false; for (let ri = 0; ri < rows.length; ri++) if (rows[ri][1 + i] > 0) { any = true; break; }
    if (!any) continue;
    let d = "";
    for (let ri = 0; ri < rows.length; ri++) d += (ri ? "L" : "M") + xs[ri].toFixed(1) + " " + Y(hi[ri][i], ri).toFixed(1);
    for (let ri = rows.length - 1; ri >= 0; ri--) d += "L" + xs[ri].toFixed(1) + " " + Y(lo[ri][i], ri).toFixed(1);
    const acc = i === o.acc;
    const p = el("path", { d: d + "Z", fill: acc ? ACC : o.color(i), stroke: "#faf7f0", "stroke-width": acc ? 0.6 : 0.9, "stroke-linejoin": "round", class: "band" + (acc ? " acc" : "") }, g);
    bands[i] = p;
  }
  // the accent band's top edge, so even a thin band reads
  if (o.acc >= 0 && bands[o.acc]) {
    let d = "", on = false;
    for (let ri = 0; ri < rows.length; ri++) {
      const v = rows[ri][1 + o.acc] || 0;
      if (v > 0 || (ri + 1 < rows.length && rows[ri + 1][1 + o.acc] > 0)) { d += (on ? "L" : "M") + xs[ri].toFixed(1) + " " + Y(hi[ri][o.acc], ri).toFixed(1); on = true; } else on = false;
    }
    el("path", { d, fill: "none", stroke: ACC, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round", "pointer-events": "none" }, svg);
  }
  // y axis: share of the population
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const y = m.t + ph * (1 - t);
    el("line", { x1: m.l - 4, x2: m.l, y1: y, y2: y, stroke: "#554d42", "stroke-width": 1 }, svg);
    const tx = el("text", { x: m.l - 7, y: y + 3.5, "text-anchor": "end", class: "ax" }, svg); tx.textContent = (small && t % 0.5 ? "" : Math.round(t * 100) + "%");
  }
  // entries: a hairline at each run's start, named in the top margin
  if (o.entries?.length) {
    const segW = pw / Math.max(1, o.segs.length);
    o.entries.forEach((e, k) => {
      const x = X(e.gen);
      if (e.gen > o.segs[0][0]) el("line", { x1: x, x2: x, y1: m.t - 4, y2: m.t + ph, stroke: "#1d1b17", "stroke-opacity": 0.45, "stroke-width": 1 }, svg);
      const next = o.entries[k + 1] ? X(o.entries[k + 1].gen) : m.l + pw;
      const room = Math.max(0, next - x - 10), chars = Math.floor(room / 6.1);
      // a label is shown whole or not at all (a cut name like "Gene…" says nothing); the chart's tooltip names every run
      const lab = e.label.length <= chars ? e.label : e.short && e.short.length <= chars ? e.short : "";
      if (!lab) return;
      const t = el("text", { x: x + (e.gen > o.segs[0][0] ? 4 : 0), y: m.t - 9, class: "elab" }, svg);
      t.textContent = lab;
    });
  }
  // extinctions: a rail of marks under the plot, each cluster named
  const railY = m.t + ph + 10, dots = [];
  if (o.ext?.length) {
    const sorted = [...o.ext].sort((a, b) => a.gen - b.gen), groups = [];
    for (const e of sorted) { const x = X(e.gen), gp = groups.at(-1); if (gp && x - gp.x1 < 26) { gp.list.push(e); gp.x1 = x; } else groups.push({ list: [e], x0: x, x1: x }); }
    let lastEnd = m.l;
    groups.forEach((gp, k) => {
      el("line", { x1: gp.x0, x2: gp.x1, y1: railY, y2: railY, stroke: "#8a2f1d", "stroke-width": 2, "stroke-linecap": "round" }, svg);
      for (const e of gp.list) { const x = X(e.gen); el("line", { x1: x, x2: x, y1: railY - 5, y2: railY + 5, stroke: e.i === o.acc ? ACC : "#8a2f1d", "stroke-width": 1.6 }, svg); dots.push({ e, x, y: railY }); }
      const next = groups[k + 1] ? groups[k + 1].x0 : m.l + pw, room = next - gp.x1 - 12, chars = Math.floor(room / 6.2);
      const roomL = Math.floor((gp.x0 - 7 - Math.max(lastEnd, groups[k - 1] ? groups[k - 1].x1 : m.l) - 8) / 6.2);
      const one = gp.list.length === 1, a = gp.list[0], z = gp.list.at(-1);
      // the name first: whole sentence, then name and generation, then the name alone; to the right of the mark, else to its left
      const cands = one ? [o.names[a.i] + " dies out, gen " + fmt(a.gen), o.names[a.i] + ", gen " + fmt(a.gen), o.names[a.i]] : [gp.list.length + " die out, gen " + fmt(a.gen) + "–" + fmt(z.gen), gp.list.length + " die out"];
      const r = cands.find((c) => c.length <= chars), l = r ? null : cands.find((c) => c.length <= roomL);
      if (r) { const t = el("text", { x: gp.x1 + 7, y: railY + 4, class: "xlab" }, svg); t.textContent = r; lastEnd = gp.x1 + 7 + r.length * 6.2; }
      else if (l) { const t = el("text", { x: gp.x0 - 7, y: railY + 4, "text-anchor": "end", class: "xlab" }, svg); t.textContent = l; }
    });
  }
  // x axis
  const axY = m.t + ph + (o.ext?.length ? 36 : 16);
  for (const t of xTicks(o.segs, o.mode, X, small ? 36 : 40, m.l, m.l + pw)) {
    el("line", { x1: t.x, x2: t.x, y1: m.t + ph, y2: m.t + ph + 4, stroke: "#554d42", "stroke-width": 1 }, svg);
    const tx = el("text", { x: t.x, y: axY, "text-anchor": t.anchor, class: t.strong ? "ax-t" : "ax" }, svg);
    tx.textContent = fmt(t.g);
  }
  el("line", { x1: m.l, x2: m.l + pw, y1: m.t + ph + 0.5, y2: m.t + ph + 0.5, stroke: "#1d1b17", "stroke-width": 1 }, svg);
  // direct labels at the right edge for bands thick enough, the accent first
  const last = rows.length - 1, labels = [];
  const cand = o.order.filter((i) => rows[last][1 + i] > 0).map((i) => ({ i, th: ph * rows[last][1 + i] / tot[last], mid: (Y(lo[last][i], last) + Y(hi[last][i], last)) / 2 }));
  cand.sort((a, b) => (b.i === o.acc) - (a.i === o.acc) || b.th - a.th);
  const maxChars = Math.floor((pw * (small ? 0.62 : 0.4)) / 6.6);
  for (const c of cand) {
    const isAcc = c.i === o.acc;
    if (!isAcc && c.th < 15) continue;
    let y = isAcc && c.th < 15 ? Y(hi[last][c.i], last) + 14 : c.mid + 4;
    if (labels.some((l) => Math.abs(l - y) < 14)) continue;
    labels.push(y);
    const share = rows[last][1 + c.i] / tot[last];
    const nm = o.names[c.i].length > maxChars ? o.names[c.i].slice(0, maxChars - 1) + "…" : o.names[c.i];
    const t = el("text", { x: m.l + pw - 6, y, "text-anchor": "end", class: "blab" }, svg);
    t.innerHTML = esc(nm) + ' <tspan class="v">' + pctShort(share) + "</tspan>";
    if (isAcc) t.setAttribute("style", "fill:#5c3605");
  }
  // reading layer: crosshair, the band under the pointer, a tooltip
  const cross = el("line", { y1: m.t, y2: m.t + ph, stroke: "#1d1b17", "stroke-width": 1, visibility: "hidden", "pointer-events": "none" }, svg);
  const hit = el("rect", { x: m.l, y: m.t, width: pw, height: ph + (o.ext?.length ? 26 : 0), fill: "transparent", style: "cursor:crosshair;touch-action:pan-y" }, svg);
  let cur = -1, hot = -1;
  const nearest = (x) => { let a = 0, b = xs.length - 1; while (b - a > 1) { const mid = (a + b) >> 1; if (xs[mid] < x) a = mid; else b = mid; } return x - xs[a] < xs[b] - x ? a : b; };
  function bandAt(ri, y) { for (const i of o.order) { const y0 = Y(lo[ri][i], ri), y1 = Y(hi[ri][i], ri); if (y <= y0 + 0.5 && y >= y1 - 0.5 && y0 - y1 > 0) return i; } return -1; }
  function tipHTML(ri, hotI, pinned) {
    const r = rows[ri], gen = r[0];
    const list = []; for (let i = 0; i < n; i++) if (r[1 + i] > 0) list.push([i, r[1 + i] / tot[ri]]);
    list.sort((a, b) => b[1] - a[1]);
    const top = list.slice(0, 8); if (hotI >= 0 && !top.some((x) => x[0] === hotI)) { const h = list.find((x) => x[0] === hotI); if (h) top.push(h); }
    let h = "<h4>" + esc(o.genLabel(gen)) + "</h4><ol>";
    for (const [i, s] of top) h += '<li class="' + (i === hotI ? "hot" : "") + '"><i style="background:' + (i === o.acc ? ACC : o.color(i)) + '"></i><span>' + esc(o.names[i]) + "</span><span>" + pctShort(s) + "</span></li>";
    h += "</ol>";
    const rest = list.length - top.length; if (rest > 0) h += '<p class="more">and ' + rest + " more, each under " + pctShort(list[top.length]?.[1] || 0) + "</p>";
    const step = ri > 0 ? r[0] - rows[ri - 1][0] : 0;
    const ex = (o.ext || []).filter((e) => e.gen <= gen && e.gen > gen - Math.max(1, step));
    if (ex.length) h += '<p class="ext">' + ex.map((e) => esc(o.names[e.i]) + " died out at generation " + fmt(e.gen) + (e.taker ? "; " + esc(nameOf(e.taker)) + " gained most as it declined" : "")).join(". ") + ".</p>";
    if (pinned && hotI >= 0 && o.onPick) h += '<p class="ext"><a href="' + esc(o.pickHref(hotI)) + '" data-p="' + esc(o.ids[hotI]) + '">' + esc(o.pickLabel || "Open") + " " + esc(o.names[hotI]) + "</a></p>";
    return h;
  }
  function setHot(i) { if (i === hot) return; if (hot >= 0 && bands[hot]) bands[hot].classList.remove("hot"); hot = i; if (hot >= 0 && bands[hot]) { bands[hot].classList.add("hot"); if (hot !== o.acc) bands[hot].setAttribute("fill", HOT); } box.classList.toggle("hovering", hot >= 0); for (let k = 0; k < bands.length; k++) if (bands[k] && k !== hot && k !== o.acc) bands[k].setAttribute("fill", o.color(k)); }
  function show(ri, clientX, clientY, y, pinned) {
    cur = ri; cross.setAttribute("x1", xs[ri]); cross.setAttribute("x2", xs[ri]); cross.setAttribute("visibility", "visible");
    setHot(y == null ? -1 : bandAt(ri, y));
    showTip(tipHTML(ri, hot, pinned), clientX, clientY, pinned);
  }
  function clear() { cross.setAttribute("visibility", "hidden"); setHot(-1); if (!TIP_PINNED) hideTip(); }
  const local = (e) => { const b = svg.getBoundingClientRect(); return { x: (e.clientX - b.left) * (W / b.width), y: (e.clientY - b.top) * (H / b.height) }; };
  hit.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const p = local(e); show(nearest(p.x), e.clientX, e.clientY, p.y <= m.t + ph ? p.y : null, false); });
  hit.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") clear(); });
  hit.addEventListener("click", (e) => {
    const p = local(e), ri = nearest(p.x), i = p.y <= m.t + ph ? bandAt(ri, p.y) : -1;
    if (e.pointerType === "mouse" || (e.pointerType === "" && e.detail)) { if (i >= 0 && o.onPick) o.onPick(i); return; }
    show(ri, e.clientX, e.clientY, p.y <= m.t + ph ? p.y : null, true);
  });
  box.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End", "Escape", "Enter"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "Escape") { clear(); hideTip(); cur = -1; return; }
    if (e.key === "Enter") { if (cur >= 0 && o.onPick) { const r = rows[cur]; let best = -1; for (let i = 0; i < n; i++) if (best < 0 || r[1 + i] > r[1 + best]) best = i; o.onPick(hot >= 0 ? hot : best); } return; }
    if (cur < 0) cur = e.key === "ArrowLeft" || e.key === "End" ? rows.length - 1 : 0;
    else cur = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, cur + (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1)));
    const b = svg.getBoundingClientRect();
    show(cur, b.left + (xs[cur] * b.width) / W, b.top + m.t * (b.height / H), null, false);
  };
  box.onblur = () => { clear(); hideTip(); cur = -1; };
  return { X, segs: o.segs };
}

// line(container, o): one program's share over generations, on its own scale.
// o: { pts [[gen, fraction]], segs, mode, height, ext (gen or -1), peak {gen, v}, genLabel(g), color }
function line(box, o) {
  box.innerHTML = "";
  const W = Math.max(260, box.clientWidth), H = o.height, small = W < 520;
  const m = { l: small ? 40 : 46, r: 12, t: 14, b: 26 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
  const X = xScale(o.segs, o.mode, m.l, pw);
  const vmax = Math.max(...o.pts.map((p) => p[1]), 0.0001);
  const steps = [0.001, 0.002, 0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25];
  const st = steps.find((s) => vmax / s <= 4) || 0.25, top = Math.min(1, Math.ceil((vmax * 1.12) / st) * st);
  const Y = (v) => m.t + ph * (1 - v / top);
  for (let t = 0; t <= top + 1e-9; t += st) {
    const y = Y(t);
    el("line", { x1: m.l, x2: m.l + pw, y1: y, y2: y, stroke: t === 0 ? "#1d1b17" : "#ddd3c1", "stroke-width": 1 }, svg);
    const tx = el("text", { x: m.l - 7, y: y + 3.5, "text-anchor": "end", class: "ax" }, svg); tx.textContent = +(t * 100).toFixed(2) + "%";
  }
  for (const t of xTicks(o.segs, o.mode, X, small ? 40 : 44, m.l, m.l + pw)) {
    const tx = el("text", { x: t.x, y: m.t + ph + 17, "text-anchor": t.anchor, class: t.strong ? "ax-t" : "ax" }, svg);
    tx.textContent = fmt(t.g);
  }
  const P = o.pts.map(([gg, v]) => [X(gg), Y(v)]);
  const dl = P.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  el("path", { d: dl + "L" + P[P.length - 1][0].toFixed(1) + " " + Y(0) + "L" + P[0][0].toFixed(1) + " " + Y(0) + "Z", fill: o.color, "fill-opacity": 0.14 }, svg);
  el("path", { d: dl, fill: "none", stroke: o.color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
  const dot = (gg, v, label, anchor = "start", dy = -9) => {
    const x = X(gg), y = Y(v);
    el("circle", { cx: x, cy: y, r: 4.5, fill: o.color, stroke: "#f4efe4", "stroke-width": 2 }, svg);
    if (label) { const t = el("text", { x: Math.max(m.l + 2, Math.min(x + (anchor === "end" ? -2 : 2), m.l + pw - 2)), y: Math.max(m.t + 10, y + dy), "text-anchor": anchor, class: "blab" }, svg); t.textContent = label; }
  };
  const first = o.pts[0], lastP = o.pts[o.pts.length - 1];
  if (o.peak && o.peak.v > first[1] * 1.0005 && o.peak.gen !== lastP[0] && o.peak.gen !== first[0]) dot(o.peak.gen, o.peak.v, "peak " + pct(o.peak.v) + ", gen " + fmt(o.peak.gen), X(o.peak.gen) > m.l + pw * 0.6 ? "end" : "start");
  dot(first[0], first[1], X(lastP[0]) - X(first[0]) > 140 ? pct(first[1]) + " at entry" : "", "start");
  if (o.ext >= 0) {
    const x = X(o.ext);
    el("line", { x1: x, x2: x, y1: m.t, y2: Y(0), stroke: "#1d1b17", "stroke-width": 1.5, "stroke-dasharray": "6 4" }, svg);
    const t = el("text", { x: x + (x > m.l + pw * 0.7 ? -6 : 6), y: m.t + 12, "text-anchor": x > m.l + pw * 0.7 ? "end" : "start", class: "blab" }, svg); t.textContent = "extinct, gen " + fmt(o.ext);
  } else dot(lastP[0], lastP[1], pct(lastP[1]) + (o.endLabel ? " " + o.endLabel : ""), "end", lastP[1] > top * 0.8 ? 18 : -9);
  const cross = el("line", { y1: m.t, y2: m.t + ph, stroke: "#1d1b17", "stroke-width": 1, visibility: "hidden", "pointer-events": "none" }, svg);
  const hit = el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent", style: "touch-action:pan-y" }, svg);
  const xs = P.map((p) => p[0]);
  const near = (x) => { let b = 0; for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - x) < Math.abs(xs[b] - x)) b = k; return b; };
  const sh = (e) => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * (W / b.width), k = near(x); cross.setAttribute("x1", xs[k]); cross.setAttribute("x2", xs[k]); cross.setAttribute("visibility", "visible"); showTip("<h4>" + esc(o.genLabel(o.pts[k][0])) + "</h4><ol><li class=\"hot\"><i style=\"background:" + o.color + "\"></i><span>" + esc(o.name) + "</span><span>" + pctShort(o.pts[k][1]) + "</span></li></ol>", e.clientX, e.clientY, e.pointerType !== "mouse"); };
  hit.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") sh(e); });
  hit.addEventListener("click", sh);
  hit.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { cross.setAttribute("visibility", "hidden"); if (!TIP_PINNED) hideTip(); } });
}

// runChart(container, o): one replay (or several forecast seeds) as lines on the share's own scale,
// square-root time from generation 0 to the run's end (the first generations get the width).
// o: { series [{ name, pts [[gen, fraction]], color, width, key (true: labelled at the right edge) }],
//      height, peak {gen, v, color} | null, ext {gen, name} | null, genLabel(g), tipRows(ri) -> [[name, fraction, color]] }
const TFTC = "#3f6c9a", GREY = "#cfc7b8";
function runChart(box, o) {
  box.innerHTML = "";
  const W = Math.max(260, box.clientWidth), H = o.height, small = W < 520;
  const m = { l: small ? 40 : 46, r: small ? 8 : 12, t: 16, b: 40 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
  const G1 = Math.max(1, ...o.series.map((s) => s.pts.at(-1)[0])), segs = [[0, G1]];
  const mode = o.mode || "runs", X = xScale(segs, mode, m.l, pw);
  const vmax = Math.max(0.0001, ...o.series.flatMap((s) => s.pts.map((p) => p[1])));
  const steps = [0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25];
  const st = steps.find((s) => vmax / s <= 4) || 0.25, top = Math.min(1, Math.ceil((vmax * 1.08) / st) * st);
  const Y = (v) => m.t + ph * (1 - v / top);
  for (let t = 0; t <= top + 1e-9; t += st) {
    const y = Y(t);
    el("line", { x1: m.l, x2: m.l + pw, y1: y, y2: y, stroke: t === 0 ? "#1d1b17" : "#ddd3c1", "stroke-width": 1 }, svg);
    const tx = el("text", { x: m.l - 7, y: y + 3.5, "text-anchor": "end", class: "ax" }, svg); tx.textContent = +(t * 100).toFixed(1) + "%";
  }
  // plain generation numbers under the axis (fewer on narrow charts), and the axis named once below them
  for (const t of xTicks(segs, mode, X, small ? 44 : 48, m.l, m.l + pw)) {
    el("line", { x1: t.x, x2: t.x, y1: m.t + ph, y2: m.t + ph + 4, stroke: "#554d42", "stroke-width": 1 }, svg);
    const tx = el("text", { x: t.x, y: m.t + ph + 17, "text-anchor": t.anchor, class: t.strong ? "ax-t" : "ax" }, svg);
    tx.textContent = fmt(t.g);
  }
  el("text", { x: m.l + pw, y: m.t + ph + 33, "text-anchor": "end", class: "ax" }, svg).textContent = mode === "runs" ? "generation (square-root scale)" : "generation";
  for (const s of o.series) {
    const d = s.pts.map((p, k) => (k ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("");
    el("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width || 1, "stroke-opacity": s.opacity ?? 1, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
  }
  if (o.ext && o.ext.gen >= 0) {
    const x = X(o.ext.gen), right = x < m.l + pw * 0.6;
    el("line", { x1: x, x2: x, y1: m.t, y2: Y(0), stroke: "#1d1b17", "stroke-width": 1.2, "stroke-dasharray": "5 4" }, svg);
    const t = el("text", { x: x + (right ? 5 : -5), y: m.t + ph - 8, "text-anchor": right ? "start" : "end", class: "blab" }, svg); t.textContent = o.ext.name + " extinct, gen " + fmt(o.ext.gen);
  }
  if (o.peak && o.peak.gen > 0) {
    const x = X(o.peak.gen), y = Y(o.peak.v);
    el("circle", { cx: x, cy: y, r: 4, fill: o.peak.color, stroke: "#f4efe4", "stroke-width": 1.5 }, svg);
    if (o.peak.label) { const left = x > m.l + pw * 0.55; const t = el("text", { x: x + (left ? -7 : 7), y: Math.max(m.t + 10, y - 6), "text-anchor": left ? "end" : "start", class: "blab" }, svg); t.textContent = o.peak.label; }
  }
  // the keyed series named at the right edge, at their last value, without overlap
  // (pushed down 16 px apart, then back up from the bottom of the plot when the last ones would fall below it)
  const keyed = o.series.filter((s) => s.key).map((s) => ({ s, y: Y(s.pts.at(-1)[1]) - 5 })).sort((a, b) => a.y - b.y);
  for (let i = 0; i < keyed.length; i++) keyed[i].y = Math.max(keyed[i].y, i ? keyed[i - 1].y + 16 : m.t + 8);
  for (let i = keyed.length - 1; i >= 0; i--) keyed[i].y = Math.min(keyed[i].y, i < keyed.length - 1 ? keyed[i + 1].y - 16 : m.t + ph - 4);
  for (const k of keyed) {
    const y = k.y;
    const t = el("text", { x: m.l + pw - 3, y, "text-anchor": "end", class: "blab" }, svg);
    t.textContent = k.s.name + " " + pctShort(k.s.pts.at(-1)[1]);
    t.setAttribute("style", "fill:" + (k.s.ink || "#1d1b17"));
  }
  const cross = el("line", { y1: m.t, y2: m.t + ph, stroke: "#1d1b17", "stroke-width": 1, visibility: "hidden", "pointer-events": "none" }, svg);
  const hit = el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent", style: "touch-action:pan-y" }, svg);
  const gens = o.series[0].pts.map((p) => p[0]), xs = gens.map(X);
  const near = (x) => { let b = 0; for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - x) < Math.abs(xs[b] - x)) b = k; return b; };
  const sh = (e) => {
    const b = svg.getBoundingClientRect(), k = near((e.clientX - b.left) * (W / b.width));
    cross.setAttribute("x1", xs[k]); cross.setAttribute("x2", xs[k]); cross.setAttribute("visibility", "visible");
    showTip("<h4>" + esc(o.genLabel(gens[k])) + "</h4><ol>" + o.tipRows(k).map(([n, v, c]) => '<li><i style="background:' + c + '"></i><span>' + esc(n) + "</span><span>" + pctShort(v) + "</span></li>").join("") + "</ol>", e.clientX, e.clientY, e.pointerType !== "mouse");
  };
  hit.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") sh(e); });
  hit.addEventListener("click", sh);
  hit.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { cross.setAttribute("visibility", "hidden"); if (!TIP_PINNED) hideTip(); } });
}
// one replay run (ReplayJSON, TrialJSON or a forecast seed's run) in runChart
function drawRun(box, run, height, accName) {
  const u = run.unit || 65535, me = run.programs.length - 1, nm = accName || run.programs[me].name;
  const ser = (k) => run.rows.map((r) => [r[0], r[1 + k] / u]);
  const series = [];
  for (let k = 1; k < me; k++) series.push({ name: run.programs[k].name, pts: ser(k), color: GREY, width: 1 });
  series.push({ name: "Tit for Tat", pts: ser(0), color: TFTC, width: 2, key: true, ink: TFTC });
  const p = run.programs[me];
  series.push({ name: nm, pts: ser(me), color: ACC, width: 3, key: p.extinctGen < 0, ink: "#5c3605" }); // an extinct entry is named at its extinction mark
  runChart(box, { series, height, peak: p.peakGen > 0 && p.peak > p.share ? { gen: p.peakGen, v: p.peak, color: ACC, label: "peak " + pct(p.peak) + ", gen " + fmt(p.peakGen) } : null,
    ext: p.extinctGen >= 0 ? { gen: p.extinctGen, name: nm } : null, genLabel: (g) => "Generation " + fmt(g),
    tipRows: (ri) => {
      const r = run.rows[ri], all = run.programs.map((q, k) => [k === me ? nm : q.name, r[1 + k] / u, k === me ? ACC : k === 0 ? TFTC : GREY, k]).sort((a, b) => b[1] - a[1]);
      const top = all.slice(0, 6); for (const k of [me, 0]) if (!top.some((x) => x[3] === k)) top.push(all.find((x) => x[3] === k));
      return top;
    } });
}

// ---------- the population ----------
function runSegs(st) {
  const end = Math.max(1, st.gen);
  const starts = [0, ...new Set(st.programs.filter((p) => p.startGen > 0 && p.startGen < end).map((p) => p.startGen))].sort((a, b) => a - b);
  return starts.map((s, k) => [s, starts[k + 1] ?? end]);
}
function runEntries(st, segs) {
  return segs.map(([a]) => {
    if (a === 0) return { gen: 0, label: "The fifteen of 1980, equal shares", short: "1980" };
    const ps = st.programs.filter((p) => p.startGen === a && !p.legend);
    const nm = ps.length === 1 ? ps[0].name : ps.length + " programs";
    return { gen: a, label: nm + (ps.length > 1 ? " enter" : " enters"), short: nm };
  });
}
function stackOrder(ids) {
  const ix = ids.map((id, i) => ({ i, p: progById(id) }));
  const alive = ix.filter((x) => x.p && x.p.legend && x.p.extinctGen < 0).sort((a, b) => b.p.share - a.p.share);
  const dead = ix.filter((x) => x.p && x.p.legend && x.p.extinctGen >= 0).sort((a, b) => b.p.extinctGen - a.p.extinctGen);
  const ent = ix.filter((x) => !x.p || !x.p.legend).sort((a, b) => a.i - b.i);
  return [...alive, ...dead, ...ent].map((x) => x.i);
}
function renderPop() {
  const box = $("pop-chart");
  if (!STATE || !HIST) return;
  if (!HIST.rows.length) { box.innerHTML = '<p class="chart-msg"><b>The founding run has not started yet.</b>The ecology realm is deployed, but no generation has been played. The first Play runs the fifteen programs of 1980 from equal shares.</p>'; return; }
  const acc = accentId(), ai = HIST.ids.indexOf(acc), segs = runSegs(STATE);
  const small = box.clientWidth < 560;
  stack(box, {
    ids: HIST.ids, names: HIST.names, rows: HIST.rows, segs, mode: XMODE, height: small ? 430 : Math.max(420, Math.min(560, innerHeight - 405)),
    order: stackOrder(HIST.ids), color: (i) => colorOf(progById(HIST.ids[i])), acc: ai,
    entries: runEntries(STATE, segs),
    ext: STATE.programs.filter((p) => p.extinctGen >= 0).map((p) => ({ i: HIST.ids.indexOf(p.id), gen: p.extinctGen, taker: p.taker })).filter((e) => e.i >= 0),
    genLabel: (g) => "Generation " + fmt(g), onPick: (i) => go(HIST.ids[i]), pickHref: (i) => link(HIST.ids[i]), pickLabel: "Open",
  });
  const p = progById(acc), rec = HIST.every * HIST.stride;
  $("pop-cap").innerHTML = (MOCK ? "<b>Sample data</b> from <code>/mock</code>, not the chain. " : STATE.source ? "The shared population as the chain's claims hold it: " + fmt(STATE.claims.length) + " runs of 1,000 generations on " + CK() + " (claims " + STATE.claims[0] + " to " + STATE.claim + "), each after one more entry joins at 1%. Each run's final state is on chain; this server recomputes every run from the league's stored matches to draw the generations in between, and each recomputed run ends on the state the chain holds. The latest, claim " + STATE.claim + ", is " + claimState(popClaim(STATE), STATE.height) + ". " : "Read from the ecology realm on " + esc(CFG.chain || "onyx-1") + ". ") +
    "Band heights add up to the whole population at each generation (" + fmt(HIST.rows.length) + " records, one every " + fmt(rec) + " generations" + (HIST.stride > 1 ? ", thinned for the page" : "") + "). " +
    (p ? "<b>" + esc(p.name) + "</b>, " + accentWhy(acc) + ", is in amber. " : "") +
    "Red marks under the plot are extinctions (share below one in a million). " +
    (XMODE === "runs" ? "Time: each run (the founding run, then the run after each entry) gets equal width, with square-root time inside it, so the first generations after an entry, where most of the change happens, stay readable." : "Time: linear, every generation the same width.") +
    " Point at the chart, or focus it and use the arrow keys, to read any generation; click a band to open that program.";
}
// a page served from the server's last good copy (every RPC failing, or slow) says how old it is
function asOfNote(...xs) {
  const a = xs.map((x) => x && x.asOf).filter((x) => x && x.live === false).sort((p, q) => (p.at < q.at ? -1 : 1))[0];
  if (!a) return "";
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(a.at)) / 60000));
  return " · <b>as of block " + (a.height ? fmt(a.height) : "?") + "</b>, read " + (mins < 1 ? "under a minute" : mins === 1 ? "1 minute" : fmt(mins) + " minutes") + " ago" + (a.why ? " (the chain's RPCs are not answering now)" : "");
}
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
const word = (n) => WORDS[n] ?? fmt(n);
function renderNow() {
  const el = $("now"); el.classList.remove("down");
  const ps = STATE.programs, n = ps.length, alive = ps.filter((p) => p.extinctGen < 0 && p.benchedGen < 0).length;
  el.innerHTML = '<span class="live" aria-hidden="true"></span><b>Generation ' + fmt(STATE.gen) + "</b>" + (MOCK ? " in sample data" : " on " + esc(CFG.chain || "onyx-1")) + " · " +
    fmt(alive) + " of " + fmt(n) + " programs alive" + (STATE.source ? " · from claim " + STATE.claim + ' on <a href="#claims" class="claims-link">' + CK() + '</a>, ' + claimState(popClaim(STATE), STATE.height) : "") + asOfNote(STATE, HIST) +
    (STATE.left > 0 ? " · " + fmt(STATE.left) + " generations wait for the next Play transaction" : "") +
    (STATE.leagueDone > n ? " · " + (STATE.leagueDone - n) + " finished the league and enter" + (STATE.leagueDone - n > 1 ? "" : "s") + " at the next Play" : "");
  // the headline and the line under it say only what the state from the chain says
  if (!STATE.gen) return;
  const lead = [...ps].sort((a, b) => b.share - a.share)[0];
  const legends = ps.filter((p) => p.legend > 0), deadL = legends.filter((p) => p.extinctGen >= 0);
  const where = MOCK ? "In the sample data" : "On chain";
  // the hero's headline is the noisy world's (loadNoisy); the clean world, charted below, gets the paragraph under it
  let l = "<b>The clean world, charted below, without noise.</b> " + (lead.id === "1980/tft"
    ? where + ", as in Axelrod 1984, " + esc(lead.name) + (STATE.left > 0 ? " holds" : " ends with") + " the largest share. "
    : where + ", " + esc(lead.name) + " holds the largest share at generation " + fmt(STATE.gen) + ". ");
  if (deadL.length) {
    const tk = [...new Set(deadL.map((p) => p.taker))];
    l += cap1(word(deadL.length)) + " of the " + word(legends.length) + " programs of 1980 die out" +
      (tk.length === 1 && tk[0] ? ", and as each one declined, " + esc(nameOf(tk[0])) + " gained the most." : ".");
  } else l += "All " + word(legends.length) + " programs of 1980 are still alive.";
  const ents = ps.filter((p) => !p.legend);
  if (ents.length) {
    const dead = ents.filter((p) => p.extinctGen >= 0).length;
    l += " Since then " + word(ents.length) + " program" + (ents.length > 1 ? "s have" : " has") + " entered; " + (dead ? word(dead) + (dead > 1 ? " have" : " has") + " died out." : "none has died out.");
  }
  $("lede").innerHTML = l + flatLine();
}
// ---------- the noisy world, which the hero leads with ----------
// A second league where every move a program sees of its opponent is misread with probability 1% (Axelrod 1984,
// pp. 182-183, reran his first round with 1% misperception, and Tit for Tat won again), five games per pair; a shared noisy population and each
// entry's own noisy replay of 1980 run on its payoffs. The static text in index.html is true by construction; figures
// appear only from the server's /api/eco/noisy/state and /api/eco/noisy/replays, and nothing breaks when they 404 or 503.
async function loadNoisy() {
  const A = admin(), P = { league: "gno.land/r/" + A + (S2V() ? "/season2/noisy" : "/noisy/league"), ecology: "gno.land/r/" + A + "/noisy/ecology", replay: "gno.land/r/" + A + "/noisy/replay" };
  $("noisy-links").innerHTML = 'On gnoweb: <a href="' + esc(gnoweb(P.league)) + '">the noisy league</a>, <a href="' + esc(gnoweb(P.ecology)) + '">the shared noisy population</a> and <a href="' + esc(gnoweb(P.replay)) + '">each entry\'s noisy replay of 1980</a>.';
  const [st, rp] = MOCK ? [null, null] : await Promise.all([noisyPop().catch(() => null), api("/api/eco/noisy/replays").catch(() => null)]);
  const facts = [];
  const runs = (rp?.entries || []).filter((e) => e && e.done !== false && e.tft && typeof e.tft.share === "number");
  if (runs.length) {
    const dead = runs.filter((e) => e.tft.extinctGen >= 0 || e.tft.share < 1e-6).length;
    if (dead) facts.push("In " + fmt(dead) + " of the " + fmt(runs.length) + " entries' noisy replays of 1980 that have finished, Tit for Tat dies out.");
  }
  if (st?.gen && st.programs?.length) {
    const ps = st.programs, lead = [...ps].sort((a, b) => b.share - a.share)[0];
    const alive = ps.filter((p) => p.extinctGen < 0 && !(p.benchedGen >= 0)).length;
    $("noisy-now").innerHTML = '<span class="live" aria-hidden="true"></span><b>Noisy population, generation ' + fmt(st.gen) + "</b> on " + esc(CFG.chain || "onyx-1") + " · " + fmt(alive) + " of " + fmt(ps.length) + " programs alive" + (st.source ? " · from claim " + st.claim + ' on <a href="#claims" class="claims-link">' + CK() + '</a>, ' + claimState(popClaim(st), st.height) : "");
    facts.push("In the shared noisy population at generation " + fmt(st.gen) + ", " + esc(lead.name) + " holds the largest share, " + pct(lead.share) + ".");
    const ent = ps.filter((p) => !p.legend && p.startGen > 0).sort((a, b) => b.startGen - a.startGen || b.k - a.k)[0];
    if (ent) facts.push("The latest entry, " + esc(ent.name) + ", came in at generation " + fmt(ent.startGen) + " with " + pct(ent.startShare) + (ent.extinctGen >= 0 ? " and died out at generation " + fmt(ent.extinctGen) : ent.benchedGen >= 0 ? " and was benched at generation " + fmt(ent.benchedGen) : "; at generation " + fmt(st.gen) + " it holds " + pct(ent.share)) + ".");
  }
  $("noisy-facts").innerHTML = facts.join(" ");
}
// the shared noisy population (noisy/ecology): every program's share since the founding, each entry from the generation it came in at
const NCOL = ["#b0631c", "#2f7a4d", "#7a4b9c", "#a63a3a", "#4d7a8c", "#8a7a1c"];
// the noisy world's shared population as the chain's claims hold it (GET /api/eco/pop?world=noisy), else noisy/ecology
let NPOPP = null;
function noisyPop() {
  return (NPOPP ||= (async () => {
    const p = await api("/api/eco/pop?world=noisy&stride=3").catch(() => null);
    if (p && p.programs) return p;
    const st = await api("/api/eco/noisy/state");
    const recs = Math.floor(st.gen / (st.every || 10)) + 1, stride = Math.max(1, Math.ceil(recs / 500));
    return { ...st, hist: await api("/api/eco/noisy/history?stride=" + stride) };
  })().finally(() => setTimeout(() => { NPOPP = null; }, 20_000)));
}
async function loadNoisyPop() {
  if (MOCK) return;
  let st, hi;
  try { st = await noisyPop(); hi = st.hist; } catch { return; }
  if (!hi?.rows?.length || !st?.programs?.length) return;
  $("noisy-pop").hidden = false;
  const u = hi.unit || 65535, byId = new Map(st.programs.map((p) => [p.id, p]));
  const ents = st.programs.filter((p) => !p.legend).sort((a, b) => b.peak - a.peak), col = new Map(ents.slice(0, NCOL.length).map((p, k) => [p.id, NCOL[k]]));
  const draw = () => {
    const series = [];
    hi.ids.forEach((id, k) => {
      const p = byId.get(id) || {}, tft = id === "1980/tft", c = tft ? TFTC : col.get(id) || (p.legend ? GREY : "#e3c79c");
      const pts = hi.rows.filter((r) => !(p.startGen > 0) || r[0] >= p.startGen).map((r) => [r[0], r[1 + k] / u]);
      if (pts.length) series.push({ name: p.name || id, pts, color: c, width: tft ? 2 : col.has(id) ? 2.5 : 1, key: (tft || col.has(id)) && pts.at(-1)[1] > 0.02, ink: c === GREY ? "#1d1b17" : c, z: tft || col.has(id) ? 1 : 0 });
    });
    series.sort((a, b) => a.z - b.z);
    // runChart reads the generations of its tooltip from the first series: one that covers the whole run
    series.unshift(...series.splice(series.findIndex((s) => s.pts[0][0] === 0 && s.pts.length === hi.rows.length), 1));
    runChart($("npop-chart"), { series, mode: "lin", height: innerWidth < 640 ? 300 : 380, genLabel: (g) => "Generation " + fmt(g),
      tipRows: (ri) => { const r = hi.rows[ri]; return hi.ids.map((id, k) => [byId.get(id)?.name || id, r[1 + k] / u, col.get(id) || (id === "1980/tft" ? TFTC : GREY)]).sort((a, b) => b[1] - a[1]).slice(0, 7); } });
  };
  draw(); REDRAW.npop = draw;
  const entered = st.programs.filter((p) => !p.legend && p.startGen > 0).sort((a, b) => a.startGen - b.startGen);
  const fate = (p) => p.extinctGen >= 0 ? "extinct at " + fmt(p.extinctGen) : p.benchedGen >= 0 ? (p.retired ? "retired" : "benched") : pct(p.share) + " at " + fmt(st.gen);
  $("npop-cap").innerHTML = (st.source ? "The noisy world's shared population as the chain's claims hold it: " + fmt(st.claims.length) + " runs of 1,000 generations on " + CK() + " (claims " + st.claims[0] + " to " + st.claim + "), generation " + fmt(st.gen) + "; the latest is " + claimState(popClaim(st), st.height) + ". This server recomputes each run from the noisy league's stored matches to draw the generations in between (one point every " + fmt(hi.every * hi.stride) + "), and each ends on the state the chain holds. One population for everyone: it starts as the fifteen programs of 1980 at equal shares, and each entry joins it at 1% when the noisy league has played its matches, then 1,000 more generations run."
      : "Read from noisy/ecology on " + esc(CFG.chain || "onyx-1") + ", generation " + fmt(st.gen) + asOfNote(st, hi) + ". One population for everyone: it starts as the fifteen programs of 1980 at equal shares, and each entry joins it at 1% of the population when the noisy league has played its matches, then the realm runs 1,000 more generations.") +
    " The shares move on the noisy league's payoffs (five games per pair, 1% of moves misread). Tit for Tat in blue, the entries that reached the largest shares in colour, the other programs in grey. Entries in order: " +
    entered.map((p) => '<a href="' + esc(st.source ? link(p.id) : gnoweb(st.ecology || "gno.land/r/" + admin() + "/noisy/ecology") + ":prog/" + p.id) + '"' + (st.source ? ' data-p="' + esc(p.id) + '"' : "") + ">" + esc(p.name) + "</a> (gen " + fmt(p.startGen) + ", peak " + pct(p.peak) + ", " + fate(p) + ")").join("; ") + ". " +
    (st.programs.find((p) => p.id === "1980/tft")?.extinctGen >= 0 ? "Tit for Tat died out at generation " + fmt(st.programs.find((p) => p.id === "1980/tft").extinctGen) + ". " : "") +
    (st.source ? '<a href="' + esc(gnoweb("gno.land/r/" + admin() + "/" + CK() + "")) + '">The claims on gnoweb</a>, listed by ' + CK() + '\'s own <code>Render</code>.' : '<a href="' + esc(gnoweb(st.ecology || "gno.land/r/" + admin() + "/noisy/ecology")) + '">The realm draws the same population on gnoweb</a>.');
}

// why the shares stand still (or not), from the realm's payoff matrix (points per move) and the shares now:
// a share grows only while its program scores more per move against the population than the average does
let MATRIX = null;
function flatLine() {
  if (!STATE?.gen || !MATRIX?.pay) return "";
  const ids = MATRIX.ids, one = MATRIX.payOne || 1048576;
  const alive = STATE.programs.filter((p) => p.share > 0 && ids.includes(p.id));
  if (alive.length < 2) return "";
  const tot = alive.reduce((a, p) => a + p.share, 0), ix = alive.map((p) => ids.indexOf(p.id));
  const f = ix.map((i) => ix.reduce((x, j, k) => x + (alive[k].share / tot) * (MATRIX.pay[i][j] / one), 0));
  const avg = f.reduce((x, v, k) => x + (alive[k].share / tot) * v, 0), dev = Math.max(...f.map((v) => Math.abs(v - avg)));
  const ents = alive.filter((p) => !p.legend), g = "At generation " + fmt(STATE.gen) + " ";
  if (dev < 0.005) return " " + g + (alive.length === 2 ? "both" : "all " + word(alive.length)) + " programs alive score " + avg.toFixed(3) + " points per move against the population as it is, " + (dev < 0.0005 ? "exactly" : "within 0.005 of") + " the average. A share grows only while its program scores above the average, so the shares stand still" + (ents.length ? ", and the entries still alive keep about the 1% they came in with" : "") + '. <a href="#replays">The replays of 1980</a> start every entry at 1/16 among all fifteen, the exploiters included, where how it plays still moves its share.';
  const best = f.indexOf(Math.max(...f));
  return " " + g + esc(alive[best].name) + " scores the most per move against the population as it is (" + f[best].toFixed(3) + ", the average is " + avg.toFixed(3) + "), so its share grows fastest; a share grows only while its program scores above the average.";
}
function renderEvents() {
  const ps = STATE.programs, acc = accentId();
  const a = (p) => '<a href="' + esc(link(p.id)) + '" data-p="' + esc(p.id) + '">' + esc(p.name) + "</a>";
  const sw = (p) => '<span class="swatch" style="background:' + (p.id === acc ? ACC : colorOf(p)) + '" aria-hidden="true"></span>';
  const lead = [...ps].filter((p) => p.share > 0).sort((x, y) => y.share - x.share).slice(0, 5);
  const dead = ps.filter((p) => p.extinctGen >= 0).sort((x, y) => x.extinctGen - y.extinctGen);
  const ents = ps.filter((p) => !p.legend).sort((x, y) => y.startGen - x.startGen || y.k - x.k);
  const takers = {}; for (const p of dead) if (p.taker) takers[p.taker] = (takers[p.taker] || 0) + 1;
  const tk = Object.entries(takers).sort((x, y) => y[1] - x[1]);
  let h = '<div class="ev"><h3>Leading at generation ' + fmt(STATE.gen) + "</h3><ol>" + lead.map((p) => '<li class="' + (p.id === acc ? "acc" : "") + '"><span>' + sw(p) + a(p) + '</span><span class="num">' + pct(p.share) + "</span></li>").join("") + "</ol></div>";
  h += '<div class="ev"><h3>Extinct (' + dead.length + ")" + (tk.length ? ", and who gained most as each declined" : "") + "</h3>";
  h += dead.length ? "<ol>" + dead.map((p) => '<li class="' + (p.id === acc ? "acc" : "") + '"><span>' + a(p) + '</span><span class="num">gen ' + fmt(p.extinctGen) + (p.taker ? " · " + esc(nameOf(p.taker)) : "") + "</span></li>").join("") + "</ol>" : "<p>No program has died out yet.</p>";
  h += "</div>";
  h += '<div class="ev"><h3>Entered since 1980 (' + ents.length + ")</h3>";
  h += ents.length ? "<ol>" + ents.slice(0, 6).map((p) => '<li class="' + (p.id === acc ? "acc" : "") + '"><span>' + sw(p) + a(p) + (p.ours ? '<span class="tag">' + oursLabel(p) + "</span>" : "") + (p.id === mineId() ? '<span class="tag acc">yours</span>' : "") + '</span><span class="num">' + (p.extinctGen >= 0 ? "died gen " + fmt(p.extinctGen) : pct(p.share) + " at gen " + fmt(STATE.gen)) + "</span></li>").join("") + "</ol>" : '<p>None yet. <a href="#release">Release the first.</a></p>';
  h += "</div>";
  $("events").innerHTML = h;
  // the table view: every program, the same numbers
  const rows = [...ps].sort((x, y) => (x.extinctGen >= 0) - (y.extinctGen >= 0) || y.share - x.share || y.extinctGen - x.extinctGen);
  let t = '<caption class="sr">Every program in the population</caption><thead><tr><th>Program</th><th class="n">Entered at gen</th><th class="n hide-s">Start share</th><th class="n">Peak (gen)</th><th class="n">Share at gen ' + fmt(STATE.gen) + '</th><th class="n">Extinct at gen</th><th class="hide-s">Gained most as it declined</th></tr></thead><tbody>';
  for (const p of rows) t += '<tr class="' + (p.id === acc ? "acc" : "") + '"><td>' + a(p) + '<span class="who">' + (p.legend ? "1980, " + esc(BY[p.legend] || "") : "by " + esc(short(p.author)) + (p.ours ? ", " + oursLabel(p) : "")) + '</span></td><td class="n">' + fmt(p.startGen) + '</td><td class="n hide-s">' + pct(p.startShare) + '</td><td class="n">' + pct(p.peak) + " (" + fmt(p.peakGen) + ')</td><td class="n">' + pct(p.share) + '</td><td class="n">' + (p.extinctGen >= 0 ? fmt(p.extinctGen) : p.benchedGen >= 0 ? "benched " + fmt(p.benchedGen) : "alive") + '</td><td class="hide-s' + (p.taker ? "" : " dead") + '">' + (p.taker ? esc(nameOf(p.taker)) : "") + "</td></tr>";
  $("pop-table").innerHTML = t + "</tbody>";
}
function popDown(e) {
  const box = $("pop-chart");
  box.innerHTML = '<p class="chart-msg"><b>The population is not answering right now.</b>' + esc(cap1(e.message)) + '. Nothing on this page is filled in without it. <button type="button" class="quiet" id="pop-retry">Try again</button></p>';
  $("pop-retry").onclick = () => loadPop();
  const n = $("now"); n.classList.add("down"); n.innerHTML = '<span class="live" aria-hidden="true"></span>Could not read the population from the chain.';
  $("lede").textContent = "";
  $("pop-cap").textContent = ""; $("events").innerHTML = "";
}
const cap1 = (s) => String(s || "").replace(/^./, (c) => c.toUpperCase()).replace(/\.$/, "");
// The population on this page is the shared population as the chain's claims hold it (checked/ecology, GET
// /api/eco/pop): the same run as the sidebar and the program pages. ecology/v1 (the realm that ran it with
// Play transactions until 11 December) is read only when the claims cannot be.
let POPP = null;
function loadPop() {
  POPP = (async () => {
    try {
      let st, hi, mx;
      const p = MOCK ? null : await api("/api/eco/pop?world=clean&stride=2").catch(() => null);
      if (p && p.programs) { st = p; hi = p.hist; mx = p.matrix; }
      else {
        st = await api("/api/eco/state");
        const recs = Math.floor(st.gen / (st.every || 10)) + 1, stride = Math.max(1, Math.ceil(recs / 700));
        [hi, mx] = await Promise.all([api("/api/eco/history?stride=" + stride), api("/api/eco/matrix").catch(() => null)]);
      }
      STATE = st; HIST = hi; MATRIX = mx;
      renderNow(); renderPop(); renderEvents(); renderLinks();
    } catch (e) { popDown(e); }
  })();
  return POPP;
}
// a claim's standing in words: who posted it, and whether it can still be challenged
function claimState(c, height) {
  if (!c) return "";
  const by = c.poster ? " by this app's server key (" + short(c.poster) + ")" : "";
  if (c.status === "struck") return "struck at block " + fmt(c.struckAt) + " after a challenge";
  if (c.status === "void") return "void: built on a struck claim";
  if (c.status === "open") return "claimed at block " + fmt(c.posted) + by + ", open to challenge until block " + fmt(c.until) + (height ? " (" + fmt(Math.max(0, c.until - height)) + " blocks left)" : "");
  return "final at block " + fmt(c.until) + (c.checks ? ", challenged " + c.checks + " time" + (c.checks > 1 ? "s" : "") + " and held" : ", unchallenged") + " (claimed at block " + fmt(c.posted) + by + ")";
}
const popClaim = (st) => (st && st.source ? { id: st.claim, status: st.status, posted: st.posted, until: st.until, poster: (st.poster || "") } : null);

// ---------- one program: ?p=<id> ----------
let PROG_ID = "";
async function renderProgram(id) {
  const sec = $("prog");
  sec.hidden = false; $("hero").hidden = $("first").hidden = true; PROG_ID = id;
  renderReplay(id);
  progNext(id);
  $("prog-name").textContent = nameOf(id) === id ? id.split("/").pop() : nameOf(id);
  $("prog-verdict").textContent = "Reading its curve from the chain…";
  $("prog-facts").innerHTML = ""; $("prog-links").innerHTML = ""; $("prog-league").textContent = ""; $("prog-chart").innerHTML = ""; $("prog-cap").textContent = "";
  let d;
  // in the shared population of the claims (the same run as the chart and the sidebar): its curve from there
  if (POPP) await POPP.catch(() => {});
  if (PROG_ID !== id) return;
  const pp = STATE?.source && HIST ? STATE.programs.find((q) => q.id === id) : null;
  if (pp) d = { program: pp, unit: HIST.unit, curve: HIST.rows.map((r) => [r[0], r[1 + HIST.ids.indexOf(id)]]), page: CLAIMS?.page || gnoweb("gno.land/r/" + admin() + "/" + CK() + ""), claims: true };
  else try { d = await api("/api/eco/program?id=" + encodeURIComponent(id)); if (PROG_ID !== id) return; }
  catch (e) {
    if (PROG_ID !== id) return;
    let msg = cap1(e.message) + ".";
    if (e.code === 404 && !MOCK) {
      const w = await api("/api/eco/where?path=" + encodeURIComponent(id)).catch(() => null);
      if (PROG_ID !== id) return;
      if (w?.claims && (w.claims.clean || w.claims.noisy || w.claims.list.length)) { renderClaimProgram(id, w); return; }
      if (w?.league && !w.league.benched && w.league.queued == null && w.league.joined) msg = "It has played all its league matches; its replay and its population run are posted as claims on " + CK() + " within a minute or two. This page shows them once they land.";
      else if (w?.league) msg = w.league.benched ? "The league benched this program" + (w.league.why ? ": " + w.league.why : "") + ". It never entered the population." : w.league.queued != null ? "It is in the league's queue" + (w.league.played != null ? ", " + w.league.played + " of " + w.league.of + " matches played" : "") + ". It enters the population when the league has played all its matches and the ecology's next Play runs." : msg;
      else if (w?.replacedBy) msg = "This release entered the leagues as a rule table instead, through " + w.replacedBy.slot + " (\u201c" + (w.replacedBy.name || "") + "\u201d, block " + fmt(w.replacedBy.entered) + "), because Onyx's package approval was down. Its realm here stays deployed but does not enter, so the program is not in the leagues twice; the table's own page is under its slot's path.";
      else if (w?.pending) msg = "Its release is still running on this server: " + (w.pending.step === "live" ? "the package is deployed and waits for Onyx's code approvers to enable it. " + approverLine(w.pending.approver, w.pending.since) + " " : "step " + (w.pending.step || "next") + ". ") + "The server enters it by itself as soon as Onyx enables it; this page shows it once it has played.";
      else if (w) msg = "No program with this id has entered the league or the population. The link may be mistyped.";
    }
    $("prog-verdict").textContent = msg;
    document.title = "Arena of Realms: " + id;
    return;
  }
  const p = d.program, unit = d.unit || 65535, now = Math.max(STATE?.gen ?? 0, d.curve.at(-1)?.[0] ?? p.startGen);
  $("prog-name").textContent = p.name;
  renderShare(id, p.name);
  document.title = p.name + ": " + (p.extinctGen >= 0 ? "extinct at generation " + fmt(p.extinctGen) : pct(p.share) + " of the population at generation " + fmt(now)) + " · Arena of Realms";
  const after = (g) => fmt(g - p.startGen);
  let v = p.legend ? "<b>" + esc(p.name) + "</b> was one of the fifteen programs of 1980 (" + esc(BY[p.legend] || "") + ") and started the founding run with " + pct(p.startShare) + " of the population. "
    : "<b>" + esc(p.name) + "</b>" + (p.ours ? ", a " + oursLabel(p) + "," : "") + " entered at generation " + fmt(p.startGen) + " with " + pct(p.startShare) + " of the population. ";
  if (p.extinctGen >= 0) v += "It died out at generation " + fmt(p.extinctGen) + (p.legend ? "" : ", " + after(p.extinctGen) + " generations later") + "." + (p.taker ? " The program that gained most as it declined: <b>" + esc(nameOf(p.taker)) + "</b>." : "");
  else if (p.benchedGen >= 0) v += p.retired ? "It retired from the league's field and left the shared population at generation " + fmt(p.benchedGen) + " (season 2 keeps 45 entries in the field; the field's newest 10 never retire)." : "The league benched it at generation " + fmt(p.benchedGen) + ".";
  else v += "At generation " + fmt(now) + " it holds <b>" + pct(p.share) + "</b>" + (p.peak > p.share * 1.002 ? ", down from a peak of " + pct(p.peak) + " at generation " + fmt(p.peakGen) : p.share > p.startShare * 1.002 ? ", its highest yet" : "") + ".";
  const ts = TABLESTATE?.slots?.find((x) => x.path === id && x.table);
  if (ts) v += " It entered at block " + fmt(ts.entered) + " as a rule table, because Onyx's package approval was down; it stays a rule table (table <code>" + esc(ts.table) + "</code>, in the slot realm " + esc(ts.path) + ").";
  $("prog-verdict").innerHTML = v;
  // the same program in the noisy world's shared population (its claims), when it is there
  if (d.claims) noisyPop().then((np) => {
    const q = np?.source && PROG_ID === id ? np.programs.find((x) => x.id === id) : null;
    if (!q) return;
    $("prog-verdict").innerHTML += " In the noisy world's shared population (1% of moves misread, claim " + np.claim + "), " + (q.extinctGen >= 0 ? "it died out at generation " + fmt(q.extinctGen) : "it holds <b>" + pct(q.share) + "</b> at generation " + fmt(np.gen)) + (q.peak > q.share * 1.002 ? ", after a peak of " + pct(q.peak) + " at generation " + fmt(q.peakGen) : "") + ".";
  }).catch(() => {});
  // the record at the entry generation was taken before the entry: the share at entry is startShare
  const pts = d.curve.filter(([g]) => g >= p.startGen).map(([g, u]) => [g, u / unit]);
  if (pts.length && pts[0][0] === p.startGen && !pts[0][1] && p.startShare > 0) pts[0][1] = p.startShare;
  if (!pts.length) pts.push([p.startGen, p.startShare]);
  const end = pts.at(-1)[0], segs = [[p.startGen, Math.max(end, p.startGen + 1)]];
  const color = ACC;
  const draw = () => line($("prog-chart"), { pts, segs, mode: end - p.startGen > 60 ? "runs" : "lin", height: innerWidth < 640 ? 240 : 300, ext: p.extinctGen, peak: { gen: p.peakGen, v: p.peak }, color, name: p.name,
    genLabel: (g) => "Generation " + fmt(g) + (p.startGen ? " (" + after(g) + " after entry)" : "") });
  draw(); REDRAW.prog = draw;
  $("prog-cap").innerHTML = (MOCK ? "<b>Sample data</b>, not the chain. " : d.claims ? "From the shared population's claims on " + CK() + ", the same run as the chart on the home page: generation " + fmt(now) + " is claim " + STATE.claim + ", " + claimState(popClaim(STATE), STATE.height) + ". " : "On chain: read from the ecology realm (<code>ProgJSON</code>). ") + "Its share of the whole population since it entered, one point every " + fmt(d.claims ? HIST.every * HIST.stride : STATE?.every || 10) + " generations" + (end - p.startGen > 60 ? "; square-root time, so the first generations get more width" : "") + ".";
  if (!p.legend && p.extinctGen < 0) $("prog-cap").innerHTML += flatNote(p, pts);
  const row = (k, val, sub) => "<dt>" + k + "</dt><dd>" + val + (sub ? "<small>" + sub + "</small>" : "") + "</dd>";
  $("prog-facts").innerHTML =
    row("Entered", "generation " + fmt(p.startGen), p.enteredHeight ? "the league joined it at block " + fmt(p.enteredHeight) : "") +
    row("Share at entry", pct(p.startShare)) +
    row("Peak", pct(p.peak), "generation " + fmt(p.peakGen)) +
    (p.extinctGen >= 0 ? row("Extinct", "generation " + fmt(p.extinctGen), p.taker ? "gained most: " + esc(nameOf(p.taker)) : "") : row("Share now", pct(p.share), "generation " + fmt(now))) +
    row(p.legend ? "Entrant" : "Author", p.legend ? "1980" : '<span title="' + esc(p.author) + '">' + esc(short(p.author)) + "</span>", p.legend ? esc(BY[p.legend] || "") : p.ours ? oursLabel(p) : "");
  $("prog-links").innerHTML = (d.claims ? '<a href="' + esc(d.page) + '">The claims on gnoweb</a>, drawn by ' + CK() + '\'s own <code>Render</code>. <a href="' : '<a href="' + esc(d.page) + '">Its page on gnoweb</a>, drawn by the ecology realm\'s own <code>Render</code>. <a href="') + esc(sourceURL(p)) + '">' + (p.legend ? "The 1980 programs' source" : "Its realm and source") + "</a>.";
  const lg = await leagueData().catch(() => null);
  if (PROG_ID !== id) return;
  const s = lg?.standings.find((x) => x.id === p.id);
  $("prog-league").innerHTML = s ? 'In <a href="#league">the league</a>: <b>' + ord(s.place) + " of " + lg.standings.length + "</b>, " + (s.score / s.moves).toFixed(3) + " points per move (" + fmt(s.score) + " points in " + fmt(s.moves) + " moves, " + s.games + " matches)." : "";
}
// an entry that joined after 11 December 2026: its runs are claims on checked/ecology (no ecology/v1 record)
function renderClaimProgram(id, w) {
  const c = w.claims, nm = $("prog-name").textContent || id.split("/").pop();
  renderShare(id, nm);
  document.title = nm + ": " + (c.clean ? pct(+c.clean.share) + " of the population at generation " + fmt(c.clean.gen) : "its claims") + " · Arena of Realms";
  const claimLink = (x) => '<a href="' + esc(c.page) + '" title="' + CK() + ' on gnoweb lists every claim with its status">claim ' + x.id + "</a>";
  const what = (x) => (x.world === "noisy" ? "noisy world, " : "") + (x.kind === "replay" ? "its replay of 1980" : "the shared population's run it joined") + ", " + esc(x.status) + (x.status === "open" && x.until ? " until block " + fmt(x.until) : "");
  const world = (x, label) => x ? "<b>" + label + "</b>: " + (x.extinctGen >= 0 ? "died out at generation " + fmt(x.extinctGen) : "holds <b>" + pct(+x.share) + "</b> of the population at generation " + fmt(x.gen)) + (+x.peak > +x.share * 1.002 ? " (peak " + pct(+x.peak) + " at generation " + fmt(x.peakGen) + ")" : "") + ", from claim " + x.claim + " (" + esc(x.status) + ")." : "";
  $("prog-verdict").innerHTML = "<b>" + esc(nm) + "</b> joined the shared population after 11 December 2026, when its runs became claims on " + CK() + ": the server runs the replicator and posts the result, and anyone can challenge any interval of it, which the chain then recomputes in a transaction (p/claimcheck). " +
    [world(c.noisy, "Noisy world"), world(c.clean, "Clean world")].filter(Boolean).join(" ") +
    (w.table ? " <br>It entered at block " + fmt(w.table.entered) + " as a <b>rule table</b>, because Onyx's package approval was down; it stays a rule table. " + w.table.reading.map(esc).join(" ") + " (table <code>" + esc(w.table.table) + "</code>)" : "");
  $("prog-facts").innerHTML = c.list.length ? "<dt>Its claims</dt><dd>" + c.list.map((x) => claimLink(x) + " <small>" + what(x) + "</small>").join("<br>") + "</dd>" : "";
  $("prog-cap").innerHTML = "Read from " + CK() + "'s claims (each claim's final state is on chain; the generations in between are this server's run of the same arithmetic, which the chain recomputes for any interval on challenge). " + '<a href="#claims">The claims table</a>.';
  $("prog-links").innerHTML = '<a href="' + esc(sourceURL({ id })) + '">Its realm and source</a>.';
}
// What next, at the top of a program's page: after the visitor's own release, where it stands in both worlds (from
// the release's job, as the chain recorded it), then the things to do: play it, check its claims, share it, write another
function progNext(id) {
  const box = $("prog-next");
  box.hidden = true; box.innerHTML = "";
  if (/^1980\//.test(id)) return;
  let jr = null;
  try { jr = JSON.parse(load("eco:justReleased") || "null"); } catch {}
  const mineNow = jr && jr.path === id && Date.now() - jr.t < 6 * 3600_000;
  const world = (r, label) => { const p = r && (r.program || r); if (!p || p.share == null) return ""; const g = p.gen ?? r.gen; return label + ": " + (p.extinctGen >= 0 ? "died out at generation " + fmt(p.extinctGen) : "<b>" + pct(+p.share) + "</b> of the shared population" + (g > 0 ? " at generation " + fmt(g) : "")); };
  let h = "";
  if (mineNow) {
    const lines = [world(jr.noisy, "Noisy world"), world(jr.clean, "Clean world")].filter(Boolean);
    const reps = [jr.noisyReplay && "noisy world: " + esc(jr.noisyReplay), jr.replay && "clean world: " + esc(jr.replay)].filter(Boolean);
    h += '<h2>Your program is in</h2><p>' + (lines.length ? lines.join(" · ") + "." : "Its results are on the way: this page fills in as the chain records them.") + (reps.length ? " Replay of 1980 with it, " + reps.join("; ") : "") + "</p>";
  }
  h += '<div class="btnrow">' +
    '<a class="btn primary" href="?vs=' + encodeURIComponent(id) + '#game">Play against it</a>' +
    '<button type="button" class="secondary" id="next-check">Check it yourself</button>' +
    '<button type="button" class="secondary" id="next-share">Share it</button>' +
    (mineNow ? '<a class="btn quiet" href="./#release">Write and release another</a>' : "") + "</div>" +
    '<p class="cap" id="next-check-p"></p>';
  box.innerHTML = h; box.hidden = false;
  $("next-share").addEventListener("click", () => { const s = $("prog-share"); s.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" }); $("prog-share-btn").focus(); });
  $("next-check").addEventListener("click", async () => {
    const r = CLAIMS || (await api("/api/eco/claims").catch(() => null));
    const mine = (r?.claims || []).filter((c) => c.entry === id);
    const c = mine.find((x) => x.status === "open" && x.kind === "replay") || mine.find((x) => x.status === "open") || mine.at(-1);
    if (!c) { $("next-check-p").textContent = "This program has no claim yet: its replay and population run are posted within a minute or two of its league matches."; return; }
    const d = $("claims-more-wrap"); if (d) d.open = true;
    $("cy-id").value = String(c.id); $("cy-int").value = String(Math.floor(Math.random() * (c.points - 1))); $("cy-int").placeholder = "Interval (0 to " + (c.points - 2) + ")";
    $("cy-form").scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" }); $("cy-go").focus();
    $("next-check-p").innerHTML = "Claim " + c.id + " (" + esc(claimWhat(c).replace(/<[^>]+>/g, "")) + ") is filled in below with a random interval: press Check it yourself, and the chain re-runs those generations and says whether the claim holds. To check it without this server, run <code>node tools/watch.mjs --id " + c.id + "</code> in a clone of the repository: it reads the claim and its inputs from the chain, recomputes it and says whether every checkpoint matches; add <code>--key</code> and your own gnokey key to challenge it (README, \u201cCheck the claims yourself\u201d).";
  });
}
const REDRAW = {};
// an entry whose share never moves between entries: say why, when the payoffs show it (every program alive, this
// one included, scores 3 points a move against every other: the payoff of mutual cooperation)
function flatNote(p, pts) {
  const vs = pts.map((x) => x[1]), lo = Math.min(...vs), hi = Math.max(...vs);
  if (!(hi - lo < 0.0006) || !MATRIX || !STATE) return "";
  const three = 3 * MATRIX.payOne, alive = STATE.programs.filter((q) => q.extinctGen < 0).map((q) => MATRIX.ids.indexOf(q.id)).filter((i) => i >= 0);
  if (!alive.every((a) => alive.every((b) => MATRIX.pay[a][b] === three))) return "";
  return " <b>Why the line is flat:</b> every program still alive and this one cooperate with each other on every move (3 points a move each way), and a population of mutual cooperators is stationary: equal payoffs leave every share where it is. Its share steps down only when a later entry joins with 1%.";
}
function go(id) {
  history.pushState(null, "", link(id));
  Q = new URLSearchParams(location.search);
  route(true);
}
function route(scroll) {
  const id = Q.get("p");
  if (id) { renderProgram(id); if (scroll) scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); }
  else {
    // back on the population: the program view is emptied, not only hidden, so nothing of it is left on the page
    $("prog").hidden = true; $("hero").hidden = $("first").hidden = false; REDRAW.prog = null; PROG_ID = "";
    for (const id of ["prog-name", "prog-verdict", "prog-facts", "prog-links", "prog-league", "prog-chart", "prog-cap", "prog-replay"]) { const e = $(id); if (e) e.innerHTML = ""; }
    const rp = $("prog-replay-wrap"); if (rp) rp.hidden = true;
    // a challenge link (?r=) keeps the title the server gave it ("Ada beat Tit for Tat 46–41 · Arena of Realms")
    if (!Q.get("r")) document.title = "Arena of Realms: play the prisoner's dilemma against programs on gno.land";
    if (scroll) scrollTo({ top: 0, behavior: "auto" });
  }
  if (STATE) { renderPop(); renderEvents(); }
}
// back and forward: the view follows the address (also when the browser restores the page from its cache)
addEventListener("popstate", () => { Q = new URLSearchParams(location.search); hideTip(); route(false); });
addEventListener("pageshow", (e) => { if (e.persisted) { Q = new URLSearchParams(location.search); route(false); } });
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-p]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); hideTip(); go(a.dataset.p);
});
$("prog-copy").addEventListener("click", async () => {
  const b = $("prog-copy"), u = location.href;
  try { await navigator.clipboard.writeText(u); b.textContent = "Link copied"; } catch { prompt("Copy this link:", u); }
  setTimeout(() => { b.textContent = "Copy the link to this program"; }, 2000);
});

// ---------- writing a program ----------
const TEMPLATES = [
  ["Tit for Tat", "// Cooperate first, then copy the opponent's last move.\nif len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]"],
  ["Tit for Two Tats", "// Forgive one defection; retaliate only after two in a row.\nn := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nreturn C"],
  ["Win-Stay Lose-Shift", "// Repeat the last move if both played the same, else switch.\nn := len(mine)\nif n == 0 {\n\treturn C\n}\nif mine[n-1] == theirs[n-1] {\n\treturn C\n}\nreturn D"],
  ["Generous Tit for Tat", "// Like Tit for Tat, but forgive a defection one time in ten.\nn := len(theirs)\nif n == 0 || theirs[n-1] == C {\n\treturn C\n}\nreturn pd.Choose(r, 0.1)"],
  ["Grudger", "// Cooperate until the opponent defects once, then defect forever.\nif defections(theirs) > 0 {\n\treturn D\n}\nreturn C"],
  ["Always Defect", "// Never cooperate.\nreturn D"],
];
const code = $("code"), gutter = $("gutter"), nameIn = $("name");
const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const load = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
function lines() { const n = code.value.split("\n").length; gutter.textContent = Array.from({ length: Math.max(n, 10) }, (_, i) => i + 1).join("\n"); }
function saveCode() { store("eco:code", code.value); store("eco:name", nameIn.value); store("eco:codeAt", String(Date.now())); }
function pressed(k) { for (const [j, b] of [...$("templates").children].entries()) b.setAttribute("aria-pressed", String(j === k)); }
function showGno(open) { const d = $("gno-wrap"); if (open) d.open = true; const n = code.value.trim() ? code.value.split("\n").length : 0; $("gno-sum").textContent = n ? "The Gno code (" + n + " line" + (n === 1 ? "" : "s") + (nameIn.value ? ", “" + nameIn.value + "”" : "") + "), or start from a known strategy" : "The Gno code, or start from a known strategy"; }
// the words the code in the editor was written from: Forecast and Release write new code first when the words changed
let IDEA_OF_CODE = load("eco:ideaOfCode");
const ideaIsNew = () => { const i = ideaIn.value.trim(); return i.length >= 3 && i !== IDEA_OF_CODE; };
function staleForecast() { $("fc").hidden = true; $("fc-status").hidden = true; REDRAW.fc = null; }
code.addEventListener("input", () => { lines(); saveCode(); pressed(-1); staleForecast(); showMismatch(); IDEA_OF_CODE = ideaIn.value.trim(); store("eco:ideaOfCode", IDEA_OF_CODE); showGno(); });
nameIn.addEventListener("input", saveCode);
code.addEventListener("scroll", () => { gutter.scrollTop = code.scrollTop; });
code.addEventListener("keydown", (e) => { if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); document.execCommand("insertText", false, "\t"); } });
function useTemplate(k) { const [n, body] = TEMPLATES[k]; code.value = body; nameIn.value = n; lines(); saveCode(); pressed(k); ideaIn.value = ""; IDEA_OF_CODE = ""; store("eco:ideaOfCode", ""); showGno(true); staleForecast(); try { localStorage.removeItem("eco:differs"); } catch {} $("mismatch").hidden = true; }
TEMPLATES.forEach(([n], k) => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.setAttribute("aria-pressed", "false"); b.addEventListener("click", () => useTemplate(k)); $("templates").append(b); });
// The editor opens on the visitor's own code from the last 2 hours, else on a neutral starter (not one of the programs above)
const STARTER = ["My strategy", "// Your program. Return C to cooperate or D to defect.\n// mine and theirs are the moves so far; pick a strategy above, ask the AI\n// in plain words, or edit this one. This starter is Tit for Two Tats: it\n// defects only when the opponent defected on both of the last two moves.\nn := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nreturn C"];
{ const saved = load("eco:code"), at = +load("eco:codeAt") || 0;
  if (saved && saved.trim() && Date.now() - at < 2 * 3600_000) { code.value = saved; nameIn.value = load("eco:name") || ""; lines(); pressed(TEMPLATES.findIndex(([, b]) => b === saved)); }
  else { code.value = STARTER[1]; nameIn.value = STARTER[0]; lines(); pressed(-1); } }
showGno();
const say = (id, html, cls = "") => { const o = $(id); o.hidden = false; o.className = "out " + cls; o.innerHTML = html; };

// The writer takes at most 1,000 characters (the server's limit). Nothing is cut: a longer text stays whole in the
// box, the counter turns red, and Write it says how much to shorten, so the program is never written from part of it.
const IDEA_MAX = 1000;
const ideaOver = () => $("idea").value.trim().length > IDEA_MAX;
{
  const idea = $("idea"), cnt = $("ideacount");
  const show = () => { const n = idea.value.trim().length; cnt.textContent = fmt(n) + " of " + fmt(IDEA_MAX) + " characters" + (n > IDEA_MAX ? ": " + fmt(n - IDEA_MAX) + " too many. Shorten it before you press Write it; the server takes at most " + fmt(IDEA_MAX) + "." : ""); cnt.classList.toggle("full", n > IDEA_MAX); };
  idea.addEventListener("input", show);
  show();
}
const ideaIn = $("idea");
ideaIn.addEventListener("input", () => { if (ideaIn.getAttribute("aria-invalid") === "true" && ideaIn.value.trim().length >= 3) { ideaIn.removeAttribute("aria-invalid"); $("askout").hidden = true; } });
// The writer's own note that its code does not do everything the words asked: kept with the code it was about and
// shown next to the Release buttons, so it is read before release (also after a reload, and said so after a hand edit).
const VM_REFUSED = /Gno VM refused|readonly|read-only|tainted|cannot modify|not owned|external realm|unauthorized/i;
function setMismatch(body, text) {
  try { if (text) localStorage.setItem("eco:differs", JSON.stringify({ body, text })); else localStorage.removeItem("eco:differs"); } catch {}
  showMismatch();
}
function showMismatch() {
  const m = $("mismatch");
  let d = null;
  try { d = JSON.parse(load("eco:differs") || "null"); } catch {}
  if (!d || !d.text || !code.value.trim()) { m.hidden = true; return; }
  m.innerHTML = "<b>Before you release: this code does not do everything your words asked.</b> The AI writer's note on the code it wrote" + (d.body === code.value ? "" : " (you have changed the code since)") + ": " + esc(d.text);
  m.hidden = false;
}
$("ask").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const b = $("write"), idea = ideaIn.value.trim();
  if (b.disabled) return;
  if (idea.length < 3) {
    say("askout", idea ? "That is too short to write a program from. Describe the strategy in a few words, then press Write it." : "The box is empty. Type a strategy in plain words first (the grey text in the box is an example), then press Write it. Or start from a known strategy, or write the Gno, below.", "bad");
    ideaIn.setAttribute("aria-invalid", "true"); ideaIn.focus();
    $("askout").scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
    return;
  }
  if (idea.length > IDEA_MAX) {
    say("askout", "The description is " + fmt(idea.length) + " characters; the limit is " + fmt(IDEA_MAX) + ". Keep the rule itself (when to cooperate, when to defect, for how long, what makes it forgive) and leave out the reasons and examples; the counter under the box stops being red at " + fmt(IDEA_MAX) + ". Then press Write it. Nothing was sent.", "bad");
    ideaIn.setAttribute("aria-invalid", "true"); ideaIn.focus();
    return;
  }
  ideaIn.removeAttribute("aria-invalid");
  b.disabled = true; b.textContent = "Writing…"; $("askout").hidden = true;
  try {
    const { job } = await api("/api/write", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea, eco: true }) });
    let j;
    for (;;) { j = await pollJob(job); renderJob(j, $("wprogress")); if (j.done) break; await sleep(700); }
    if (j.error) { $("wprogress").hidden = true; throw new Error(j.error); }
    const res = j.result;
    const differs = res.differs && !/^(none|n\/a|nothing|no|-|—)?\.?$/i.test(res.differs.trim()) ? res.differs.trim() : "";
    code.value = res.body; nameIn.value = res.name; lines(); saveCode(); pressed(-1); staleForecast(); IDEA_OF_CODE = idea; store("eco:ideaOfCode", idea); showGno(true);
    setMismatch(res.body, differs);
    code.classList.remove("fresh"); void code.offsetWidth; code.classList.add("fresh");
    const partsHtml = Array.isArray(res.parts) && res.parts.length ? '<ul class="parts">' + res.parts.map((p) => "<li>“" + esc(p.asked) + "” → " + esc(p.code) + "</li>").join("") + "</ul>" : "";
    if (res.failed) {
      // a write the VM refused (a cheat the code tried) is the answer to the request, not a bug in the code
      if (VM_REFUSED.test(res.failed)) say("askout", esc(res.model) + " wrote “" + esc(res.name) + "” and the check ran it in the Gno VM, which refused what the code tried: " + esc(res.failed) + "\nThe code is in the editor below; the league runs the same VM, so it would refuse it there too.", "bad");
      else say("askout", esc(res.model) + " wrote “" + esc(res.name) + "”, but the check stopped it: " + esc(res.failed) + "\nThe code is in the editor below; you can fix it by hand.", "bad");
      if (differs || partsHtml) $("askout").innerHTML += (differs ? "<br><b>Not exactly what you asked.</b> " + esc(differs) : "") + partsHtml;
      return;
    }
    let h = "<b>" + esc(res.model) + "</b> wrote <b>" + esc(res.name) + "</b> from your words" + (res.attempts > 1 ? ", on its " + ord(res.attempts) + " try" : "") + ". Read it in the Gno code below" + (res.replay ? "; its forecast is under the buttons." : "; the forecast runs now.");
    if (differs) h = "<b>Not exactly what you asked.</b> " + esc(differs) + "<br>" + h;
    if (partsHtml) h += "<br>Each part of your words, and what the code does for it:" + partsHtml;
    say("askout", h, differs ? "warn" : "");
    $("wprogress").hidden = true;
    if (res.replay) { $("fc-status").hidden = true; renderForecast(res, res.ms); } else await forecast();
    if (WRITE_THEN === "enter") { WRITE_THEN = ""; b.disabled = false; $("enter").click(); }
  } catch (e) { say("askout", esc(cap1(e.message)) + ".", "bad"); }
  finally { WRITE_THEN = ""; b.disabled = BUSY; b.textContent = "Write it"; }
});

// ---------- the forecast ----------
// " (line 6, column 8)" for a check error with a line; atLine.rest drops the same "line 6, column 8: " from its text,
// so the line number is said once
const LINE_HEAD = /^line (\d+)(?:, column (\d+))?:\s*/;
function atLine(r) {
  if (!r.line) return "";
  const m = LINE_HEAD.exec(r.error || "");
  return " (line " + r.line + (m && +m[1] === +r.line && m[2] ? ", column " + m[2] : "") + ")";
}
atLine.rest = (r) => { const m = LINE_HEAD.exec(r.error || ""); return r.line && m && +m[1] === +r.line ? (r.error || "").slice(m[0].length) : r.error || ""; };
let FORECASTING = false, WRITE_THEN = "";
async function forecast() {
  if (FORECASTING) return;
  if (!code.value.trim()) { say("fc-status", "The function body is empty: write a strategy, pick a known one, or describe one in plain words.", "bad"); code.focus(); return; }
  FORECASTING = true;
  const b = $("forecast"); b.disabled = true; b.textContent = "Forecasting…";
  $("fc").hidden = true;
  const t0 = Date.now();
  // the server's own pace: its shared processor runs at a fraction of a core after many checks in a row
  let est = "usually a few seconds";
  const tick = () => say("fc-status", "Type-checking, playing the fifteen programs of 1980 with eight forecast seeds, then replaying 1980 on each… " + Math.round((Date.now() - t0) / 1000) + " s (" + est + ")");
  tick(); const iv = setInterval(tick, 1000);
  if (!MOCK) api("/api/eco/pace").then((p) => {
    const rc = p?.recent;
    if (p?.lastOk === false) est = "the last check ran out of time after " + Math.round(p.lastMs / 1000) + " s because the server was busy" + (rc && rc.checks > 1 ? " (" + rc.outOfTime + " of the last " + rc.checks + " did)" : "") + ", so this one may take long too";
    else if (p?.lastMs > 25_000) est = "the last check took " + Math.round(p.lastMs / 1000) + " s: this small server's shared processor slows down after many checks in a row";
    else if (rc?.medianMs) est = "lately about " + Math.round(rc.medianMs / 1000) + " s" + (rc.outOfTime ? "; " + rc.outOfTime + " of the last " + rc.checks + " ran out of time" : "");
  }).catch(() => {});
  try {
    const r = await api("/api/eco/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameIn.value || "My strategy", body: code.value }) });
    clearInterval(iv);
    if (!r.ok && r.stage === "busy") { say("fc-status", "The server was busy: " + esc(r.error) + '<br><button type="button" class="secondary" id="fc-retry" style="margin-top:8px">Try again</button>', "warn"); $("fc-retry").addEventListener("click", forecast); return; }
    if (!r.ok && r.stage === "input" && /^line \d+: /.test(r.error || "")) { const m = /^line (\d+): ([\s\S]*)$/.exec(r.error); r.stage = "compile"; r.line = +m[1]; r.error = m[2]; }
    if (!r.ok) { say("fc-status", (r.stage === "compile" ? "It does not compile" : r.stage === "run" ? "It failed when played" : "The check stopped it") + atLine(r) + ": " + esc(atLine.rest(r)), "bad"); return; }
    $("fc-status").hidden = true;
    renderForecast(r, r.ms);
  } catch (e) { clearInterval(iv); say("fc-status", esc(cap1(e.message)) + ".", "bad"); }
  finally { FORECASTING = false; b.disabled = false; b.textContent = "Forecast it"; }
}
$("forecast").addEventListener("click", () => { if (ideaIsNew()) $("ask").requestSubmit(); else forecast(); });
function renderForecast(res, ms) {
  const R = res && res.replay;
  if (!R) { say("fc-status", "This server's dry run sent no replay forecast.", "bad"); return; }
  const name = R.self || nameIn.value || "Your program", n = R.seeds, med = R.median, u = med.unit || 65535;
  $("fc-verdict").innerHTML = '<span class="tagline">Forecast, off chain, ' + n + " seed" + (n > 1 ? "s" : "") + (MOCK ? ", sample data" : "") + ": nothing was stored</span><b>" + esc(R.headline) + "</b>";
  $("fc-t1").innerHTML = "The median seed: " + esc(name) + " and the 15 programs of 1980 <small>· own scale</small>";
  $("fc-t2").innerHTML = "Its share in each of the " + n + " seeds <small>· Tit for Tat in blue</small>";
  const draw = () => {
    const small = $("fc-line").clientWidth < 520, h = small ? 230 : 270;
    drawRun($("fc-line"), med, h, name);
    const gens = med.rows.map((r) => r[0]);
    const series = [...R.tftCurves.map((c, k) => ({ name: "Tit for Tat, seed " + (k + 1), pts: c.map((v, i) => [gens[i], v / u]), color: TFTC, width: 1, opacity: 0.55 })),
      ...R.curves.map((c, k) => ({ name: name + ", seed " + (k + 1), pts: c.map((v, i) => [gens[i], v / u]), color: ACC, width: 1.6, opacity: 0.8 }))];
    runChart($("fc-stack"), { series, height: h, genLabel: (g) => "Generation " + fmt(g),
      tipRows: (ri) => R.curves.map((c, k) => [name + ", seed " + (k + 1), c[ri] / u, ACC]).sort((a, b) => b[1] - a[1]).concat([["Tit for Tat (median seed)", med.rows[ri][1] / u, TFTC]]) });
  };
  $("fc").hidden = false; draw(); REDRAW.fc = draw;
  $("fc-cap").innerHTML = "The replay that ecology/v2 runs on chain for every entry, run here off chain: the 15 programs of 1980 and " + esc(name) + " start at 1/16 each and " + fmt(R.gens) + " generations of Axelrod's rule run, with the 1980 programs' payoffs from the league's stored matches" + (MOCK ? " (sample data)" : " read from the chain") + " and yours from " + n + " forecast seeds (match lengths and random moves). " +
    "The " + n + " forecast seeds depend only on your code, so the same code gets the same forecast while the league stays as it is. Each match's length and moves also depend on the place your program would take in the league, which moves by one with every new entry, so after someone enters the same code can give a slightly different range. The league draws its real seed after entry, so the chain's run can land anywhere in this range, or outside it. The arithmetic is an exact port of the realm's integers (<code>tools/replay.mjs</code>; <code>tools/ecodry-check.mjs</code> compares it byte for byte with the realm's own <code>TrialJSON</code>)." + (ms ? " Took " + (ms / 1000).toFixed(1) + " s." : "");
  $("fc-why").innerHTML = R.why ? "<b>Why a league place and a share differ</b> (the median seed). " + esc(R.why.text) : "";
  const ms_ = R.matches || [], vs = ms_.filter((m) => m.k < 15);
  const won = vs.filter((m) => m.mine > m.theirs).length, lost = vs.filter((m) => m.mine < m.theirs).length;
  $("fc-matches-sum").textContent = "Its matches in the median seed, against the 15 programs of 1980: outscored " + won + ", tied " + (vs.length - won - lost) + ", outscored by " + lost;
  $("fc-matches").innerHTML = '<caption class="sr">Forecast matches</caption><thead><tr><th>Against</th><th class="n">Its points</th><th class="n">Theirs</th><th class="n">Moves</th><th class="n hide-s">Its points per move</th></tr></thead><tbody>' +
    [...vs].sort((a, b) => (b.mine - b.theirs) - (a.mine - a.theirs)).map((m) => "<tr><td>" + esc(m.name) + '</td><td class="n">' + fmt(m.mine) + '</td><td class="n">' + fmt(m.theirs) + '</td><td class="n">' + fmt(m.moves) + '</td><td class="n hide-s">' + (m.mine / m.moves).toFixed(3) + "</td></tr>").join("") +
    ms_.filter((m) => m.k === 15 && m.moves).map((m) => '<tr><td>itself</td><td class="n">' + fmt(m.mine) + '</td><td class="n"></td><td class="n">' + fmt(m.moves) + '</td><td class="n hide-s">' + (m.mine / m.moves).toFixed(3) + "</td></tr>").join("") + "</tbody>";
  renderNoisyForecast(res, name);
}
// the same forecast in the noisy world: five games per pair, 1% of the moves each side sees misread
function renderNoisyForecast(res, name) {
  const N = res && res.noisy && res.noisy.replay, box = $("fc-noisy");
  REDRAW.fcn = null;
  if (!N) { box.hidden = true; return; }
  const n = N.seeds, med = N.median, u = med.unit || 65535;
  $("fc-n-verdict").innerHTML = '<span class="tagline">The same program in the noisy world, off chain, ' + n + " seeds: 1% of moves misread, 5 games per pair</span><b>" + esc(N.headline) + "</b>";
  $("fc-n-t").innerHTML = "Its share in each of the " + n + " noisy seeds <small>· Tit for Tat in blue</small>";
  const draw = () => {
    const h = $("fc-n-stack").clientWidth < 520 ? 230 : 270, gens = med.rows.map((r) => r[0]);
    const series = [...N.tftCurves.map((c, k) => ({ name: "Tit for Tat, seed " + (k + 1), pts: c.map((v, i) => [gens[i], v / u]), color: TFTC, width: 1, opacity: 0.55 })),
      ...N.curves.map((c, k) => ({ name: name + ", seed " + (k + 1), pts: c.map((v, i) => [gens[i], v / u]), color: ACC, width: 1.6, opacity: 0.8 }))];
    runChart($("fc-n-stack"), { series, height: h, genLabel: (g) => "Generation " + fmt(g),
      tipRows: (ri) => N.curves.map((c, k) => [name + ", seed " + (k + 1), c[ri] / u, ACC]).sort((a, b) => b[1] - a[1]).concat([["Tit for Tat (median seed)", med.rows[ri][1] / u, TFTC]]) });
  };
  box.hidden = false; draw(); REDRAW.fcn = draw;
  const wide = N.share[1] - N.share[0] > 0.2;
  $("fc-n-cap").innerHTML = "The replay that noisy/replay runs on chain for every entry, run here off chain with the noisy league's code: the matches are five games per pair, and in each game every move a player sees of its opponent is misread with probability 1% (Axelrod 1984, pp. 182–183). " +
    (wide ? "The seeds spread widely: a single misread can start a long run of retaliation, and the replicator rule amplifies a small difference in points into a large difference in share. " : "") +
    (twins(N) ? "Two programs that play alike need not end alike here: every pair plays its own five games with its own misreads, so two Tit for Tats score anywhere from about 2.2 to 2.8 points per move against each other (9 draws in 10, in our simulation of the league's misreads), and over 1,000 generations the replicator rule can turn that gap into one survivor and one extinct twin; 1980's Tit for Tat keeps the draws it got on chain, while each seed gives this program new ones. " : "") +
    "Simulated, not on chain: the noisy league draws its real seed after entry.";
}
// a seed where this program and 1980's Tit for Tat end on opposite sides (one above 10%, the other under 1%)
function twins(N) {
  return (N.runs || []).some((r) => r.tft && ((r.share > 0.1 && r.tft.share < 0.01) || (r.tft.share > 0.1 && r.share < 0.01)));
}

// ---------- one entry's replay of 1980 (ecology/v2), on its program page ----------
async function renderReplay(id) {
  const wrap = $("prog-replay-wrap");
  wrap.hidden = true; REDRAW.replay = null;
  if (id.startsWith("1980/")) return;
  renderNoisyReplay(id);
  let r;
  try { r = await api("/api/eco/replay?id=" + encodeURIComponent(id)); }
  catch (e) {
    if (PROG_ID !== id || e.code !== 404) return;
    wrap.hidden = false; $("prog-replay-chart").innerHTML = ""; $("prog-replay-cap").textContent = ""; $("prog-replay-why").textContent = "";
    $("prog-replay-head").textContent = "Its own replay of 1980 has not run yet: it is queued once the program has played all its league matches, and runs at the next Play.";
    return;
  }
  if (PROG_ID !== id) return;
  wrap.hidden = false;
  const nm = r.name;
  if (!progById(id)) { $("prog-name").textContent = nm; document.title = nm + ": " + r.headline + " · Arena of Realms"; }
  $("prog-replay-head").innerHTML = '<span class="tagline">' + (r.claim ? "Its own replay of 1980: claim " + r.claim.id + ", " + esc(claimState(r.claim, CLAIMS?.height)) : "On chain: its own replay of 1980") + (MOCK ? ", sample data" : "") + "</span><b>" + esc(r.headline) + "</b>";
  const draw = () => drawRun($("prog-replay-chart"), r, innerWidth < 640 ? 250 : 310);
  draw(); REDRAW.replay = draw;
  $("prog-replay-cap").innerHTML = (r.claim
    ? "The 15 programs of 1980 and " + esc(nm) + " start at 1/16 each, and " + fmt(r.gens) + " generations of Axelrod's rule run with the payoffs of their league matches: this server ran them and posted the result as claim " + r.claim.id + " on " + CK() + ". Anyone can challenge any interval of it while it is open (<a href=\"#claims\" class=\"claims-link\">Check it yourself</a>); the chain then recomputes that interval in a transaction and strikes the claim if it was wrong. "
    : "The 15 programs of 1980 and " + esc(nm) + " start at 1/16 each, and " + fmt(r.gens) + " generations of Axelrod's rule ran on chain in " + fmt(r.plays) + " transaction" + (r.plays === 1 ? "" : "s") + " (ecology/v2's <code>Play</code>, which anyone may call), with the payoffs of their league matches. ") +
    esc(nm) + " in amber, Tit for Tat in blue, the other 14 in grey; one record every " + fmt(r.every) + " generations, square-root time. " + (r.page ? '<a href="' + esc(r.page) + '">The realm draws the same run on gnoweb</a>.' : "");
  $("prog-replay-why").innerHTML = r.why ? "<b>Why its league place and its share differ.</b> " + esc(r.why.text) : "";
}

// the same program's replay of 1980 in the noisy world (noisy/replay): "your program in 1984, clean and noisy".
// An entry of the clean league from before the noisy world has its noisy run in the builder's re-entry of its code.
async function renderNoisyReplay(id) {
  const box = $("prog-noisy");
  box.hidden = true; REDRAW.nreplay = null;
  let w;
  try { w = await api("/api/eco/worlds?id=" + encodeURIComponent(id)); } catch { return; }
  if (PROG_ID !== id || !w.noisy) return;
  const r = w.noisy, nm = r.name || r.programs.at(-1).name;
  $("prog-replay-wrap").hidden = false;
  box.hidden = false;
  $("prog-noisy-head").innerHTML = '<span class="tagline">The same program in the noisy world, 1% of moves misread' + (r.claim ? ": claim " + r.claim.id + ", " + esc(claimState(r.claim, CLAIMS?.height)) : ", on chain") + (MOCK ? ", sample data" : "") + "</span><b>" + esc(r.headline) + "</b>";
  const draw = () => drawRun($("prog-noisy-chart"), r, innerWidth < 640 ? 250 : 310);
  draw(); REDRAW.nreplay = draw;
  $("prog-noisy-cap").innerHTML = "The same start, the 15 programs of 1980 and " + esc(nm) + " at 1/16 each for " + fmt(r.gens) + " generations, but with the payoffs of the noisy league's matches: five games per pair, and every move a program sees of its opponent misread with probability 1% (Axelrod 1984, pp. 182–183). " +
    (w.reentry ? 'This entry came before the noisy world, so its noisy run is the builder\'s re-entry of the same code, <a href="' + esc(gnoweb(w.noisyId)) + '">' + esc(w.noisyId.replace(/^gno\.land\//, "")) + "</a>. " : "") +
    (r.page ? '<a href="' + esc(r.page) + '">The noisy replay realm draws the same run on gnoweb</a>.' : "");
}

// ---------- every entry's replay: the leaderboard ----------
async function loadReplays() {
  let b, nb = null;
  try { [b, nb] = await Promise.all([api("/api/eco/replays"), MOCK ? null : api("/api/eco/noisy/replays").catch(() => null)]); }
  catch (e) { $("replays-cap").textContent = "Could not read the replays: " + e.message; return; }
  const acc = accentId();
  const a = (e) => '<a href="' + esc(link(e.id)) + '" data-p="' + esc(e.id) + '">' + esc(e.name) + "</a>";
  let t = '<caption class="sr">Every entry\'s replay of 1980, by its share at generation ' + fmt(b.gens) + '</caption><thead><tr><th class="n">#</th><th>Entry</th><th class="n">Ends</th><th class="n">Share at ' + fmt(b.gens) + '</th><th class="n hide-s">Peak (gen)</th><th class="n hide-s">Extinct (gen)</th><th class="n hide-s">Tit for Tat ends</th>' + (nb ? '<th class="n">With 1% noise, at ' + fmt(nb.gens || b.gens) + '</th>' : "") + "</tr></thead><tbody>";
  const noisyOf = new Map(((nb && nb.entries) || []).map((e) => [e.cleanId || e.id, e]));
  const ncell = (e) => { const x = noisyOf.get(e.id); return !nb ? "" : '<td class="n">' + (!x ? "" : x.extinctGen >= 0 ? "died out at gen " + fmt(x.extinctGen) : ord(x.rank) + ", " + pct(x.share)) + "</td>"; };
  for (const e of b.entries) {
    t += '<tr class="' + (e.id === acc ? "acc" : "") + '"><td class="n">' + e.place + "</td><td>" + a(e) + (e.ours || BUILDER_TESTS.has(e.id) ? '<span class="tag">' + oursLabel(e) + "</span>" : "") + (e.id === mineId() ? '<span class="tag acc">yours</span>' : "") +
      '</td><td class="n">' + (e.extinctGen >= 0 ? "died out at gen " + fmt(e.extinctGen) : ord(e.rank) + " of " + e.of) + '</td><td class="n">' + (e.extinctGen >= 0 ? "under 0.0001%" : pct(e.share)) + '</td><td class="n hide-s">' + pct(e.peak) + " (" + fmt(e.peakGen) + ')</td><td class="n hide-s">' + (e.extinctGen >= 0 ? fmt(e.extinctGen) : "") + '</td><td class="n hide-s">' + pct(e.tft.share) + " (" + ord(e.tft.rank) + ")</td>" + ncell(e) + "</tr>";
  }
  $("replays-table").innerHTML = t + "</tbody>";
  const best = b.entries[0], st = b.state || {};
  $("replays-lede").innerHTML = best ? "Best so far: <b>" + esc(best.headline) + "</b>" : "No entry's replay has finished yet.";
  const nc = b.fromClaims || 0, nv = b.entries.length - nc;
  $("replays-cap").innerHTML = (MOCK ? "<b>Sample data</b>. " : "On chain: ecology/v2's <code>BoardJSON</code>" + (nc ? " and " + fmt(nc) + " replay claim" + (nc === 1 ? "" : "s") + " in <code>" + CK() + "</code> (the claims section below)" : "") + ". ") + fmt(b.entries.length) + " replay" + (b.entries.length === 1 ? "" : "s") + " finished" + (b.left ? ", " + fmt(b.left) + " generations queued" : "") + ". Each is " + fmt(b.gens) + " generations" + (nc ? "; ecology/v2 ran each of its " + fmt(nv) + " in " : " in ") + (st.gensPerPlay >= b.gens ? "one transaction" : Math.ceil(b.gens / (st.gensPerPlay || 1)) + " transactions") + (b.page ? '. <a href="' + esc(b.page) + '">The same board on gnoweb</a>, drawn by the realm.' : ".");
}


// ---------- the shared population now: the latest population claim of each world (GET /api/eco/live) ----------
let LIVE = null;
async function loadLive() {
  if (MOCK) { $("live").hidden = true; return; }
  try { LIVE = await api("/api/eco/live"); } catch (e) { $("live-head").textContent = "Could not read the population claims: " + e.message + "."; return; }
  renderLive();
}
function renderLive() {
  const r = LIVE;
  if (!r) return;
  const mine = mineId(), nm = (p) => (p.legend && nameOf(p.id) !== p.id ? nameOf(p.id) : p.name);
  // the clean world first, with its programs alive; the noisy world under it as one line with folds
  const c = r.clean && r.clean.programs?.length ? r.clean : r.noisy, o = c === r.clean && r.noisy && r.noisy.programs?.length ? r.noisy : null;
  if (!c) { $("live-head").textContent = "No population claim yet."; return; }
  const wname = (w) => (w === r.noisy ? "Noisy world (1% of moves misread)" : "Clean world (no misreads)");
  const from = (w) => 'From <a href="' + esc(r.page) + '">claim ' + w.claim + "</a> (" + esc(w.status) + ") on " + CK() + ".";
  $("live-head").innerHTML = "<b>" + wname(c) + ", generation " + fmt(c.gen) + "</b>: " + fmt(c.alive) + " of " + fmt(c.members) + " programs alive. " + from(c);
  const byShare = (a, b) => b.share - a.share || a.id.localeCompare(b.id);
  const li = (p) => '<li class="' + (p.id === mine ? "mine" : "") + '"><span class="nm">' + (p.legend ? esc(nm(p)) : '<a href="' + esc(link(p.id)) + '" data-p="' + esc(p.id) + '">' + esc(nm(p)) + "</a>") + (p.id === mine ? " (yours)" : "") + '</span><span class="sh">' + pct(p.share) + '</span><span class="bar"><i style="width:' + Math.max(0.5, p.share * 100).toFixed(2) + '%"></i></span></li>';
  const parts = (w) => {
    const alive = w.programs.filter((p) => p.extinctGen < 0), dead = w.programs.filter((p) => p.extinctGen >= 0).sort((a, b) => b.extinctGen - a.extinctGen);
    const tests = alive.filter((p) => p.test).sort(byShare), plain = alive.filter((p) => !p.test).sort(byShare);
    return { alive, dead, tests, plain, tShare: tests.reduce((s, p) => s + +p.share, 0) };
  };
  // folds: our test entries alive (labelled, with shares), and the extinct programs as one line
  const folds = (w, x) => (x.tests.length ? '<details class="testfold"><summary>Our test entries alive (' + x.tests.length + ", holding " + pct(x.tShare) + ' of this world)</summary><ol class="livelist">' + x.tests.map(li).join("") + "</ol></details>" : "") +
    (x.dead.length ? '<details class="testfold"><summary>Died out (' + x.dead.length + ')</summary><p class="cap">' + x.dead.map((p) => esc(nm(p)) + " (generation " + fmt(p.extinctGen) + ")").join(", ") + ".</p></details>" : "");
  const X = parts(c), top = X.plain.slice(0, 8), me = X.alive.find((p) => p.id === mine);
  if (me && !top.includes(me) && !me.test) top.push(me);
  $("live-list").innerHTML = top.map(li).join("");
  $("live-folds").innerHTML = folds(c, X);
  if (o) {
    const Y = parts(o), legends = o.programs.filter((p) => p.legend), tft = legends.find((p) => p.id === "1980/tft");
    const allTests = Y.alive.length && Y.alive.every((p) => p.test), legendsDead = legends.length && legends.every((p) => p.extinctGen >= 0);
    const lead = Y.alive.slice().sort(byShare)[0];
    const line = "<b>" + wname(o) + ", generation " + fmt(o.gen) + "</b>: " + fmt(o.alive) + " of " + fmt(o.members) + " alive" + (allTests ? ", all our test entries" : lead ? "; " + esc(nm(lead)) + " leads with " + pct(lead.share) : "") +
      (legendsDead ? "; every 1980 program died out" + (tft ? " (Tit for Tat at generation " + fmt(tft.extinctGen) + ")" : "") : "") + ". " + from(o);
    $("live-other").innerHTML = '<p class="cap">' + line + "</p>" + folds(o, Y);
    $("live-other").hidden = false;
  } else $("live-other").hidden = true;
  $("live-cap").innerHTML = (X.plain.length > top.length ? fmt(X.plain.length - top.length) + " more alive in the clean world. " : "") + '<a href="#hero">The chart of every run</a>.';
}

// ---------- claims (checked/ecology): each run is a claim the chain checks on challenge ----------
let CLAIMS = null, CLAIMS_ALL = false;
function claimStatus(c, height) {
  const blk = (n) => "block " + fmt(n);
  if (c.status === "struck") return '<span class="st struck">struck</span> at ' + blk(c.struckAt) + ", interval " + c.interval + " (generations " + fmt(c.base + c.interval * c.every) + " to " + fmt(c.base + Math.min((c.interval + 1) * c.every, c.steps)) + "), " + (c.struckAt - c.posted) + " blocks after it was posted";
  if (c.status === "void") return '<span class="st void">void</span>: built on claim ' + c.voidBy + ", which was struck";
  const ch = c.checks ? ", challenged " + c.checks + " time" + (c.checks > 1 ? "s" : "") + " and held" : "";
  if (c.status === "open") return '<span class="st">in its window</span> until ' + blk(c.until) + " (" + fmt(Math.max(0, c.until - height)) + " blocks left)" + ch;
  return '<span class="st">final</span> since ' + blk(c.until) + ch + (c.released ? ", bond returned" : "");
}
function claimWhat(c) {
  const w = c.world === "noisy" ? "noisy world" : "clean world";
  if (c.kind === "replay") return "Replay of 1980 with " + (c.entry ? '<a href="' + esc(link(c.entry)) + '" data-p="' + esc(c.entry) + '">' + esc(c.name) + "</a>" : esc(c.name)) + " (" + w + ")";
  return "Shared population, run " + c.seq + " (" + w + "): generations " + fmt(c.base) + " to " + fmt(c.base + c.steps) + (c.league >= 0 ? ", " + esc(c.name) + " joins" : ", the founding run");
}
// gas measured from every successful transaction to checked/ecology since its first claim (the server reads them from the tx indexer)
function gasLine(g) {
  const f = (v) => { v /= 1e6; return (v < 10 ? v.toFixed(1) : fmt(Math.round(v))) + "M"; };
  const mm = (x) => (x.min === x.max ? f(x.min) : f(x.min) + " to " + f(x.max)) + " (" + fmt(x.n) + ")";
  const k = g.claimsPerPost || [], per = k.length ? (k[0] === k.at(-1) ? k[0] : k[0] + " to " + k.at(-1)) : "";
  return "Gas per transaction, measured from every successful transaction to " + CK() + " from block " + fmt(g.from) + " to " + fmt(g.to) + " (lowest to highest, count in brackets): " +
    ["posting claims " + mm(g.post) + (per ? ", " + per + " claims a transaction" : "") + (g.replay1 ? "; one replay claim alone " + mm(g.replay1) : "") + (g.pop1 ? "; one population claim alone " + mm(g.pop1) : ""),
      g.check && "challenges " + mm(g.check), g.release && "bond returns " + mm(g.release)].filter(Boolean).join(", ") + ". ";
}
async function loadClaims() {
  if (MOCK) { $("claims").hidden = true; return; }
  let r;
  try { r = await api("/api/eco/claims"); } catch (e) { $("claims-cap").textContent = "Could not read the claims: " + e.message; return; }
  CLAIMS = r;
  const cs = r.claims.slice().reverse(), n = (s) => r.claims.filter((c) => c.status === s).length;
  let t = '<caption class="sr">Claims, newest first</caption><thead><tr><th class="n">#</th><th>Claim</th><th class="n hide-s">Posted</th><th>Status</th></tr></thead><tbody>';
  const keep = new Set([...cs.slice(0, 5), ...cs.filter((c) => c.status === "struck" || c.status === "void" || /^TEST/.test(c.note || ""))]);
  for (const c of cs) {
    const test = /^TEST/.test(c.note || "");
    t += '<tr id="claim-' + c.id + '" class="' + (test ? "test" : "") + (keep.has(c) ? "" : " more-row") + '"' + (keep.has(c) || CLAIMS_ALL ? "" : " hidden") + '><td class="n"><a href="#claim-' + c.id + '" title="Link to this claim">' + c.id + "</a></td><td>" + claimWhat(c) + (test ? '<span class="tag">' + esc(c.note) + "</span>" : "") +
      '<span class="who">' + fmt(c.steps) + " generations, " + (c.points - 1) + " intervals of " + c.every + ", bond " + fmt(c.bond / 1e6, 0) + " GNOT</span></td>" +
      '<td class="n hide-s">' + fmt(c.posted) + "</td><td>" + claimStatus(c, r.height) + "</td></tr>";
  }
  $("claims-table").innerHTML = t + "</tbody>";
  const more = cs.length - keep.size;
  let mb = $("claims-more");
  if (!mb) { mb = document.createElement("button"); mb.type = "button"; mb.id = "claims-more"; mb.className = "quiet claims-more"; $("claims-table").parentElement.after(mb); mb.addEventListener("click", () => { CLAIMS_ALL = !CLAIMS_ALL; for (const r of document.querySelectorAll("#claims-table .more-row")) r.hidden = !CLAIMS_ALL; mb.textContent = CLAIMS_ALL ? "Show only the 5 latest and the struck claim" : "Show all " + fmt(cs.length) + " claims"; }); }
  mb.hidden = more <= 0;
  mb.textContent = CLAIMS_ALL ? "Show only the 5 latest and the struck claim" : "Show all " + fmt(cs.length) + " claims";
  const struck = r.claims.filter((c) => c.status === "struck");
  const first = struck[0];
  $("claims-lede").innerHTML = fmt(r.claims.length) + " claims: " + n("open") + " in their window, " + n("final") + " final, " + struck.length + " struck, " + n("void") + " void." +
    (first ? " <b>Claim " + first.id + (/^TEST/.test(first.note) ? ", a deliberately wrong test claim the builder posted," : "") + " was struck " + (first.struckAt - first.posted) + " blocks after it was posted</b> (posted at block " + fmt(first.posted) + ", struck at block " + fmt(first.struckAt) + " by our watcher's challenge of interval " + first.interval + ")." : "");
  // gas: the lowest and highest of each kind of transaction in this server's log (since its last restart); a post
  // transaction carries 1 to 4 claims, so it is counted once per transaction
  const g = (k) => { const seen = new Set(), xs = r.log.filter((x) => (k === "check" ? x.what !== "post" && x.what !== "release" && x.interval != null : x.what === k) && x.gasUsed && !seen.has(x.hash) && seen.add(x.hash)).map((x) => x.gasUsed / 1e6); if (!xs.length) return ""; const lo = Math.min(...xs), hi = Math.max(...xs), f = (v) => (v < 10 ? v.toFixed(1) : fmt(Math.round(v))) + "M"; return (lo === hi ? f(lo) : f(lo) + " to " + f(hi)) + " (" + xs.length + ")"; };
  const gp = g("post"), gc = g("check"), gr = g("release");
  $("claims-cap").innerHTML = "On chain: <code>ClaimsJSON</code> of " + esc(r.realm.replace(/^gno\.land\//, "")) + " at block " + fmt(r.height) + ". " +
    (r.gas && r.gas.post ? gasLine(r.gas) : gp || gc || gr ? "Gas per transaction in this server's log since its last restart (count in brackets): " + [gp && "posting claims " + gp + " (1 to 4 claims a transaction)", gc && "challenges " + gc, gr && "bond returns " + gr].filter(Boolean).join(", ") + ". " : "") +
    '<a href="' + esc(r.page) + '">The claims on gnoweb</a>, drawn by the realm. ' + (r.checksLeftToday != null ? fmt(r.checksLeftToday) + " server-paid checks left today." : "");
  const last = r.claims.at(-1);
  if (last && !$("cy-id").value) { $("cy-id").value = String(last.id); $("cy-int").placeholder = "Interval (0 to " + (last.points - 2) + ")"; }
}
$("cy-id").addEventListener("input", () => { const c = CLAIMS?.claims[+$("cy-id").value]; if (c) $("cy-int").placeholder = "Interval (0 to " + (c.points - 2) + ")"; });
$("cy-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const id = +$("cy-id").value, interval = +$("cy-int").value, c = CLAIMS?.claims[id];
  if (!c) return say("cy-out", "There is no claim " + esc($("cy-id").value) + ".", "bad");
  if (!Number.isInteger(interval) || interval < 0 || interval > c.points - 2) return say("cy-out", "Claim " + id + " has intervals 0 to " + (c.points - 2) + ".", "bad");
  $("cy-go").disabled = true;
  say("cy-out", "Sending the challenge: the chain re-runs generations " + fmt(c.base + interval * c.every) + " to " + fmt(c.base + Math.min((interval + 1) * c.every, c.steps)) + " of claim " + id + "…");
  try {
    const r = await api("/api/eco/claims/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, interval }) });
    const words = { agreed: "<b>It holds.</b> The chain re-ran the interval from the proved checkpoint and reached the claimed next checkpoint.", struck: "<b>Struck.</b> The chain's result differs from the claimed checkpoint: the claim is struck and its bond paid to the challenger.", late: "<b>Wrong, already settled.</b> The interval is wrong, but the claim was already struck or its window had passed, so the challenge is only counted." };
    say("cy-out", (words[r.result] || esc(r.result)) + " Generations " + fmt(r.generations[0]) + " to " + fmt(r.generations[1]) + ", block " + fmt(r.height) + ", " + fmt(r.gasUsed) + " gas. " + txLink(r.hash));
    loadClaims();
  } catch (e) { say("cy-out", esc(e.message), "bad"); }
  finally { $("cy-go").disabled = false; }
});

// ---------- class rooms: one link per class; the ranking comes from the replays on chain ----------
const ROOM = () => { const r = Q.get("room") || ""; return /^[a-z0-9-]{1,80}$/.test(r) ? r : ""; };
const roomLink = (id) => location.origin + location.pathname + "?room=" + encodeURIComponent(id) + "#rooms";
async function loadRooms() {
  const view = $("room-view"), cap = $("room-cap"), wrap = $("room-tablewrap");
  if (MOCK) { cap.textContent = "Rooms are read from the chain only (not in the sample data)."; $("room-make").hidden = true; return; }
  const id = ROOM();
  const banner = $("room-banner");
  if (!id) {
    wrap.hidden = true; if (banner) banner.hidden = true;
    let l;
    try { l = await api("/api/eco/rooms"); } catch (e) { cap.textContent = "Could not read the rooms: " + e.message; return; }
    const rs = l.rooms || [];
    view.innerHTML = rs.length ? '<ul class="roomlist">' + rs.slice(0, 8).map((r) => '<li><a href="?room=' + encodeURIComponent(r.id) + '#rooms">' + esc(r.name) + "</a> <small>" + fmt(r.entries) + " entr" + (r.entries === 1 ? "y" : "ies") + "</small></li>").join("") + "</ul>" : "";
    cap.innerHTML = "On chain: <code>RoomsJSON</code> of " + esc(l.realm.replace(/^gno\.land\//, "")) + ', newest first. <a href="' + esc(l.page) + '">The rooms on gnoweb</a>, drawn by the realm.';
    return;
  }
  let r;
  try { r = await api("/api/eco/room?id=" + encodeURIComponent(id)); }
  catch (e) { view.innerHTML = ""; wrap.hidden = true; cap.textContent = "Could not read the room " + id + ": " + e.message; return; }
  const builder = /builder test/i.test(r.name);
  view.innerHTML = '<h3 class="roomname">' + esc(r.name) + (builder ? '<span class="tag">entries by the builder and its test agents</span>' : "") + "</h3>" +
    '<p class="roomlink">Share this link; programs released from it join this room: <code id="room-url">' + esc(roomLink(id)) + '</code> <button type="button" class="secondary" id="room-copy">Copy the link</button> <a href="./#rooms">All rooms</a></p>';
  const cell = (w) => !w ? "not played yet" : w.extinctGen >= 0 ? "died out at gen " + fmt(w.extinctGen) : ord(w.rank) + " of " + w.of + ", " + pct(w.share);
  let t = '<caption class="sr">' + esc(r.name) + ': entries ranked by their replays of 1980</caption><thead><tr><th class="n">#</th><th>Entry</th><th class="n">Clean world, gen 1,000</th><th class="n">With 1% noise, gen 1,000</th><th class="n">Mean share at gen 1,000</th></tr></thead><tbody>';
  for (const x of r.rows) {
    t += '<tr class="' + (x.path === mineId() ? "acc" : "") + '"><td class="n">' + x.place + '</td><td><a href="' + esc(link(x.path)) + '" data-p="' + esc(x.path) + '">' + esc(x.name) + "</a>" + (x.ours || BUILDER_TESTS.has(x.path) ? '<span class="tag">' + oursLabel(x) + "</span>" : "") + (x.path === mineId() ? '<span class="tag acc">yours</span>' : "") +
      '</td><td class="n">' + cell(x.clean) + '</td><td class="n">' + cell(x.noisy) + (x.noisyReentry ? ' <small title="This entry came before the noisy world; its noisy replay is the builder\'s re-entry of the same code">(re-entry)</small>' : "") + '</td><td class="n">' + (x.mean == null ? "" : pct(x.mean)) + "</td></tr>";
  }
  $("room-table").innerHTML = t + "</tbody>";
  wrap.hidden = !r.rows.length;
  cap.innerHTML = (r.rows.length ? "" : "No entries yet: release a program from this page and it joins the room. ") + "Ranked by the mean of each entry's end shares in its two replays of 1980 (15 programs of 1980 and the entry, 1/16 each, 1,000 generations), read from the chain: ecology/v2's and noisy/replay's <code>BoardJSON</code>, and for entries since 11 December 2026 their replay claims in <code>checked/ecology</code>" +
    (r.asOf ? " as of block " + fmt(r.asOf.height) : "") + ". An entry with one finished replay comes after those with two. " + (r.byServer ? "This room was made through this site, so this site may add entries to it. " : "This room was made with gnokey; only its creator or an entry's author can add entries. ") +
    '<a href="' + esc(r.page) + '">The same table on gnoweb</a>, drawn by the rooms realm\'s own <code>Render</code>.';
  $("room-copy").addEventListener("click", async () => { const b = $("room-copy"); try { await navigator.clipboard.writeText(roomLink(id)); b.textContent = "Link copied"; } catch { prompt("Copy this link:", roomLink(id)); } setTimeout(() => { b.textContent = "Copy the link"; }, 2000); });
  if (banner) { banner.hidden = !r.byServer; banner.innerHTML = 'Releasing from this link adds your program to the room <b>' + esc(r.name) + '</b> (<a href="#rooms">its ranking</a>).'; }
}
$("room-make").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("room-name").value.trim(), out = $("room-out"), b = $("room-go");
  if (name.length < 3) { out.className = "out bad"; out.textContent = "A room name has at least 3 characters."; return; }
  b.disabled = true; out.className = "out"; out.textContent = "Making the room on chain (one transaction, about 5–10 s)…";
  try {
    const r = await api("/api/eco/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    history.pushState(null, "", "?room=" + encodeURIComponent(r.id) + "#rooms"); Q = new URLSearchParams(location.search);
    out.textContent = "Made at block " + fmt(r.tx.height) + ". Share the link above; programs released from it join the room.";
    $("room-name").value = "";
    await loadRooms();
  } catch (err) { out.className = "out bad"; out.textContent = err.message; }
  finally { b.disabled = false; }
});
addEventListener("popstate", () => loadRooms());

// ---------- entering: the job steps, as the server reports them ----------
const EXPECT = ["check", "fund", "deploy", "live", "enter", "draw", "play", "replay", "ecology", "noisy-draw", "noisy-play", "noisy-replay", "noisy-ecology"];
function txLink(h) {
  if (!h) return "";
  const b64 = /^[0-9a-f]{64}$/i.test(h) ? btoa(h.match(/../g).map((x) => String.fromCharCode(parseInt(x, 16))).join("")) : h;
  return '<a href="https://gnoscan.io/transactions/details?txhash=' + encodeURIComponent(b64) + "&chainId=" + encodeURIComponent(CFG.chain || "onyx-1") + '" target="_blank" rel="noopener">tx ' + esc(String(h).slice(0, 10)) + "…</a>";
}
function renderJob(j, ol, expect = null, labels = ELABELS) {
  ol.hidden = false;
  const steps = [...j.steps];
  // a release that entered as a rule table has no deploy of its own after the table step
  if (expect && j.table) expect = expect.filter((k) => !["fund", "deploy", "live"].includes(k) || steps.some((s) => s.key === k));
  if (expect && !j.done) for (const k of expect) if (!steps.some((s) => s.key === k)) steps.push({ key: k, status: "waiting" });
  ol.innerHTML = steps.map((s) => {
    const secs = s.t0 ? Math.round(((s.t1 || Date.now()) - s.t0) / 1000) : null;
    const sub = [];
    const txs = stepTxs(s);
    if (txs.length === 1) { const tx = txs[0]; sub.push(["1 transaction", tx.height && "block " + fmt(tx.height), tx.gasUsed && "gas " + fmt(tx.gasUsed), txLink(tx.hash)].filter(Boolean).join(" · ")); }
    else if (txs.length > 1) { const tx = txs.at(-1); sub.push([txs.length + " transactions", gasSum(txs), tx.height && "the last: block " + fmt(tx.height), txLink(tx.hash)].filter(Boolean).join(" · ")); }
    if (s.key === "deploy" && s.path) sub.push(esc(s.path));
    if ((s.key === "fund" || s.key === "connect") && s.address) sub.push("address " + esc(s.address));
    // the forecast's headline here is the same sentence as in the forecast panel; the replay's is the realm's own
    if (s.key === "check" && s.replay) sub.push("forecast, off chain (" + s.replay.seeds + " seeds): " + esc(s.replay.headline) + "<br>The " + s.replay.seeds + " forecast seeds depend only on your code, so the same code gets the same forecast while the league stays as it is; the league draws its real seed after entry.");
    if (s.claim != null) sub.push('claim ' + s.claim + ' in <a href="#claims">' + CK() + '</a>, open to challenge until block ' + fmt(s.until));
    if (s.key === "replay" && j.replay) sub.push("on chain: <b>" + esc(j.replay.headline) + "</b>");
    if (s.key === "ecology" && s.gen) sub.push("now at generation " + fmt(s.gen));
    // the clean world's result, on chain, as soon as it is there (the noisy world's steps run after it)
    if (s.key === "ecology" && j.result && j.result.program) { const p = j.result.program; sub.push("<b>On chain, clean world: " + esc(p.name || "your program") + (p.extinctGen >= 0 ? " died out at generation " + fmt(p.extinctGen) : " has " + pct(p.share) + " of the shared population") + "</b>" + (j.result.claim ? " (generation " + fmt(p.gen) + ", claim " + j.result.claim.id + " in checked/ecology, " + esc(j.result.claim.status) + ")" : "") + (j.done ? "" : " · the noisy world plays next") + (j.result.page ? ' · <a href="' + esc(j.result.page) + '" target="_blank" rel="noopener">its page on gnoweb</a>' : "")); }
    if (s.status === "waiting" && j.expect && j.expect[s.key] != null) sub.push("usually about " + j.expect[s.key] + " s");
    if (s.key === "live" && s.seconds) sub.push("enabled after " + s.seconds + " s");
    if (s.key === "live" && s.status === "running" && j.approver) sub.push(esc(approverLine(j.approver, j.deployedAt || s.t0)) + (j.path ? ' You can leave this page: the server finishes the release by itself, and <a href="' + esc(link(j.path)) + '" data-p="' + esc(j.path) + '">its program page</a> shows where it is.' : ""));
    if (j.note && s.key === "deploy") sub.push(esc(j.note));
    if (j.tableNote && s.key === (steps.some((x) => x.key === "deploy") ? "deploy" : "check")) sub.push(esc(j.tableNote));
    if (s.key === "table" && j.table) sub.push(tableHtml(j.table));
    if (s.key === "unstick" && s.benched) sub.push("benched: " + esc(s.benched));
    if (s.key.startsWith("write") && s.how) sub.push(esc(s.model || "") + " · " + (s.lines || "?") + " lines · “" + esc(s.how) + "”");
    if (s.error) sub.push(esc(s.error));
    return '<li class="' + s.status + '"><span class="lbl">' + esc(s.label || labels[s.key] || s.key) + '</span><span class="t">' + (secs != null && s.status !== "waiting" ? secs + " s" : s.status === "waiting" ? "next" : "") + "</span>" + (sub.length ? '<span class="sub">' + sub.join("<br>") + "</span>" : "") + "</li>";
  }).join("");
  // every transaction of every step of this job, added up, under the list
  let tot = ol.nextElementSibling;
  if (!tot || !tot.classList.contains("jobtotal")) { tot = document.createElement("p"); tot.className = "jobtotal"; ol.after(tot); }
  const all = j.steps.flatMap(stepTxs);
  tot.hidden = !all.length;
  const g = gasSum(all, true);
  tot.innerHTML = (all.length ? "All the transactions above: <b>" + fmt(all.length) + "</b>" + (g ? ", " + g : "") + (j.done ? "." : " so far.") : "");
  tot.hidden = !all.length;
  if (ol.id === "progress") relNow(j, steps, labels);
}
// The release's state in one line, right under the button: which step of how many, how long so far, the time left
// and the releases ahead of it. Shown on every poll (once a second) so it never looks stuck.
const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
function relNow(j, steps, labels) {
  const box = $("relnow");
  if (!j.expect || j.done) { box.hidden = true; return; }
  const i = steps.findIndex((s) => s.status === "running"), cur = steps[i >= 0 ? i : steps.findIndex((s) => s.status === "waiting")] || steps.at(-1);
  const n = Math.max(1, i >= 0 ? i + 1 : steps.filter((s) => s.status !== "waiting").length);
  const so = Math.max(0, Math.round((Date.now() - (j.t0 || steps[0]?.t0 || Date.now())) / 1000));
  const lbl = (cur && (cur.label || labels[cur.key] || cur.key)) || "";
  const ahead = j.ahead > 0 ? " " + (j.ahead === 1 ? "One release started before yours is" : fmt(j.ahead) + " releases started before yours are") + " still running: the steps that need the same key or league go one at a time, theirs first (two at once on 12 December 2026: up to about a minute more)." : "";
  box.innerHTML = "<b>Releasing: step " + n + " of " + steps.length + "</b>, " + mmss(so) + " so far. " + esc(lbl.length > 140 ? lbl.slice(0, 137).replace(/\s\S*$/, "") + "…" : lbl) + "<br>" + etaText(j, steps) + ahead;
  box.hidden = false;
  const b = $("enter"); if (BUSY && b.textContent.startsWith("Releasing")) b.textContent = "Releasing… " + mmss(so);
}
// the time left: the steps still waiting at their usual length, plus what is left of the running one
function etaText(j, steps) {
  let left = 0;
  for (const s of steps) {
    const e = j.expect[s.key]; if (e == null) continue;
    if (s.status === "waiting") left += e;
    else if (s.status === "running") left += Math.max(5, e - Math.round((Date.now() - s.t0) / 1000));
  }
  const t = left < 45 ? "under a minute" : left < 100 ? "about 1 to 2 minutes" : "about " + Math.floor(left / 60) + " to " + Math.ceil(left / 60 + 0.5) + " minutes";
  const a = j.approver, live = steps.find((s) => s.key === "live");
  if (a && a.slow && live && live.status !== "ok") return "Time left: unknown. " + esc(approverLine(a, j.deployedAt || live.t0)) + " The release keeps waiting for up to 90 minutes and finishes by itself.";
  return "Time left: " + t + " (each step's usual length in " + esc(j.expectFrom || "earlier releases") + "; " + (a && a.recent && a.recent.length ? "Onyx's code approvers took " + Math.min(...a.recent) + " to " + Math.max(...a.recent) + " s for the last " + a.recent.length + " packages they enabled" : "Onyx's code approvers usually take 20 to 45 s") + ").";
}
// a rule table (app/tables.mjs), in plain words: why it is a table, and its states
function tableHtml(t) {
  return "<b>Entered as a rule table, because Onyx's package approval is down right now.</b> It stays a rule table: " +
    "the slot realm " + esc(t.slot || "") + " holds it, and it never changes" + (t.standsFor ? "; your own realm " + esc(t.standsFor) + " stays deployed but does not enter" : "") + ". " +
    (t.how ? "The table " + esc(t.how) + ". " : "") + (t.reading || []).map(esc).join(" ") + " (table <code>" + esc(t.table) + "</code>)";
}
// Onyx's package approver, live (GET /api/eco/approver): slower than usual, or how long it takes now
function approverLine(a, since) {
  if (!a) return "";
  const ago = a.lastEnableAt ? Math.max(1, Math.round((Date.now() - a.lastEnableAt) / 60_000)) : null;
  const waited = since ? Math.round((Date.now() - since) / 1000) : 0;
  if (a.slow) return "Onyx's approvers are slower than usual right now (last approval " + (ago != null ? ago + " min ago" : "not found") + (a.degraded && a.checker && a.checker.lastPass ? "; their package checker last ran at " + new Date(a.checker.lastPass).toISOString().slice(11, 16) + " UTC" : "") + ")" + (waited > 60 ? "; this package has waited " + mmss(waited) : "") + ".";
  return a.median != null ? "Onyx's code approvers took about " + a.median + " s (median) for the last " + a.recent.length + " packages; the last approval was " + (ago != null ? ago + " min ago" : "recent") + "." : "";
}
// a step's transactions (its own tx and the txs logged under it), each once
function stepTxs(s) {
  const seen = new Set(), out = [];
  for (const t of [s.tx, ...(s.txs || [])]) { if (!t || !t.hash || seen.has(t.hash)) continue; seen.add(t.hash); out.push(t); }
  return out;
}
// "gas N in total" over the transactions whose gas the chain reported, and how many did not report it
function gasSum(txs, bold) {
  const known = txs.filter((t) => Number(t.gasUsed) > 0), sum = known.reduce((a, t) => a + Number(t.gasUsed), 0);
  if (!known.length) return "";
  const n = fmt(sum);
  return "gas " + (bold ? "<b>" + n + "</b>" : n) + " in total" + (known.length < txs.length ? " (" + fmt(txs.length - known.length) + " without a gas figure)" : "");
}
let BUSY = false;
function busy(on, which) {
  BUSY = on;
  for (const id of ["enter", "adena", "forecast", "write"]) $(id).disabled = on;
  if (which) $(which).textContent = on ? (which === "adena" ? "Waiting for Adena…" : "Releasing…") : which === "adena" ? "Sign with Adena" : "Release it, no wallet";
}
function fail(msg) { const e = $("error"); e.textContent = cap1(msg) + "."; e.hidden = false; e.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "nearest" }); }
async function followJob(job, path, expect, labels) {
  let counted = false;
  for (;;) {
    const j = await pollJob(job);
    renderJob(j, $("progress"), expect, labels);
    // the server counts a no-wallet entry against today's quota when it funds the guest address
    if (!counted && j.steps.some((s) => s.key === "fund")) { counted = true; if (!load("eco:relc:" + job)) { store("eco:relc:" + job, "1"); store(relKey(), String(myReleasesToday() + 1)); } loadQuota(); }
    if (j.done) {
      try { localStorage.removeItem("eco:job"); } catch {}
      // the server gives a free entry back when the release ends before its realm entered
      if (j.refunded && load("eco:relc:" + job) === "1") { store("eco:relc:" + job, "0"); store(relKey(), String(Math.max(0, myReleasesToday() - 1))); loadQuota(); }
      if (j.error) throw new Error(j.error);
      if (path) store("eco:mine", path);
      if (path && j.kind === "eco-enter") store("eco:justReleased", JSON.stringify({ path, t: Date.now(), clean: j.result || null, noisy: j.noisyResult || null, replay: j.replay?.headline || "", noisyReplay: j.noisyReplay?.headline || "" }));
      if (MOCK && j.result) sessionStorage.setItem("eco:mockprog", JSON.stringify(j.result));
      await loadPop(); leagueCache = null; loadLeague(); loadQuota(); loadReplays(); loadClaims(); loadLive(); loadRooms(); loadNoisy(); loadNoisyPop();
      if (path) go(path);
      return j;
    }
    await sleep(1000);
  }
}
$("enter").addEventListener("click", async () => {
  if (BUSY) return;
  // new words in the box: the writer turns them into code (and forecasts it) first, then the release goes on
  if (ideaIsNew()) { WRITE_THEN = "enter"; $("ask").requestSubmit(); return; }
  $("error").hidden = true; busy(true, "enter");
  { const rn = $("relnow"); rn.innerHTML = "<b>Releasing</b>: sending your code to the server…"; rn.hidden = false; rn.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" }); }
  try {
    const r = await api("/api/eco/enter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameIn.value || "My strategy", body: code.value, room: ROOM() || undefined }) });
    if (MOCK) MOCKJOBS.get(r.job).path = r.path;
    store("eco:job", JSON.stringify({ job: r.job, path: r.path, t: Date.now() }));
    loadQuota();
    await followJob(r.job, r.path, EXPECT, ELABELS);
  } catch (e) { fail(e.message); }
  finally { busy(false, "enter"); loadQuota(); $("relnow").hidden = true; }
});

// Adena: the visitor's own wallet signs the deploy and the entry; the server only wraps, forecasts and plays.
$("adena").addEventListener("click", async () => {
  if (BUSY) return;
  $("error").hidden = true;
  const w = window.adena;
  if (!w || typeof w.AddEstablish !== "function") {
    const e = $("error"); e.hidden = false;
    e.innerHTML = 'There is no Adena wallet in this browser. Install it from <a href="https://adena.app" target="_blank" rel="noopener">adena.app</a>, turn on Testnet Mode and pick Onyx, get testnet GNOT from the <a href="https://faucet.gno.land" target="_blank" rel="noopener">faucet</a>, then press Sign with Adena again. Or release it without a wallet.';
    return;
  }
  busy(true, "adena");
  const job = { steps: [] }, ol = $("progress");
  const step = (key, patch = {}) => { let s = job.steps.find((x) => x.key === key); if (!s) { s = { key, label: ALABELS[key], status: "running", t0: Date.now() }; job.steps.push(s); } Object.assign(s, patch); if (patch.status && patch.status !== "running") s.t1 = Date.now(); renderJob(job, ol, ["connect", "check", "deploy", "live", "enter", "draw", "play", "replay", "ecology", "noisy-draw", "noisy-play", "noisy-replay", "noisy-ecology"], ALABELS); };
  let cur = "connect";
  const sign = async (messages, memo) => {
    const r = await w.DoContract({ messages, memo, networkInfo: { chainId: CFG.chain, rpcUrl: CFG.rpc } });
    if (!r || r.status !== "success" || r.code !== 0) throw new Error("Adena: " + (r?.message || r?.type || "the transaction was not signed") + (r?.data?.deliverTx?.log ? " (" + r.data.deliverTx.log.split("\n")[0].slice(0, 300) + ")" : ""));
    const d = r.data || {};
    return { hash: d.hash, height: Number(d.height) || undefined, gasUsed: Number(d.deliverTx?.gas_used ?? d.deliverTx?.gasUsed) || undefined };
  };
  try {
    step("connect");
    const est = await w.AddEstablish("Arena of Realms");
    if (est && est.status === "failure" && est.type !== "ALREADY_CONNECTED") throw new Error("Adena: " + (est.message || "the connection was refused"));
    const acc = await w.GetAccount(), me = acc?.data?.address;
    if (!me) throw new Error("Adena did not share an account" + (acc?.message ? ": " + acc.message : ""));
    if (acc.data.chainId !== CFG.chain) {
      const sw = await w.SwitchNetwork(CFG.chain);
      if (!sw || sw.status !== "success") throw new Error("Adena is on " + acc.data.chainId + ", and switching to Onyx (" + CFG.chain + ") failed" + (sw?.message ? ": " + sw.message : "") + ". Turn on Testnet Mode in Adena's network menu, pick Onyx, and try again");
    }
    step("connect", { status: "ok", address: me });
    cur = "check"; step("check");
    const wr = await api("/api/eco/wrap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameIn.value || "My strategy", body: code.value, author: me }) });
    if (!wr.ok) throw new Error(atLine.rest(wr) + atLine(wr));
    step("check", { status: "ok", replay: wr.replay && { headline: wr.replay.headline, seeds: wr.replay.seeds } });
    if (wr.replay) renderForecast(wr);
    cur = "deploy"; step("deploy", { path: wr.path });
    const t1 = await sign([{ type: "/vm.m_addpkg", value: { creator: me, send: "", max_deposit: "1000000ugnot", package: { name: wr.slug, path: wr.path, files: wr.files } } }], "Arena of Realms: deploy " + wr.name);
    step("deploy", { status: "ok", tx: t1 });
    cur = "live"; step("live");
    for (let i = 0; ; i++) {
      if ((await api("/api/live?path=" + encodeURIComponent(wr.path))).live) break;
      if (i > 1800) throw new Error("Onyx has not enabled the package after 60 minutes; it may still be in the approvers' queue. Its Enter can be called later from gnoweb");
      await sleep(2000);
    }
    step("live", { status: "ok" });
    cur = "enter"; step("enter");
    const t2 = await sign([{ type: "/vm.m_call", value: { caller: me, send: "", pkg_path: wr.path, func: "Enter", args: [], max_deposit: "" } }], "Arena of Realms: enter " + wr.name);
    step("enter", { status: "ok", tx: t2 });
    store("eco:mine", wr.path);
    cur = "draw";
    const { job: pj } = await api("/api/eco/play", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const head = job.steps.slice();
    for (;;) {
      const j = await pollJob(pj);
      job.steps = [...head, ...j.steps];
      renderJob(job, ol, ["draw", "play", "replay", "ecology", "noisy-draw", "noisy-play", "noisy-replay", "noisy-ecology"], ALABELS);
      if (j.done) { if (j.error) throw new Error(j.error); break; }
      await sleep(1000);
    }
    job.replay = await api("/api/eco/replay?id=" + encodeURIComponent(wr.path)).catch(() => null);
    renderJob(job, ol, null, ALABELS);
    await loadPop(); leagueCache = null; loadLeague(); loadReplays(); loadClaims(); loadNoisy(); loadNoisyPop();
    go(wr.path);
  } catch (e) {
    if (job.steps.some((s) => s.key === cur)) step(cur, { status: "failed", error: e.message });
    fail(e.message);
  } finally { busy(false, "adena"); }
});
function adenaFirst() {
  if (!window.adena || typeof window.adena.AddEstablish !== "function") return;
  const a = $("adena"), g = $("enter");
  if (a.classList.contains("primary")) return;
  a.classList.replace("secondary", "primary"); g.classList.replace("primary", "secondary");
  g.parentElement.insertBefore(a, g);
}
addEventListener("load", () => { adenaFirst(); setTimeout(adenaFirst, 800); });

// ---------- the league ----------
let leagueCache = null;
const leagueData = () => (leagueCache ||= api("/api/eco/league").catch((e) => { leagueCache = null; throw e; }));
// The free no-wallet entries this visitor can still make today, from the server's own counters, always in one
// wording: "N free no-wallet entries left today (UTC)". Read at load, when an entry starts, when the server counts it
// (its fund step), and when the job ends; a failed read hides the line instead of leaving an old number on screen.
let QSEQ = 0;
const relKey = () => "eco:rel:" + new Date().toISOString().slice(0, 10);
const myReleasesToday = () => Number(load(relKey()) || 0) || 0;
// the rule table slots (GET /api/eco/tables): which programs are tables, and whether Onyx's approval is down
let TABLESTATE = null;
const loadTables = () => api("/api/eco/tables").then((t) => { TABLESTATE = t; return t; }).catch(() => null);
async function loadQuota() {
  if (MOCK) return;
  await loadTables();
  const s = $("quota"), seq = ++QSEQ;
  let q;
  try { q = await api("/api/eco/quota"); } catch { if (seq === QSEQ) s.hidden = true; return; }
  if (seq !== QSEQ) return;
  const n = q.treasury ? Math.max(0, Number(q.visitorLeft) || 0) : 0;
  // the server counts per network address (IP), so other people or tabs behind the same address use the same ones;
  // this browser's own count today is kept here, so the line can say how many of them were this browser's
  const mine = myReleasesToday(), from = mine ? " (" + fmt(mine) + " of them from this browser)" : "";
  const why = n ? "" : !q.treasury ? ": this server has no treasury key to pay the testnet fees"
    : q.why === "budget" ? ": the server's testnet GNOT for today is too low to pay for another"
    : q.why === "visitor" ? ": your network address has used its " + fmt(q.perVisitor) + " for today" + from
    : q.why === "day" ? ": all " + fmt(q.perDay) + " for today (all visitors) are used"
    : q.why === "full" && q.league && q.league.kept ? ": season 1 is full for new programs (its last " + fmt(q.league.left) + " place" + (q.league.left === 1 ? " is" : "s are") + " kept for releases already on their way); new programs go to season 2, which starts fresh from the 1980 mix" + (q.league.season2 ? ", and this server switches to it within a few minutes" : ", once its realms are live on Onyx (they wait for Onyx's code approval)")
    : q.why === "full" ? (S2() ? ": season 2's leagues are full (" + fmt(q.league?.max || 1000) + " entries each)" : ": the leagues are full (each holds at most " + fmt(q.league?.max || 45) + " entries after the 15 programs of 1980, so one generation of the ecology fits in one transaction's gas; the league realms have no admin key that could remove one)") : "";
  // the leagues' room, when it runs low, and the rule tables while Onyx's package approval is down
  const kept = (q.league && q.league.kept) || 0, open = q.league && q.league.left != null ? q.league.left - kept : null;
  const room = open != null && open > 0 && open <= 10 ? (kept ? " Season 1's leagues have room for " + fmt(open) + " more new " + (open === 1 ? "program" : "programs") + " (" + fmt(q.league.max) + " entries at most; the last " + fmt(kept) + " are kept for releases already on their way); after that new programs go to season 2, which starts fresh from the 1980 mix" + (q.league.season2 ? "." : ", once its realms are live on Onyx.")
    : " The leagues have room for " + fmt(open) + " more " + (open === 1 ? "entry" : "entries") + " (" + fmt(q.league.max) + " at most); after that no new program can enter.") : "";
  const nfree = TABLESTATE ? TABLESTATE.slots.filter((x) => x.free).length : 0, nlive = TABLESTATE ? TABLESTATE.slots.filter((x) => x.live).length : 0;
  const tb = !TABLESTATE || !TABLESTATE.approverDown ? "" : TABLESTATE.slots.length && !nlive ? " Onyx's package approval is down right now, so a release waits for it (up to 90 minutes; the server finishes it by itself). The rule table slots that could take a program at once are not live yet: each is a new package, so it waits for the same approval."
    : nfree ? " Onyx's package approval is down right now: a program that fits a rule table (" + fmt(nfree) + " of " + fmt(TABLESTATE.slots.length) + " slots free) enters as one at once; any other waits for approval, and the server finishes it by itself."
    : " Onyx's package approval is down right now, so a release waits for it (up to 90 minutes; the server finishes it by itself).";
  s.textContent = n && q.dayLimited
    ? fmt(n) + " free no-wallet " + (n === 1 ? "entry" : "entries") + " left today (UTC) for all visitors together (" + fmt(q.perDay) + " a day; your network address has used " + fmt(q.used || 0) + " of its " + fmt(q.perVisitor) + "). An entry counts only once its realm is deployed and entered. Sign with Adena has no daily limit."
    : n
    ? fmt(n) + " of " + fmt(q.perVisitor) + " free no-wallet entries left today (UTC) for your network address" + (n < q.perVisitor ? from : "") + ". They are counted per address, so others on the same network (an office, a VPN) use the same ones; an entry counts only once its realm is deployed and entered. Sign with Adena has no daily limit."
    : "No free no-wallet entries left today (UTC)" + why + ". They are counted per network address. The forecast still works, and Sign with Adena plays from your own wallet.";
  s.textContent += room + tb;
  s.hidden = false;
  $("enter").disabled = BUSY || !n;
}
async function loadLeague() {
  let L;
  try { L = await leagueData(); } catch (e) { $("league-cap").textContent = "Could not read the league: " + e.message; return; }
  LEAGUE = L;
  const acc = accentId();
  const ppm = L.standings.map((s) => s.score / Math.max(1, s.moves)), lo = Math.min(...ppm), hi = Math.max(...ppm);
  let h = '<caption class="sr">League standings</caption><thead><tr><th class="n">Place</th><th>Program</th><th class="n">Points per move</th><th class="hide-s"></th><th class="n hide-s">Matches</th><th class="n hide-s">Moves</th></tr></thead><tbody>';
  for (const s of L.standings) {
    const v = s.score / Math.max(1, s.moves), inPop = progById(s.id);
    const nm = inPop ? '<a href="' + esc(link(s.id)) + '" data-p="' + esc(s.id) + '">' + esc(s.name) + "</a>" : esc(s.name);
    h += '<tr class="' + (s.id === acc ? "acc" : "") + '"><td class="n">' + s.place + "</td><td>" + nm + (s.ours ? '<span class="tag">' + oursLabel(s) + "</span>" : "") + (s.id === mineId() ? '<span class="tag acc">yours</span>' : "") + '<span class="who">' + (s.legend ? "1980" : "by " + esc(short(s.author))) + '</span><span class="who show-s">' + fmt(s.games) + " matches, " + fmt(s.moves) + ' moves</span></td><td class="n">' + v.toFixed(3) + '</td><td class="bar hide-s"><i style="width:' + (8 + (92 * (v - lo)) / Math.max(1e-9, hi - lo)).toFixed(1) + '%"></i></td><td class="n hide-s">' + s.games + '</td><td class="n hide-s">' + fmt(s.moves) + "</td></tr>";
  }
  $("league-table").innerHTML = h + "</tbody>";
  $("league-p").textContent = "Fitness comes from here. " + (S2V() && L.fieldMax ? "Every program plays the field once (the 15 programs of 1980 and the entries in play, at most " + L.fieldMax + " of them) and itself once; each" : "Every program plays every other once and itself once; each");
  if (S2V() && L.fieldMax) $("league-p").textContent += " match ends at a move between " + L.minLen + " and " + L.maxLen + ", drawn from a block after both programs' code was fixed, so no program can save a betrayal for the last move.";
  else $("league-p").textContent = "Fitness comes from here. Every program plays every other once and itself once; each match ends at a move between " + L.minLen + " and " + L.maxLen + ", drawn from a block after both programs' code was fixed, so no program can save a betrayal for the last move.";
  $("league-cap").innerHTML = (MOCK ? "<b>Sample data</b>. " : "On chain: the league realm's <code>LeagueJSON</code> at block " + fmt(L.height) + ". ") + fmt(L.done) + " of " + fmt(L.size) + " programs have played all their matches, " + fmt(L.matches) + " matches in all" + (L.left ? ", " + fmt(L.left) + " still to play" : "") + ". Ranked by points per move (3 for mutual cooperation, 1 for mutual defection, 5 and 0 when one defects on the other)." +
    (L.benched?.length ? " Benched: " + L.benched.map((b) => esc(nameOf(b.id)) + " (" + esc(b.why) + ")").join("; ") + "." : "") + (L.queue?.length ? " Waiting to join: " + L.queue.length + "." : "");
}

// ---------- the founding run, checked ----------
const sci = (x) => { if (!x) return "0"; const e = Math.floor(Math.log10(x)), m = x / 10 ** e; return m.toFixed(1) + " × 10<sup>" + (e < 0 ? "−" + -e : e) + "</sup>"; };
async function loadProof() {
  let f;
  try { f = await api("/api/eco/founding"); } catch (e) { $("parity").textContent = "Could not read the founding run: " + e.message; return; }
  const px = f.parity;
  if (!f.done) { $("parity").innerHTML = "The founding run has not finished on chain yet: it runs " + fmt(f.gens) + " generations from equal shares, and this check appears when it is done."; return; }
  if (!px) { $("parity").textContent = "This server has no parity file (ref/ecology_parity.json), so the comparison with Python axelrod is not shown."; return; }
  const chainNow = f.shares.map((s) => s / f.one);
  const per = px.perProgram || [];
  const same = per.length && per.every((r) => { const k = f.ids.indexOf(r.id); return k >= 0 && Math.abs(chainNow[k] - r.chain) < 1e-12; });
  const pyDead = new Set((px.dead || []).map((d) => d.id)), chDead = new Set(f.ids.filter((_, k) => f.shares[k] === 0));
  const sameDead = pyDead.size === chDead.size && [...pyDead].every((x) => chDead.has(x));
  $("parity").innerHTML = "After " + fmt(px.gens) + " generations from equal shares, the realm's integer replicator and Python <b>axelrod " + esc(px.axelrod) + "</b> (its <code>Ecosystem</code>, the same rule in floating point) agree on every program's share to within <b>" + sci(px.maxAbsDiff) + "</b> of the population, " + fmt(px.maxAbsDiffUnits) + " units of 2<sup>−40</sup>." +
    (sameDead && pyDead.size ? " The same " + pyDead.size + " programs die out in both." : "") +
    '<span class="src">The check ran on: ' + esc(px.source || "unknown") + ". " + (same ? "The founding run " + (MOCK ? "in the sample data" : "on " + esc(CFG.chain || "chain")) + " has exactly these shares." : "The founding run " + (MOCK ? "in the sample data" : "on " + esc(CFG.chain || "chain")) + " has its own shares (its matches drew their own seeds); the table compares the checked run.") + " Script: <code>ref/ecology_parity.py</code>.</span>";
  if (per.length) {
    $("parity-wrap").hidden = false;
    $("parity-table").innerHTML = '<caption class="sr">Founding shares, realm and Python</caption><thead><tr><th>Program</th><th class="n">Realm (integer)</th><th class="n">Python axelrod</th><th class="n">Difference</th></tr></thead><tbody>' +
      [...per].sort((a, b) => b.python - a.python).map((r) => "<tr><td>" + esc(nameOf(r.id)) + '</td><td class="n">' + (r.chain * 100).toFixed(6) + '%</td><td class="n">' + (r.python * 100).toFixed(6) + '%</td><td class="n">' + sci(r.absDiff) + "</td></tr>").join("") + "</tbody>";
  }
}
// the tests, checked by mutation, and the property tests (rigour.json, written by tools/rigour.mjs from docs/mutation)
async function loadRigour() {
  let r;
  try { r = await (await fetch("rigour.json", { cache: "no-cache" })).json(); } catch { return; }
  const m = r.mutation || [];
  const parts = m.map((x) => "<b>" + fmt(x.killed) + " of " + fmt(x.viable) + "</b> in " + esc(x.name));
  let h = m.length ? "The tests, checked by mutation testing: every mutant the operators give (a < made <=, a + made -, a constant changed, a condition negated, a line deleted, one at a time) of the code that decides the results, run against the tests; they kill " + parts.join(", ") + " (" + fmt(m.reduce((a, x) => a + x.notViable, 0)) + " more did not compile and are not counted)." : "";
  const surv = m.reduce((a, x) => a + x.survived, 0);
  if (surv) h += " The " + fmt(surv) + " that survive are listed with the reason in <code>docs/mutation/</code>" + (r.survivorsNote ? ": " + esc(r.survivorsNote) : "") + ".";
  if (r.properties) h += " " + esc(r.properties);
  if (r.gas) h += " " + esc(r.gas);
  $("rigour").innerHTML = h + '<span class="src">Script: <code>tools/mutate.mjs</code>, run ' + esc((r.at || "").slice(0, 10)) + " with gno " + esc(r.gno || "v1.8.1") + ".</span>";
}
// the noisy world's two parity checks (GET /api/eco/noisy/parity)
async function loadNoisyParity() {
  if (MOCK) return;
  let p;
  try { p = await api("/api/eco/noisy/parity"); } catch { return; }
  const c = p.cells, f = p.founding, out = [];
  if (c) out.push("The noisy league's matches, checked move by move: an independent Python port (<code>ref/noisy_parity.py</code>) re-derives every game's length and every misread from the seeds the realm reveals, replays the " + fmt(c.ported.length) + " programs it ports against each other, and gets the chain's stored points and moves in <b>" + fmt(c.cellsChecked - c.cellsDiffering) + " of " + fmt(c.cellsChecked) + "</b> cells exactly (" + fmt(c.movesReplayed) + " moves, " + fmt(c.misreadsDrawn) + " misreads, a rate of " + (c.misreadRate * 100).toFixed(2) + "%).");
  if (f) out.push("The noisy founding run, 1,000 generations from equal shares, against Python <b>axelrod " + esc(f.axelrod) + "</b>'s <code>Ecosystem</code> on the realm's own payoffs: every share agrees to within <b>" + sci(f.maxAbsDiff) + "</b> (" + fmt(f.maxAbsDiffUnits) + " units of 2<sup>−40</sup>), with the same " + fmt(f.dead.length) + " programs dying out.");
  if (out.length) $("noisy-parity").innerHTML = out.join(" ") + '<span class="src">Checked on: ' + esc([c?.source, f?.source].filter(Boolean).join("; ")) + ".</span>";
}
function renderLinks() {
  const A = admin(), eco = STATE?.ecology || "gno.land/r/" + A + "/ecology/v1", lg = STATE?.league || "gno.land/r/" + A + (S2V() ? "/season2/league" : "/ecoleague/v1");
  $("links").innerHTML = 'On gnoweb: ' + (STATE?.source ? '<a href="' + esc(gnoweb("gno.land/r/" + A + "/" + CK() + "")) + '">the claims of this population</a> (' + CK() + '), <a href="' + esc(gnoweb(eco)) + '">ecology/v1</a> (the realm that ran the population with <code>Play</code> transactions before its runs became claims; its <code>Render</code> draws that earlier run as SVG), <a href="' : '<a href="' + esc(gnoweb(eco)) + '">the ecology realm</a> (its <code>Render</code> draws this population as SVG, on chain), <a href="') + esc(gnoweb(lg)) + '">the league realm</a>, <a href="' + esc(gnoweb("gno.land/p/" + A + "/replicator")) + '">the replicator package</a>, <a href="' + esc(gnoweb("gno.land/r/" + A + "/rps/v1")) + '">a second realm that imports it</a> (rock-paper-scissors and hawk-dove), and <a href="' + esc(gnoweb("gno.land/r/" + A + "/addecology")) + '">how to add an ecology to your own game</a> in ten lines.' + (CFG.repo ? ' <a href="' + esc(CFG.repo) + '">Source and tests on GitHub</a>.' : "");
  $("foot-chain").innerHTML = "Arena of Realms, for the Gnome Tavern hackathon on gno.land. Chain " + esc(CFG.chain || "onyx-1") + ', ' + (STATE?.source ? 'population claims in <span class="addr">gno.land/r/' + esc(A) + "/" + CK() + "</span>." : 'ecology realm <span class="addr">' + esc(eco) + "</span>.");
}


// ---------- "Play it yourself": a game against a program from the chain (app/game.mjs) ----------
// The visitor's move goes to the server with the moves before it; the program's moves come back for every round
// so far (its move in a round sees only the visitor's earlier moves). The game ends at a round between 12 and 20
// the visitor does not know, as league matches end at a move no program knows.
const G = { opp: "", game: "", len: 15, mine: "", theirs: "", name: "", opps: [], busy: false, daily: false };
// the daily challenge (app/daily.mjs): the same program and match length for everyone on a UTC day
let D = null, RES = null;
const PAY = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] };
const newGameId = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map((x) => x.toString(16).padStart(2, "0")).join(""); };
function gameScore() {
  let a = 0, b = 0;
  for (let t = 0; t < G.theirs.length; t++) { const p = PAY[G.mine[t] + G.theirs[t]]; a += p[0]; b += p[1]; }
  return [a, b];
}
function renderGame() {
  const n = G.theirs.length, [a, b] = gameScore(), oname = G.name || "the program";
  const over = n >= G.len;
  $("game-round").textContent = over ? "The match is over after " + n + " rounds." : "Round " + (n + 1) + ". Your move:";
  $("game-score").innerHTML = n ? "You <b>" + a + "</b> · " + esc(oname) + " <b>" + b + "</b>" + '<span class="cap"> after ' + n + " round" + (n === 1 ? "" : "s") + "</span>" : '<span class="cap">The match ends at a round between 12 and 20 that you are not told, as league matches end at a move no program knows.</span>';
  const chip = (m, i, who) => '<span class="chip ' + (m === "C" ? "c" : "d") + '" title="Round ' + (i + 1) + ": " + who + (m === "C" ? " cooperated" : " defected") + '">' + m + "</span>";
  $("game-hist").innerHTML = n ? '<div class="hrow"><span class="who">You</span>' + [...G.mine.slice(0, n)].map((m, i) => chip(m, i, "you")).join("") + '</div><div class="hrow"><span class="who">' + esc(oname) + "</span>" + [...G.theirs].map((m, i) => chip(m, i, oname)).join("") + "</div>" : "";
  $("game-hist").scrollLeft = 1e6;
  for (const id of ["game-c", "game-d"]) $(id).disabled = G.busy || over || !G.opp;
  $("game-board").classList.toggle("over", over);
}
function startGame(opp) {
  G.daily = false; G.opp = opp; G.game = newGameId(); G.mine = ""; G.theirs = "";
  G.len = 12 + (parseInt(G.game.slice(0, 2), 16) % 9);
  const o = G.opps.find((x) => x.id === opp);
  G.name = o ? o.name : opp;
  $("game-opp-note").innerHTML = o ? esc(o.name) + (o.legend ? ", " : " ") + esc(o.detail || o.note) + (o.legend ? "" : '. <a href="' + link(o.id) + '" data-p="' + esc(o.id) + '">Its page</a>') + "." : "";
  $("daily").hidden = true; $("game-head").hidden = false; $("hboard").hidden = true;
  $("game-mode").hidden = !D || !D.today; $("game-mode").textContent = "Back to today's challenge";
  resetEnd();
  renderGame();
}
function resetEnd() { $("game-end").hidden = true; $("game-err").hidden = true; $("game-share").hidden = true; $("board-form").hidden = true; RES = null; }
const dayWords = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
function startDaily() {
  if (!D) return;
  G.daily = true; G.opp = D.opp; G.game = D.game; G.len = D.len; G.name = D.name; G.mine = ""; G.theirs = "";
  $("daily").hidden = false; $("game-head").hidden = true; $("game-opp-note").innerHTML = "";
  $("game-mode").hidden = false; $("game-mode").textContent = "Play any program instead";
  $("daily-date").textContent = "Today's challenge, " + dayWords(D.date);
  const h = Math.floor(D.nextIn / 3_600_000), m = Math.floor((D.nextIn % 3_600_000) / 60_000);
  $("daily-next").textContent = "· the next one in " + (h ? h + " h " : "") + m + " min";
  const o = G.opps.find((x) => x.id === D.opp);
  $("daily-opp").innerHTML = esc(D.name) + (D.legend ? "" : ' <a class="cap" href="' + link(D.opp) + '" data-p="' + esc(D.opp) + '">its page</a>');
  const mine = playedToday();
  $("daily-note").innerHTML = (D.legend ? "One of the fifteen programs of Axelrod's 1980 tournament, " : "An entry in the league, ") + "a program that lives on gno.land" + (o && o.detail ? "; it " + esc(o.detail.replace(/^one of the fifteen programs of 1980; it /, "")) : "") + ". Everyone plays it today in a match of the same length, which you are not told." +
    (mine ? " <b>You played it today: you " + mine.you + ", " + esc(D.name) + " " + mine.them + ".</b> Play again as practice, or put another game on the board under another name." : "");
  $("daily-how").textContent = D.how + " Block hash " + D.block.hash + "; seed " + D.seed + ".";
  resetEnd(); renderBoard(D.board, D.chain);
  renderGame();
}
const playedToday = () => { try { return D && JSON.parse(localStorage.getItem("arena:daily:" + D.date) || "null"); } catch { return null; } };
function renderBoard(b, chain) {
  const box = $("hboard");
  if (!b || !D) { box.hidden = true; return; }
  box.hidden = false;
  const mine = playedToday(), out = { beat: "beat it", tied: "tied", lost: "lost" };
  $("hboard-title").textContent = "Today's board" + (b.today.length ? " · " + b.today.length + " player" + (b.today.length === 1 ? "" : "s") : "");
  $("hboard-today").innerHTML = b.today.length ? '<table class="tbl"><thead><tr><th class="n">#</th><th>Name</th><th class="n">Points per move</th><th>Against ' + esc(D.name) + '</th><th class="n hide-s">Score</th></tr></thead><tbody>' +
    b.today.slice(0, 30).map((r, i) => '<tr class="' + (mine && mine.id === r.id ? "me" : "") + '"><td class="n">' + (i + 1) + "</td><td>" + esc(r.name) + (r.addr ? '<span class="who">' + esc(short(r.addr)) + "</span>" : "") + '</td><td class="n">' + r.ppm.toFixed(2) + "</td><td>" + out[r.outcome] + '</td><td class="n hide-s">' + r.you + "–" + r.them + "</td></tr>").join("") + "</tbody></table>"
    : '<p class="cap">Nobody is on today\'s board yet. Finish a game and put your name on it.</p>';
  $("hboard-all").innerHTML = b.all.length ? '<table class="tbl"><thead><tr><th>Name</th><th class="n">Days</th><th class="n">Beat it</th><th class="n">Tied</th><th class="n">Lost</th><th class="n">Points per move</th></tr></thead><tbody>' +
    b.all.slice(0, 30).map((x) => "<tr><td>" + esc(x.name) + (x.addr ? '<span class="who">' + esc(short(x.addr)) + "</span>" : "") + '</td><td class="n">' + x.days + '</td><td class="n">' + x.beat + '</td><td class="n">' + x.tied + '</td><td class="n">' + x.lost + '</td><td class="n">' + x.ppm.toFixed(2) + "</td></tr>").join("") + "</tbody></table>" : '<p class="cap">No one yet.</p>';
  const realm = chain ? '<a href="' + esc(chain.page) + '"><code>' + esc(chain.realm.replace(/^gno\.land\/r\/g1[0-9a-z]+\//, "r/…/")) + "</code></a>" : "";
  $("hboard-chain").innerHTML = "This server scores every game itself: it plays the program's moves again from the moves you made and counts the points. Names are what players typed. " +
    (!chain ? "" : chain.live ? "The board is written on chain to " + realm + " by this server's key " + esc(short(chain.sender || "")) + " (the realm shows it as the sender), at most one transaction a minute" + (chain.pending ? "; " + chain.pending + " row" + (chain.pending === 1 ? "" : "s") + " still to send" : "") + "."
      : "The board is kept on this server and is not yet on chain: the realm that will hold it, " + realm + ", waits for the testnet's package approval.");
}
async function loadDaily() {
  try { D = await api("/api/eco/daily"); } catch (e) { D = null; }
  return D;
}
async function gameMove(m) {
  if (G.busy || !G.opp || G.theirs.length >= G.len) return;
  G.busy = true; renderGame();
  const mine = G.mine.slice(0, G.theirs.length) + m;
  try {
    const r = await api("/api/eco/game/move", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ opp: G.opp, game: G.game, mine }) });
    if (typeof r.moves !== "string" || r.moves.length !== mine.length || !r.moves.startsWith(G.theirs)) throw new Error("the server's answer did not continue this game");
    G.mine = mine; G.theirs = r.moves; G.name = r.name || G.name; $("game-err").hidden = true;
  } catch (e) { const x = $("game-err"); x.textContent = cap1(e.message) + "."; x.hidden = false; }
  G.busy = false; renderGame();
  if (G.theirs.length >= G.len) endGame();
}
// the visitor's moves as a rule in plain words: what they did first, after the opponent cooperated and after it defected
function ruleOf(mine, theirs) {
  const n = mine.length, notes = [];
  if (!mine.includes("D")) return { rule: "Always cooperate.", notes };
  if (!mine.includes("C")) return { rule: "Always defect.", notes };
  const fd = theirs.indexOf("D");
  if (fd >= 0 && fd < n - 1 && !mine.slice(0, fd + 1).includes("D") && !mine.slice(fd + 1).includes("C")) return { rule: "Cooperate until the opponent defects once, then defect for the rest of the match.", notes };
  const after = { C: { C: 0, D: 0 }, D: { C: 0, D: 0 } };
  for (let t = 1; t < n; t++) after[theirs[t - 1]][mine[t]]++;
  const say = (k, unseen) => {
    const c = after[k].C, d = after[k].D;
    if (!c && !d) { notes.push("The opponent never " + (k === "C" ? "cooperated" : "defected") + ", so the rule's answer to that (" + unseen + ") is a guess: change it in the box if you would play otherwise."); return unseen; }
    const q = d / (c + d);
    if (q >= 0.8) return "defect"; if (q <= 0.2) return "cooperate";
    return "defect " + Math.round(q * 10) * 10 + "% of the time, at random";
  };
  const first = mine[0] === "C" ? "Cooperate" : "Defect";
  const ac = say("C", "cooperate"), ad = say("D", "defect back");
  let rule = first + " on the first move. After the opponent cooperates, " + ac + ". After the opponent defects, " + ad + ".";
  if (first === "Cooperate" && ac === "cooperate" && (ad === "defect" || ad === "defect back")) rule = "Cooperate on the first move, then copy the opponent's last move (Tit for Tat).";
  return { rule, notes };
}
// a short name for a rule ruleOf wrote: "My Tit for Tat", "Nice Forgiver", "Wary 60% Retaliator"
function nameOfRule(rule) {
  if (/Tit for Tat/.test(rule)) return "My Tit for Tat";
  if (/^Always cooperate/.test(rule)) return "My Always Cooperate";
  if (/^Always defect/.test(rule)) return "My Always Defect";
  if (/^Cooperate until the opponent defects once/.test(rule)) return "My Grudger";
  const m = /^(Cooperate|Defect) on the first move\. After the opponent cooperates, ([^.]+)\. After the opponent defects, ([^.]+)\./.exec(rule);
  if (!m) return "My strategy";
  const q = (s) => { const x = /defect (\d+)%/.exec(s); return x ? x[1] + "% " : ""; };
  const onD = /^cooperate/.test(m[3]) ? "Forgiver" : q(m[3]) + "Retaliator";
  const onC = /^cooperate/.test(m[2]) ? "" : " and " + q(m[2]) + "Exploiter";
  return ((m[1] === "Cooperate" ? "Nice " : "Wary ") + onD + onC).replace(/\s+/g, " ").slice(0, 40);
}
// the Gno body of a rule ruleOf wrote (it only writes these shapes), so the page can forecast it without the AI writer
function bodyOfRule(rule) {
  if (/Tit for Tat/.test(rule)) return "if len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]";
  if (/^Always cooperate/.test(rule)) return "return C";
  if (/^Always defect/.test(rule)) return "return D";
  if (/^Cooperate until the opponent defects once/.test(rule)) return "if defections(theirs) > 0 {\n\treturn D\n}\nreturn C";
  const m = /^(Cooperate|Defect) on the first move\. After the opponent cooperates, ([^.]+)\. After the opponent defects, ([^.]+)\./.exec(rule);
  if (!m) return null;
  const mv = (s) => { if (/^cooperate/.test(s)) return "C"; const q = /defect (\d+)%/.exec(s); return q ? "pd.Choose(r, " + (1 - q[1] / 100).toFixed(1) + ")" : "D"; };
  return "if len(theirs) == 0 {\n\treturn " + m[1][0] + "\n}\nif theirs[len(theirs)-1] == C {\n\treturn " + mv(m[2]) + "\n}\nreturn " + mv(m[3]);
}
// one stronger rule to offer next to a weak one: nice, retaliates, forgives 1 in 10 (Generous Tit for Tat)
const VARIANT = "Cooperate on the first move. After the opponent cooperates, cooperate. After the opponent defects, defect 90% of the time, at random.";
// a rule is weak when its forecast (the replay of 1980, off chain) has it die out in every seed or end under 1% in all
const weakOf = (r) => r && r.ok && r.replay && ((r.replay.extinct && r.replay.extinct.seeds === r.replay.seeds) || (r.replay.share && r.replay.share[1] < 0.01));
async function checkRule(rule, name) {
  const body = bodyOfRule(rule);
  if (!body) return null;
  return api("/api/eco/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, body }) }).catch(() => null);
}
async function weakNote(rule) {
  const box = $("game-weak"), b2 = $("game-make2"), g = G.game;
  box.hidden = true; b2.hidden = true;
  if (MOCK || /Tit for Tat|^Always cooperate|^Cooperate until/.test(rule)) return;
  box.textContent = "Forecasting this rule in the replay of 1980 (off chain)…"; box.hidden = false;
  const r = await checkRule(rule, nameOfRule(rule));
  if (G.game !== g) return;
  if (!weakOf(r)) { box.hidden = !r || !r.ok; if (r && r.ok) box.innerHTML = "Forecast for this rule, off chain: " + esc(r.replay.headline); return; }
  box.innerHTML = "<b>This rule is a weak one.</b> Forecast, off chain: " + esc(r.replay.headline) + " A stronger variant: <b>" + esc(VARIANT) + "</b> (it cooperates, hits back, and forgives one defection in ten). Forecasting it…";
  const v = await checkRule(VARIANT, "Generous Copy");
  if (G.game !== g) return;
  box.innerHTML = "<b>This rule is a weak one.</b> Forecast, off chain: " + esc(r.replay.headline) + " A stronger variant: <b>" + esc(VARIANT) + "</b> (it cooperates, hits back, and forgives one defection in ten)." + (v && v.ok ? " Its forecast: " + esc(v.replay.headline) : "");
  b2.hidden = false;
}
async function endGame() {
  const [a, b] = gameScore(), n = G.theirs.length, best = 3 * n;
  $("game-end").hidden = false;
  $("game-result").innerHTML = "<b>You " + a + ", " + esc(G.name) + " " + b + "</b> in " + n + " rounds." + (a > b ? " You beat it in this match; in a population, what counts is how well a program does against everyone." : a === b ? " A draw." : "") + " Cooperating on every round both ways would have given " + best + " each.";
  const { rule, notes } = ruleOf(G.mine, G.theirs);
  if (G.mine.at(-1) === "D" && G.mine.slice(0, -1).split("").filter((m) => m === "C").length >= (n - 1) * 0.7) notes.push("You defected in the last round. A program cannot plan that: league matches end at a move between 100 and 199 that no program knows.");
  $("game-rule").innerHTML = "As a program, the way you played reads: <b>" + esc(rule) + "</b>";
  $("game-rule-note").textContent = notes.join(" ");
  G.rule = rule;
  weakNote(rule);
  postResult();
  $("game-like").textContent = "Comparing your moves with the fifteen programs of 1980…";
  try {
    const r = await api("/api/eco/game/like", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game: G.game, mine: G.mine, theirs: G.theirs }) });
    const all = [...r.like, { name: "Always Cooperate", agree: [...G.mine].filter((m) => m === "C").length }, { name: "Always Defect", agree: [...G.mine].filter((m) => m === "D").length }].sort((x, y) => y.agree - x.agree);
    const top = all[0], same = all.filter((x) => x.agree === top.agree);
    $("game-like").innerHTML = "You played most like <b>" + same.slice(0, 3).map((x) => esc(x.name)).join("</b>, <b>") + "</b>" + (same.length > 3 ? " and " + (same.length - 3) + " more" : "") + ": the same move in " + top.agree + " of " + n + " rounds, given the same moves before." + (all[same.length] ? ' <span class="cap">Next: ' + esc(all[same.length].name) + ", " + all[same.length].agree + " of " + n + ".</span>" : "");
  } catch (e) { $("game-like").textContent = ""; }
}
// a finished game goes to the server, which scores it again (app/daily.mjs) and keeps it for its card and the board
async function postResult() {
  const g = G.game, daily = G.daily;
  let r;
  try { r = await api("/api/eco/game/result", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ opp: G.opp, game: G.game, mine: G.mine }) }); } catch (e) { return; }
  if (G.game !== g) return;
  RES = r;
  const u = location.origin + location.pathname + "?r=" + r.id + (r.day ? "" : "&vs=" + encodeURIComponent(r.opp)) + "#game";
  const head = r.outcome === "beat" ? "I beat " + r.oppName + " " + r.you + "–" + r.them : r.outcome === "tied" ? "I tied with " + r.oppName + " " + r.you + "–" + r.them : r.oppName + " beat me " + r.them + "–" + r.you;
  const text = head + (r.day ? " in today's prisoner's dilemma challenge" : " at the prisoner's dilemma") + ". " + r.oppName + " is a program that lives on gno.land. Can you beat it?";
  $("game-card").src = "/og.png?r=" + r.id; $("game-share").hidden = false;
  $("game-x").href = "https://x.com/intent/post?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(u);
  $("game-challenge-btn").onclick = async () => {
    const b = $("game-challenge-btn");
    if (navigator.share) { try { await navigator.share({ title: head + " · Arena of Realms", text, url: u }); return; } catch {} }
    try { await navigator.clipboard.writeText(u); b.textContent = "Link copied"; setTimeout(() => { b.textContent = "Challenge a friend"; }, 2000); } catch { prompt("Copy this link:", u); }
  };
  if (daily && r.day) {
    try { if (!playedToday()) localStorage.setItem("arena:daily:" + D.date, JSON.stringify({ id: r.id, you: r.you, them: r.them })); } catch {}
    $("board-name").value = localStorage.getItem("arena:name") || ""; $("board-addr").value = localStorage.getItem("arena:addr") || "";
    $("board-err").hidden = true; $("board-form").hidden = false;
  }
}
$("board-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if (!RES) return;
  const name = $("board-name").value.trim(), addr = $("board-addr").value.trim(), b = $("board-go");
  b.disabled = true;
  try {
    const r = await api("/api/eco/game/board", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: RES.id, key: RES.key, name, addr }) });
    try { localStorage.setItem("arena:name", name); localStorage.setItem("arena:addr", addr); localStorage.setItem("arena:daily:" + D.date, JSON.stringify({ id: r.id, you: r.you, them: r.them })); } catch {}
    $("board-form").hidden = true;
    $("game-card").src = "/og.png?r=" + r.id + "&n=1";
    renderBoard(r.board, D.chain);
    $("hboard").scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
  } catch (e) { const x = $("board-err"); x.textContent = cap1(e.message) + "."; x.hidden = false; }
  b.disabled = false;
});
$("game-mode").addEventListener("click", () => { if (G.daily) { const v = $("game-opp").value || G.opps[0]?.id; startGame(v); } else startDaily(); });
async function loadGame() {
  if (MOCK) { $("game").hidden = true; return; }
  let o;
  const dp = loadDaily(), rp = Q.get("r") && /^[0-9a-f]{12}$/.test(Q.get("r")) ? api("/api/eco/game/result?id=" + Q.get("r")).catch(() => null) : null;
  try { o = await api("/api/eco/game/opponents"); } catch (e) { $("game-opp-note").textContent = "Could not read the programs: " + e.message + "."; return; }
  if (!o.ready) { $("game").hidden = true; return; }
  G.opps = o.opponents;
  // grouped by world, each group labelled with the generation its shares were read at; the line under the
  // selector says where the chosen program stands in both worlds
  const at = (w) => (o.gens && o.gens[w] ? ", generation " + fmt(o.gens[w]) : "");
  const grp = (label, xs) => xs.length ? '<optgroup label="' + esc(label) + '">' + xs.map((x) => '<option value="' + esc(x.id) + '">' + esc(x.name) + (x.note ? " (" + esc(x.note) + ")" : "") + "</option>").join("") + "</optgroup>" : "";
  // the fifteen programs of 1980 first, then entries by world; our test entries (labelled) in one group at the end
  const ent = (x) => !x.legend && !x.test, tst = o.opponents.filter((x) => !x.legend && x.test);
  $("game-opp").innerHTML = grp("The fifteen programs of 1980 (clean world" + at("clean") + ")", o.opponents.filter((x) => x.legend)) + grp("Noisy world" + at("noisy"), o.opponents.filter((x) => ent(x) && x.world === "noisy")) + grp("Clean world" + at("clean"), o.opponents.filter((x) => ent(x) && x.world !== "noisy")) + grp("Our test entries (" + tst.length + ")", tst);
  await dp;
  const shared = rp ? await rp : null;
  // a challenge link (?r=<game>): the game it shows, then the same program (today's challenge if it was today's)
  if (shared) {
    const who = shared.name || "A player", c = $("game-challenge");
    const head = shared.outcome === "beat" ? who + " beat " + shared.oppName + " " + shared.you + "–" + shared.them : shared.outcome === "tied" ? who + " tied with " + shared.oppName + " " + shared.you + "–" + shared.them : shared.oppName + " beat " + (shared.name || "a player") + " " + shared.them + "–" + shared.you;
    const same = D && shared.day === D.date;
    c.innerHTML = "<b>" + esc(head) + "</b>" + (shared.day ? " in the daily challenge of " + dayWords(shared.day) : "") + ". " + (same ? "It is still today's challenge: your turn." : shared.day ? "That day is over; here is the same program to play." : "Your turn against the same program.");
    c.hidden = false;
    if (!same && !o.opponents.some((x) => x.id === shared.opp)) { G.opps.push({ id: shared.opp, name: shared.oppName, legend: /^1980\//.test(shared.opp), note: "" }); $("game-opp").insertAdjacentHTML("afterbegin", '<option value="' + esc(shared.opp) + '">' + esc(shared.oppName) + "</option>"); }
    if (same) return startDaily();
    $("game-opp").value = shared.opp; return startGame(shared.opp);
  }
  const want = Q.get("vs") && o.opponents.some((x) => x.id === Q.get("vs")) ? Q.get("vs") : o.default;
  $("game-opp").value = want;
  if (D && D.today && !Q.get("vs")) return startDaily();
  startGame(want);
}
$("game-opp").addEventListener("change", () => startGame($("game-opp").value));
$("game-c").addEventListener("click", () => gameMove("C"));
$("game-d").addEventListener("click", () => gameMove("D"));
$("game-again").addEventListener("click", () => { if (G.daily) startDaily(); else startGame(G.opp); $("game").scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" }); });
function makeMine(rule, name) {
  ideaIn.value = rule; ideaIn.dispatchEvent(new Event("input"));
  // a name from the rule now; the writer's own name for the code replaces it when the code comes back
  nameIn.value = name; saveCode();
  $("release").scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
  $("forecast").click();
}
$("game-make").addEventListener("click", () => { if (G.rule) makeMine(G.rule, nameOfRule(G.rule)); });
$("game-make2").addEventListener("click", () => makeMine(VARIANT, "Generous Copy"));
// the claims are for builders: folded, and opened when a link points at them
// #claims opens the folded claims section; #claim-<id> also shows that claim's row (a link to one claim)
function openClaims() {
  const d = $("claims-more-wrap"); if (d) d.open = true;
  const m = /^#claim-(\d+)$/.exec(location.hash);
  if (m) showClaim(+m[1]);
}
async function showClaim(id) {
  for (let i = 0; i < 75 && !document.getElementById("claim-" + id); i++) await sleep(200);
  const tr = document.getElementById("claim-" + id);
  if (!tr) return;
  tr.hidden = false;
  for (const o of document.querySelectorAll("#claims-table tr.hl")) o.classList.remove("hl");
  tr.classList.add("hl");
  // the charts above it draw while the page loads and push it down: scroll again once they have
  for (const ms of [0, 1500, 4000]) setTimeout(() => { if (location.hash === "#claim-" + id) tr.scrollIntoView({ block: "center" }); }, ms);
}
const CLAIMS_HASH = /^#claims$|^#claim-\d+$/;
// the other builder sections are folded too: a link to one (#replays, #rooms, #league, #proof) opens it, and so does a room link (?room=)
const FOLDS = { replays: "replays-wrap", rooms: "rooms-wrap", league: "league-wrap", proof: "proof-wrap" };
function openFold(hash) {
  if (CLAIMS_HASH.test(hash)) return openClaims();
  const d = $(FOLDS[String(hash).replace(/^#/, "")] || "-"); if (d) d.open = true;
}
openFold(location.hash);
if (ROOM()) openFold("#rooms");
addEventListener("hashchange", () => openFold(location.hash));
document.addEventListener("click", (e) => { const a = e.target.closest("a[href]"); if (!a) return; const m = /(#[a-z0-9-]+)$/.exec(a.getAttribute("href")); if (m) openFold(m[1]); });
// a program's share card and its rule in plain words (the first line of its code)
async function renderShare(id, name) {
  const img = $("prog-card"), u = location.origin + location.pathname + "?p=" + encodeURIComponent(id);
  img.src = "og.png?p=" + encodeURIComponent(id); img.alt = "The share card of " + name; img.hidden = false;
  $("prog-x").href = "https://x.com/intent/post?text=" + encodeURIComponent(name + " on Arena of Realms, a prisoner's dilemma population on gno.land") + "&url=" + encodeURIComponent(u);
  $("prog-share-btn").onclick = async () => { if (navigator.share) { try { await navigator.share({ title: name + " · Arena of Realms", url: u }); } catch {} } else { try { await navigator.clipboard.writeText(u); $("prog-share-btn").textContent = "Link copied"; setTimeout(() => { $("prog-share-btn").textContent = "Share this result"; }, 2000); } catch { prompt("Copy this link:", u); } } };
  $("prog-rule").hidden = true;
  if (MOCK) return;
  const d = await api("/api/eco/describe?id=" + encodeURIComponent(id)).catch(() => null);
  if (PROG_ID !== id || !d || !d.rule) return;
  $("prog-rule").innerHTML = "Its rule, in the first line of its code: <i>" + esc(d.rule) + "</i> " + (d.legend ? "" : '<a href="?vs=' + encodeURIComponent(id) + '#game">Play against it</a>.');
  $("prog-rule").hidden = false;
}

// ---------- seasons: season 2 live, season 1 full and kept as history ----------
// which season the page shows (VIEW1); at boot, before the first read
let S2N = null;
async function seasonView() {
  if (!S2() || MOCK) return;
  const lg = await apiRaw("/api/eco/league").catch(() => null);
  S2N = lg ? Math.max(0, lg.size - 15) : null;
  const p = Q.get("p");
  if (Q.get("season") === "1" || S2N === 0) VIEW1 = true;
  else if (p && !p.startsWith("1980/") && Q.get("season") !== "2") {
    // a program of season 1: its page reads season 1
    const w = await apiRaw("/api/eco/s1/where?path=" + encodeURIComponent(p)).catch(() => null);
    if (w && w.league && w.league.i != null) VIEW1 = true;
  }
}
async function loadSeason() {
  if (!S2() || MOCK) return;
  const A = admin(), g = (p) => '<a href="' + esc(gnoweb("gno.land/r/" + A + "/" + p)) + '">' + esc(p) + "</a>";
  // the hero's noisy-world story is season 1's (noisy/ecology and its claims); the population below is season 2's
  const nl = $("noisy-lede");
  if (nl && S2V()) nl.innerHTML = nl.innerHTML.replace(/the claims of the shared noisy population below recompute the same generations from the same matches and give the same figures\./, "season 1's claims (checked/ecology) recompute the same generations from the same matches and give the same figures. The noisy population below is season 2's, which started again from the 1980 mix.");
  let s1 = null, room = null;
  try { [s1, room] = await Promise.all([apiRaw("/api/eco/s1/live").catch(() => null), apiRaw("/api/eco/s1/room").catch(() => null)]); } catch {}
  const end = (w, label) => (w ? label + "'s last claim reaches generation " + fmt(w.gen) + ", with " + fmt(w.alive) + " of " + fmt(w.members) + " programs alive" + (w.programs && w.programs[0] ? ", led by " + esc(w.programs[0].name) + " (" + pct(w.programs[0].share) + ")" : "") : "");
  const ends = s1 ? [end(s1.clean, "its clean population"), end(s1.noisy, "its noisy population")].filter(Boolean).join("; ") : "";
  const rc = room && room.clean, rn = room && room.noisy, full = rc && rc.entries >= rc.max && (!rn || rn.entries >= rn.max);
  const held = rc ? (rn && rn.entries !== rc.entries ? fmt(rc.entries) + " and " + fmt(rn.entries) : fmt(rc.entries) + " each") + " of their " + fmt(rc.max) + " entries" : "";
  const lead = "<b>Season 1 is full" + (full || !held ? "" : " for new programs") + "; new programs go to season 2, which started fresh from the 1980 mix.</b> ";
  const s1txt = "Season 1's two leagues (" + g("ecoleague/v1") + ", " + g("noisy/league") + ") hold " + (held || "their entries") + " after the 15 programs of 1980" + (full ? "" : "; this app sends new programs to season 2") +
    ". They stay on chain with every match and every claim (" + g("checked/ecology") + ")" + (ends ? "; " + ends : "") + ". ";
  const s2txt = "Season 2 (" + g("season2/league") + ", " + g("season2/noisy") + ", " + g("season2/claims") + ") started fresh because season 1's entries call season 1's leagues only. It has room for 1,000 entries; 45 play in the field at a time, and when a join takes the field over 45, one entry that is not among the newest 10 retires: a builder's test entry first, else the one with the lowest points per move against the field.";
  const here = VIEW1 ? (S2N === 0 ? "Season 2 has no entries yet, so this page shows season 1. " : Q.get("p") && Q.get("season") !== "1" ? "This program is in season 1, so this page shows season 1 (<a href=\"./\">season 2's page</a>). " : "This page shows season 1 (<a href=\"./\">season 2's page</a>). ")
    : "This page shows season 2 (" + fmt(S2N || 0) + " " + ((S2N || 0) === 1 ? "entry" : "entries") + " so far; <a href=\"?season=1\">season 1's page</a>). ";
  const el = $("season-line");
  el.innerHTML = lead + here + s1txt + s2txt;
  el.hidden = false;
}

// ---------- boot ----------
for (const [id, mode] of [["x-runs", "runs"], ["x-lin", "lin"]]) $(id).addEventListener("click", () => { XMODE = mode; $("x-runs").setAttribute("aria-pressed", String(mode === "runs")); $("x-lin").setAttribute("aria-pressed", String(mode === "lin")); renderPop(); });
let rz = 0, lastW = innerWidth;
addEventListener("resize", () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(() => { renderPop(); REDRAW.prog?.(); REDRAW.replay?.(); REDRAW.nreplay?.(); REDRAW.fc?.(); REDRAW.fcn?.(); REDRAW.npop?.(); }, 150); });
(async () => {
  if (MOCK) { $("mockbar").hidden = false; for (const a of document.querySelectorAll('a[href="./"]')) a.href = HOME; }
  try { CFG = { ...CFG, ...(await api("/api/config")) }; } catch {}
  if (Q.get("p")) { $("prog").hidden = false; $("hero").hidden = $("first").hidden = true; }
  await seasonView();
  loadLive(); loadGame();
  await loadPop();
  renderLive();
  route(false);
  showMismatch();
  loadLeague(); loadProof(); loadRigour(); loadQuota(); loadReplays(); loadClaims(); loadRooms(); loadNoisy(); loadNoisyPop(); loadNoisyParity(); loadSeason();
  const pending = (() => { try { return JSON.parse(load("eco:job") || "null"); } catch { return null; } })();
  if (pending && Date.now() - pending.t < 120 * 60_000 && !MOCK) {
    busy(true, "enter");
    followJob(pending.job, pending.path, EXPECT, ELABELS).catch((e) => fail(e.message)).finally(() => busy(false, "enter"));
  }
})();
