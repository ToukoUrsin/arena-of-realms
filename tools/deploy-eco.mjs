// deploy-eco.mjs: deploys the ecology (p/replicator, r/ecoleague/v1,
// r/ecology/v1, r/rps/v1; --only replay: r/ecology/v2), plays the league's founding queue (the 15 programs
// of 1980) and the ecology's founding run (1,000 generations), then enters the
// demo programs below (labelled ours: they are deployed under this key, which
// is in the league's builders list) and records how long each took from deploy
// to its result in the population. Every transaction is appended to the log as
// one JSON line; steps already in the log are skipped, so a run can resume.
//
//   hsec exec --only GNO_KEYBASE_PASSWORD -- node tools/deploy-eco.mjs \
//     --rpc https://rpc.onyx.testnets.gno.land:443 --chain onyx-1 \
//     --log gno/deploy-log.jsonl --budget 27 [--only addpkg,found,demo]
//
// --only claims deploys p/claimcheck, r/checked/ecology and r/checked/hashchain;
// --only season2 deploys season 2's leagues and claims (r/season2/league, r/season2/noisy,
// r/season2/claims) and plays the 15 programs of 1980 into both leagues;
// --only noisy deploys and plays the noisy world (see below); --only addecology deploys
// r/addecology (the how-to realm: p/replicator in a game of your own); --only addclaimcheck deploys
// r/addclaimcheck (the same for p/claimcheck); --only humans deploys r/humans/v1 (the daily challenge's board
// of people, app/daily.mjs); --no-wait submits a package and does not wait for its approval; --floor N stops
// before the key's balance falls under N GNOT.
// --key (default tavern) pays and deploys; --home is gnokey's home (default
// gnokey's own). The packages' paths are under the admin address, so on
// onyx-1 the key must be tavern; a local gnodev accepts any key.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { wrap } from "./wrap.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith("--") ? [...a, [x.slice(2), all[i + 1]]] : a), []));
const RPC = args.rpc || "http://127.0.0.1:26657";
const CHAIN = args.chain || "dev";
const LOG = path.resolve(args.log || "deploy-log.jsonl");
const BUDGET = Math.round(Number(args.budget || 27) * 1e6); // ugnot, gross outflow from the key
const ONLY = args.only ? new Set(args.only.split(",")) : null;
const KEY = args.key || "tavern";
// --redo replicator,ecoleague,...: submit those packages again (a parked package may be replaced by its submitter)
const REDO = args.redo ? args.redo.split(",") : [];
// the storage deposit ceiling of an addpkg; the chain charges only what the package uses
const PKG_DEPOSIT = Math.round(Number(args.deposit || 40) * 1e6);
const HOME = args.home ? ["-home", args.home] : [];
const GNOKEY = process.env.GNOKEY || path.join(os.homedir(), ".gno/bin/gnokey");
const PW = process.env.GNO_KEYBASE_PASSWORD;
if (!PW) throw new Error("GNO_KEYBASE_PASSWORD is not set");

const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const PKGS = [
  ["replicator", `gno.land/p/${ADMIN}/replicator`],
  ["ecoleague", `gno.land/r/${ADMIN}/ecoleague/v1`],
  ["ecology", `gno.land/r/${ADMIN}/ecology/v1`],
  ["rps", `gno.land/r/${ADMIN}/rps/v1`],
];
const LEAGUE = PKGS[1][1], ECO = PKGS[2][1];
// ecology/v2: each entry's own replay of 1980 from generation 0 (deployed with --only replay)
const ECO2 = `gno.land/r/${ADMIN}/ecology/v2`;
const CAP = 3_000_000_000;
// Demo entries, deployed under the paying key's address.
const DEMOS = [
  { slug: "ecotf2t", name: "Tit for Two Tats", body: "// defect only after two defections in a row: the sample program of 1980\nn := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nreturn C" },
  { slug: "ecoalld", name: "Always Defect", body: "return D" },
];

const done = new Map();
if (fs.existsSync(LOG)) for (const l of fs.readFileSync(LOG, "utf8").split("\n")) if (l.trim()) { const j = JSON.parse(l); if (j.ok && j.step) done.set(j.step, j); }
function log(rec) { fs.appendFileSync(LOG, JSON.stringify({ time: new Date().toISOString(), chain: CHAIN, ...rec }) + "\n"); }
// gnokey with the home flag after the subcommand path
function gk(sub, rest, input) {
  try { return { ok: true, out: execFileSync(GNOKEY, [...sub, ...HOME, ...rest], { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], maxBuffer: 64 << 20 }) }; }
  catch (e) { return { ok: false, out: String(e.stdout || "") + String(e.stderr || "") }; }
}
const num = (re, s) => { const m = re.exec(s); return m ? Number(m[1]) : null; };
const ADDR = (() => { const m = new RegExp(`\\d+\\. ${KEY} \\(local\\) - addr: (g1\\w+)`).exec(gk(["list"], []).out); if (!m) throw new Error("no key " + KEY); return m[1]; })();
const balance = (a) => num(/"(\d+)ugnot"/, gk(["query"], ["-remote", RPC, `bank/balances/${a}`]).out) ?? 0;
function gasPrice() {
  const r = gk(["query"], ["-remote", RPC, "auth/gasprice"]);
  const gas = num(/"gas": "(\d+)"/, r.out), price = num(/"price": "(\d+)ugnot"/, r.out);
  return gas && price ? price / gas : 0.001;
}
function qeval(expr) {
  const r = gk(["query"], ["-remote", RPC, "-data", expr, "vm/qeval"]);
  const m = /data: \(("(?:[^"\\]|\\.)*"|-?\d+) (?:string|int)\)/.exec(r.out);
  if (!m) throw new Error("qeval " + expr + ": " + r.out.slice(0, 400));
  return m[1].startsWith('"') ? JSON.parse(m[1]) : Number(m[1]);
}
const qfile = (p) => { const r = gk(["query"], ["-remote", RPC, "-data", p, "vm/qfile"]); return r.ok && !/error|not found|not available/i.test(r.out.split("\n").slice(0, 3).join(" ")); };
// On onyx-1 (inert code submission) a new package is parked until the gpao
// approver enables it; its verdicts are published on the gpas status page.
async function verdict(p, since = 0) {
  if (CHAIN !== "onyx-1") return "";
  try {
    const html = await (await fetch("https://gpas.onyx.testnets.gno.land/?path=" + encodeURIComponent(p), { signal: AbortSignal.timeout(15000) })).text();
    const m = new RegExp(p.replace(/[.\/]/g, "\\$&") + "</a></td><td>([^<]*)</td><td>([^<]*)</td>").exec(html);
    return m && Date.parse(m[2]) >= since ? m[1] : ""; // a verdict older than this submission is about an earlier one
  } catch { return ""; }
}
async function waitLive(p, maxSec = 1800, since = Date.now()) {
  const t0 = Date.now();
  let i = 0;
  while (!qfile(p)) {
    if (Date.now() - t0 > maxSec * 1000) throw new Error("package never went live: " + p + " (gpas: " + (await verdict(p)) + ")");
    if (++i % 5 === 0) { const v = await verdict(p, since - 120_000); if (v && v !== "passed" && !/queued|pending|review/i.test(v)) throw new Error("the approver refused " + p + ": " + v); }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return (Date.now() - t0) / 1000;
}

if (!done.has("eco:baseline")) { const b = { step: "eco:baseline", ok: true, key: KEY, address: ADDR, balance: balance(ADDR) }; log(b); done.set("eco:baseline", b); }
const BASE = done.get("eco:baseline").balance;
const realSpent = () => BASE - balance(ADDR);
// --floor N: stop before the key's balance drops below N GNOT
const FLOOR = Math.round(Number(args.floor || 0) * 1e6);
function floor() { const b = balance(ADDR); if (FLOOR && b < FLOOR) throw new Error(`balance ${b / 1e6} GNOT is below the floor ${FLOOR / 1e6}`); }
console.error(`${KEY} ${ADDR}: balance ${(balance(ADDR) / 1e6).toFixed(3)} GNOT, spent since the baseline ${(realSpent() / 1e6).toFixed(3)}, budget ${BUDGET / 1e6}`);

// tx simulates first (free) to size gas, then broadcasts with a margin. The
// budget is checked against the key's live balance (deposits of packages are
// charged when the chain enables them, not in the addpkg result).
async function tx(step, kind, rest, { margin = 1.3, deposit = 0 } = {}) {
  if (done.has(step)) return done.get(step);
  const tail = ["-chainid", CHAIN, "-remote", RPC, "--insecure-password-stdin", ...(deposit ? ["-max-deposit", deposit + "ugnot"] : [])];
  const price = gasPrice();
  const sim = gk(["maketx", kind], [...tail, ...rest, "-gas-wanted", String(CAP), "-gas-fee", Math.ceil(CAP * price) + "ugnot", "-simulate", "only", KEY], PW + "\n");
  const est = num(/GAS USED:\s+(\d+)/, sim.out);
  if (!sim.ok || !est) { log({ step, key: KEY, kind, ok: false, phase: "simulate", error: sim.out.slice(-1500) }); throw new Error(`${step}: simulation failed:\n${sim.out.slice(-1500)}`); }
  const storageEst = num(/STORAGE FEE:\s+(\d+)ugnot/, sim.out) || 0;
  // a seed draw simulates far below what it uses in its block, so every tx gets at least 30M gas (0.03 GNOT)
  const gasWanted = Math.min(CAP, Math.max(30_000_000, Math.ceil(est * margin) + 2_000_000));
  const fee = Math.ceil(gasWanted * price);
  const s = realSpent();
  if (s + fee + storageEst > BUDGET) throw new Error(`${step}: would exceed the budget (${(s + fee + storageEst) / 1e6} GNOT > ${BUDGET / 1e6}); write the need in docs/ecology-status.md`);
  const t0 = Date.now();
  const r = gk(["maketx", kind], [...tail, ...rest, "-gas-wanted", String(gasWanted), "-gas-fee", fee + "ugnot", "-simulate", "skip", KEY], PW + "\n");
  const rec = { step, key: KEY, kind, ok: r.ok && /OK!/.test(r.out), hash: (/TX HASH:\s+(\S+)/.exec(r.out) || [])[1] || null, height: num(/HEIGHT:\s+(\d+)/, r.out),
    gasWanted, gasUsed: num(/GAS USED:\s+(\d+)/, r.out), fee, storageDelta: num(/STORAGE DELTA:\s+(-?\d+)/, r.out), storageFee: num(/STORAGE FEE:\s+(-?\d+)ugnot/, r.out) || 0,
    ms: Date.now() - t0, args: rest.filter((x) => !x.startsWith("/")).join(" ").slice(0, 300) };
  if (!rec.ok) rec.error = r.out.slice(-1500);
  log(rec);
  if (!rec.ok) throw new Error(`${step}: tx failed:\n${r.out.slice(-1500)}`);
  console.error(`${step}: height ${rec.height}, gas ${rec.gasUsed}, storage ${rec.storageDelta} B, spent ${(realSpent() / 1e6).toFixed(3)} GNOT`);
  done.set(step, rec);
  return { ...rec, fresh: true };
}
const call = (pkg, func, ...a) => ["-pkgpath", pkg, "-func", func, ...a.flatMap((x) => ["-args", String(x)])];
function stage(dir) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "eco-pkg-"));
  for (const f of fs.readdirSync(dir)) if (!f.endsWith("_test.gno") && fs.statSync(path.join(dir, f)).isFile()) fs.copyFileSync(path.join(dir, f), path.join(d, f));
  return d;
}
async function deployPkg(step, pkg, dir) {
  if (qfile(pkg) && !done.has(step)) { console.error(step + ": already on chain"); return; }
  const since = Date.now();
  const r = await tx(step, "addpkg", ["-pkgpath", pkg, "-pkgdir", stage(dir)], { deposit: PKG_DEPOSIT });
  if (r && "no-wait" in args) { console.error(step + ": submitted at height " + r.height + "; not waiting for approval (--no-wait)"); return; }
  if (r) { const s = await waitLive(pkg, 1800, r.fresh ? since : 0); if (r.fresh) log({ step: step + ":live", ok: true, pkgpath: pkg, liveAfterSec: s }); }
}
const nextStep = (prefix) => { let i = 1; while (done.has(prefix + i)) i++; return prefix + i; };
// the league's queue: Play until no match is left, halving the matches per tx after an out-of-gas
async function playLeague(tag, L = LEAGUE, pre = "eco") {
  let k = 40, oog = 0;
  for (let guard = 0; guard < 400 && qeval(L + ".Left()") > 0; guard++) {
    floor();
    try { await tx(nextStep(`${pre}:${tag}:league:`), "call", call(L, "Play", k), { deposit: 3_000_000, margin: pre === "noisy" ? 1.15 : 1.3 }); }
    catch (e) {
      if (!/out of gas/i.test(String(e.message))) throw e;
      if (++oog <= 1) continue; // once at the same k: simulations can miss
      if (k > 1) { k = Math.floor(k / 2); oog = 0; continue; }
      throw e;
    }
    oog = 0;
  }
}
async function playEcology(tag, E = ECO, pre = "eco") {
  for (let guard = 0; guard < 20; guard++) {
    floor();
    const st = JSON.parse(qeval(E + ".StateJSON()"));
    if (st.started && st.left <= 0 && st.leagueDone <= st.programs.length) return st;
    if (!st.started && st.leagueDone < 15) throw new Error("the league has not finished its founding queue");
    await tx(nextStep(`${pre}:${tag}:ecology:`), "call", call(E, "Play", 100000), { deposit: 6_000_000, margin: pre === "noisy" ? 1.15 : 1.3 });
  }
  return JSON.parse(qeval(E + ".StateJSON()"));
}

for (const name of REDO) for (const s of [...done.keys()]) if (s === "eco:addpkg:" + name || s.startsWith("eco:addpkg:" + name + ":") || s === name) done.delete(s);
if (!ONLY || ONLY.has("addpkg")) {
  for (const [name, pkg] of PKGS) await deployPkg("eco:addpkg:" + name, pkg, path.join(ROOT, "gno", pkg.replace(/^gno\.land\//, "")));
  // rps runs no generations in init (init runs in the approver's enable tx); its first 1,000 here
  if (qeval(PKGS[3][1] + ".Gens()") === 0) await tx("eco:rps:advance", "call", call(PKGS[3][1], "Advance", 1000));
}
if (!ONLY || ONLY.has("found")) {
  await playLeague("found");
  const st = await playEcology("found");
  log({ step: "eco:found:state", ok: true, gen: st.gen, programs: st.programs.length });
}
if (!ONLY || ONLY.has("demo")) {
  for (const d of DEMOS) {
    if (done.has(`eco:demo:${d.slug}:result`)) continue;
    const w = wrap({ name: d.name, slug: d.slug, author: ADDR, body: d.body, eco: true });
    const t0 = Date.now();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eco-demo-"));
    for (const [f, src] of Object.entries(w.files)) fs.writeFileSync(path.join(dir, f), src);
    await deployPkg(`eco:demo:${d.slug}:addpkg`, w.path, dir);
    await tx(`eco:demo:${d.slug}:enter`, "call", call(w.path, "Enter"));
    if (!done.has(`eco:demo:${d.slug}:forecast`)) { // the free qeval forecast, before the league draws its seed
      const f = JSON.parse(qeval(`${ECO}.Forecast("${w.path}",0)`));
      const r = { step: `eco:demo:${d.slug}:forecast`, ok: true, path: w.path, share: f.share, peak: f.peak, peakGen: f.peakGen, extinctGen: f.extinctGen, taker: f.taker, gens: f.gens };
      log(r); done.set(r.step, r);
    }
    await playLeague("demo:" + d.slug);
    await playEcology("demo:" + d.slug);
    const p = JSON.parse(qeval(`${ECO}.ProgJSON("${w.path}")`)).program;
    log({ step: `eco:demo:${d.slug}:result`, ok: true, path: w.path, seconds: Math.round((Date.now() - t0) / 1000), share: p.share, peak: p.peak, peakGen: p.peakGen, extinctGen: p.extinctGen, taker: p.taker });
  }
}
if (ONLY && ONLY.has("replay")) {
  await deployPkg("eco:addpkg:ecology2", ECO2, path.join(ROOT, "gno", ECO2.replace(/^gno\.land\//, "")));
  // one Play runs one entry's 1,000 generations (about 1.25B gas); anyone may call it
  for (let guard = 0; guard < 100; guard++) {
    const st = JSON.parse(qeval(ECO2 + ".StateJSON()"));
    if (st.left <= 0 && st.queued >= st.leagueDone) break; // queued: league members looked at
    if (st.left <= 0 && st.leagueDone < 15) break;
    await tx(nextStep("eco:replay:play:"), "call", call(ECO2, "Play", 1000), { deposit: 6_000_000, margin: 1.15 });
  }
  log({ step: "eco:replay:state", ok: true, ...JSON.parse(qeval(ECO2 + ".StateJSON()")) });
}
// --only rooms: r/ecology/rooms (class rooms that rank their entries by the replays already on chain) and
// its demo room of the builder's own test entries (they are labelled as builder tests in its name)
if (ONLY && ONLY.has("rooms")) {
  const RM = `gno.land/r/${ADMIN}/ecology/rooms`;
  floor(); await deployPkg("rooms:addpkg", RM, path.join(ROOT, "gno/r", ADMIN, "ecology/rooms"));
  const demo = "Builder tests (demo room)";
  if (!/builder-tests-demo-room-1/.test(String(qeval(RM + ".RoomsJSON()")))) await tx("rooms:demo:create", "call", call(RM, "Create", demo), { deposit: 1_000_000 });
  const paths = String(args["room-entries"] || "").split(",").filter(Boolean);
  if (paths.length) await tx("rooms:demo:join:" + paths.length, "call", call(RM, "JoinMany", "builder-tests-demo-room-1", paths.join(",")), { deposit: 2_000_000 });
}
// --only claims: p/claimcheck (optimistic checking of any step function), r/checked/ecology (the
// ecology's runs as claims) and r/checked/hashchain (a second user of the package)
if (ONLY && ONLY.has("claims")) {
  for (const [name, pkg] of [["claimcheck", `gno.land/p/${ADMIN}/claimcheck`], ["ecology", `gno.land/r/${ADMIN}/checked/ecology`], ["hashchain", `gno.land/r/${ADMIN}/checked/hashchain`]]) {
    floor(); await deployPkg("claims:addpkg:" + name, pkg, path.join(ROOT, "gno", pkg.replace(/^gno\.land\//, "")));
  }
}
// --only humans: r/humans/v1, where the app's server writes the daily challenge's board (before season 2, so
// "--only humans,season2" submits it and then waits for season 2's realms)
if (ONLY && ONLY.has("humans")) { floor(); await deployPkg("extra:addpkg:humans", `gno.land/r/${ADMIN}/humans/v1`, path.join(ROOT, "gno/r", ADMIN, "humans/v1")); }
// --only season2: season 2 (gno/r/ADMIN/season2): its two leagues, a field of 45 live entries with room for 1,000,
// and its claims realm; then each league's founding queue (the 15 programs of 1980). The server posts the founding
// population claim itself once the app runs with ECO_SEASON=2.
if (ONLY && ONLY.has("season2")) {
  const SP = (s) => `gno.land/r/${ADMIN}/season2/${s}`;
  for (const name of ["league", "noisy", "claims"]) { floor(); await deployPkg("season2:addpkg:" + name, SP(name), path.join(ROOT, "gno", SP(name).replace(/^gno\.land\//, ""))); }
  await playLeague("season2:found", SP("league"), "clean");
  await playLeague("season2:found", SP("noisy"), "noisy");
}
if (ONLY && ONLY.has("addecology")) { floor(); await deployPkg("extra:addpkg:addecology", `gno.land/r/${ADMIN}/addecology`, path.join(ROOT, "gno/r", ADMIN, "addecology")); }
// --only addclaimcheck: r/addclaimcheck, the smallest realm that uses p/claimcheck (its machine, Book, Post and Check)
if (ONLY && ONLY.has("addclaimcheck")) { floor(); await deployPkg("extra:addpkg:addclaimcheck", `gno.land/r/${ADMIN}/addclaimcheck`, path.join(ROOT, "gno/r", ADMIN, "addclaimcheck")); }
// --only noisy: the noisy world (r/noisy/league, r/noisy/ecology, r/noisy/replay), its founding,
// the builder's re-entries of the clean league's entries (gno/r/ADMIN/noisy/e/*, in the clean league's
// order, from ref/noisy/v1-entries.json), and each member's own noisy replay.
if (ONLY && ONLY.has("noisy")) {
  const NP = (s) => `gno.land/r/${ADMIN}/noisy/${s}`;
  const NL = NP("league"), NE = NP("ecology"), NR = NP("replay");
  for (const [name, pkg] of [["league", NL], ["ecology", NE], ["replay", NR]]) { floor(); await deployPkg("noisy:addpkg:" + name, pkg, path.join(ROOT, "gno", pkg.replace(/^gno\.land\//, ""))); }
  await playLeague("found", NL, "noisy");
  const st0 = await playEcology("found", NE, "noisy");
  if (!done.has("noisy:found:state")) { const r = { step: "noisy:found:state", ok: true, gen: st0.gen, programs: st0.programs.length }; log(r); done.set(r.step, r); }
  const order = JSON.parse(fs.readFileSync(path.join(ROOT, "ref/noisy/v1-entries.json"), "utf8")).order.map((p) => p.split("/").pop());
  for (const slug of order) {
    if (done.has("noisy:e:" + slug + ":result")) continue;
    const p = NP("e/" + slug), t0 = Date.now();
    floor();
    await deployPkg("noisy:e:" + slug + ":addpkg", p, path.join(ROOT, "gno", p.replace(/^gno\.land\//, "")));
    await tx("noisy:e:" + slug + ":enter", "call", call(p, "Enter"));
    await playLeague("e:" + slug, NL, "noisy");
    await playEcology("e:" + slug, NE, "noisy");
    const pr = JSON.parse(qeval(NE + '.ProgJSON("' + p + '")')).program;
    const r = { step: "noisy:e:" + slug + ":result", ok: true, path: p, seconds: Math.round((Date.now() - t0) / 1000), share: pr.share, peak: pr.peak, peakGen: pr.peakGen, extinctGen: pr.extinctGen, taker: pr.taker };
    log(r); done.set(r.step, r);
  }
  for (let guard = 0; guard < 100; guard++) {
    const st = JSON.parse(qeval(NR + ".StateJSON()"));
    if (st.left <= 0 && st.queued >= st.leagueDone) break;
    if (st.left <= 0 && st.leagueDone < 15) break;
    floor();
    // the first Play queues every member's run (about 75 KB of storage, 7.6 GNOT); the deposit is a ceiling
    await tx(nextStep("noisy:replay:play:"), "call", call(NR, "Play", 1000), { deposit: 12_000_000, margin: 1.15 });
  }
  log({ step: "noisy:replay:state", ok: true, ...JSON.parse(qeval(NR + ".StateJSON()")) });
}
console.error("done; spent since the baseline " + (realSpent() / 1e6).toFixed(3) + " GNOT");
