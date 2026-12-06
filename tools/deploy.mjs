// deploy.mjs: deploys the Arena of Realms (pd, arena, the 15 legends), enters
// and marks the legends, plays the classic tournament, then enters and
// challenges one test strategy. Every transaction is appended to the log as
// one JSON line; steps already in the log are skipped, so a run can resume.
//
//   hsec exec --only GNO_KEYBASE_PASSWORD -- node tools/deploy.mjs \
//     --rpc https://rpc.onyx.testnets.gno.land:443 --chain onyx-1 \
//     --log gno/deploy-log.jsonl --budget 35
//
// Keys (gnokey keybase, one password): tavern (pd, arena, admin calls),
// tavern2 (funds the other keys), legend-<slug> (one per legend realm),
// arena-test-alld (created if missing; the test challenger).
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
const BUDGET = Math.round(Number(args.budget || 35) * 1e6); // ugnot, gross outflow from tavern + tavern2
const ONLY = args.only ? new Set(args.only.split(",")) : null;
const GNOKEY = process.env.GNOKEY || path.join(os.homedir(), ".gno/bin/gnokey");
const PW = process.env.GNO_KEYBASE_PASSWORD;
if (!PW) throw new Error("GNO_KEYBASE_PASSWORD is not set");

const legends = JSON.parse(fs.readFileSync(path.join(ROOT, "gno/legends.json"), "utf8"));
const ADMIN = legends.admin;
const PD = `gno.land/p/${ADMIN}/pd`;
const ARENA = `gno.land/r/${ADMIN}/arena`;
const CAP = 3_000_000_000;
const LEGEND_FUND = 600_000; // ugnot
const TEST_FUND = 2_000_000;

const done = new Map();
if (fs.existsSync(LOG)) for (const l of fs.readFileSync(LOG, "utf8").split("\n")) if (l.trim()) { const j = JSON.parse(l); if (j.ok && j.step) done.set(j.step, j); }
let spent = [...done.values()].filter((j) => ["tavern", "tavern2"].includes(j.key)).reduce((s, j) => s + (j.fee || 0) + (j.storageFee || 0) + (j.sent || 0), 0);

function log(rec) { fs.appendFileSync(LOG, JSON.stringify({ time: new Date().toISOString(), chain: CHAIN, ...rec }) + "\n"); }
function gk(argv, input) {
  try { return { ok: true, out: execFileSync(GNOKEY, argv, { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], maxBuffer: 64 << 20 }) }; }
  catch (e) { return { ok: false, out: String(e.stdout || "") + String(e.stderr || "") }; }
}
const num = (re, s) => { const m = re.exec(s); return m ? Number(m[1]) : null; };
function keyAddr(name) {
  const r = gk(["list"]);
  const m = new RegExp(`\\d+\\. ${name} \\(local\\) - addr: (g1\\w+)`).exec(r.out);
  return m && m[1];
}
function balance(addr) {
  const r = gk(["query", `bank/balances/${addr}`, "-remote", RPC]);
  return num(/"(\d+)ugnot"/, r.out) ?? 0;
}
function gasPrice() {
  const r = gk(["query", "auth/gasprice", "-remote", RPC]);
  const gas = num(/"gas": "(\d+)"/, r.out), price = num(/"price": "(\d+)ugnot"/, r.out);
  return gas && price ? price / gas : 0.001;
}
function qfile(p) { const r = gk(["query", "vm/qfile", "-data", p, "-remote", RPC]); return r.ok && !/error|not found|not available/i.test(r.out.split("\n").slice(0, 3).join(" ")); }
async function waitLive(p, maxSec = 900) {
  const t0 = Date.now();
  while (!qfile(p)) { if (Date.now() - t0 > maxSec * 1000) throw new Error("package never went live: " + p); await new Promise((r) => setTimeout(r, 3000)); }
  return (Date.now() - t0) / 1000;
}

// tx simulates first (free) to size gas, then broadcasts with a small margin.
// The simulation fee is debited during simulation, so simGas must leave room
// for the storage deposit on low-balance keys.
async function tx(step, key, kind, rest, { simGas = CAP, send = 0, maxGas = CAP, margin = 1.03 } = {}) {
  if (done.has(step)) return done.get(step);
  if (ONLY && !ONLY.has(step.split(":")[0])) return null;
  const tail = ["-chainid", CHAIN, "-remote", RPC, "--insecure-password-stdin", key];
  const price = gasPrice();
  const sim = gk(["maketx", kind, ...rest, "-gas-wanted", String(simGas), "-gas-fee", Math.ceil(simGas * price) + "ugnot", "-simulate", "only", ...tail], PW + "\n");
  const est = num(/GAS USED:\s+(\d+)/, sim.out);
  if (!sim.ok || !est) { log({ step, key, kind, ok: false, phase: "simulate", error: sim.out.slice(-1500) }); throw new Error(`${step}: simulation failed:\n${sim.out.slice(-1500)}`); }
  const storageEst = num(/STORAGE FEE:\s+(\d+)ugnot/, sim.out) || 0;
  const gasWanted = Math.min(maxGas, Math.ceil(est * margin) + 200000);
  const fee = Math.ceil(gasWanted * price);
  if (["tavern", "tavern2"].includes(key)) { const s = realSpent(); if (s + fee + storageEst + send > BUDGET) throw new Error(`${step}: would exceed the budget (${(s + fee + storageEst + send) / 1e6} GNOT > ${BUDGET / 1e6})`); }
  const t0 = Date.now();
  const r = gk(["maketx", kind, ...rest, "-gas-wanted", String(gasWanted), "-gas-fee", fee + "ugnot", "-simulate", "skip", ...tail], PW + "\n");
  const rec = { step, key, kind, ok: r.ok && /OK!/.test(r.out), hash: (/TX HASH:\s+(\S+)/.exec(r.out) || [])[1] || null, height: num(/HEIGHT:\s+(\d+)/, r.out),
    gasWanted, gasUsed: num(/GAS USED:\s+(\d+)/, r.out), fee, storageDelta: num(/STORAGE DELTA:\s+(-?\d+)/, r.out), storageFee: num(/STORAGE FEE:\s+(-?\d+)ugnot/, r.out) || 0,
    sent: send, ms: Date.now() - t0, args: rest.filter((x) => !x.startsWith("/")).join(" ").slice(0, 600) };
  if (!rec.ok) rec.error = r.out.slice(-1500);
  log(rec);
  if (!rec.ok) throw new Error(`${step}: tx failed:\n${r.out.slice(-1500)}`);
  if (["tavern", "tavern2"].includes(key)) spent += rec.fee + Math.max(0, rec.storageFee) + send;
  console.error(`${step}: height ${rec.height}, gas ${rec.gasUsed}, storage ${rec.storageDelta} B, spent since baseline ${(realSpent() / 1e6).toFixed(3)} GNOT`);
  done.set(step, rec);
  return { ...rec, fresh: true };
}

const call = (pkg, func, ...a) => ["call", ["-pkgpath", pkg, "-func", func, ...a.flatMap((x) => ["-args", String(x)])]];
const addpkg = (pkg, dir) => ["addpkg", ["-pkgpath", pkg, "-pkgdir", dir]];
// copy a package without test files, so only the code is stored
function stage(dir) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "arena-pkg-"));
  for (const f of fs.readdirSync(dir)) if (!f.endsWith("_test.gno") && fs.statSync(path.join(dir, f)).isFile()) fs.copyFileSync(path.join(dir, f), path.join(d, f));
  return d;
}
async function deployPkg(step, key, pkg, dir) {
  const r = await tx(step, key, ...addpkg(pkg, stage(dir)), { simGas: key === "tavern" ? CAP : 200_000_000, margin: 1.1 });
  if (r) { const s = await waitLive(pkg); if (r.fresh) log({ step: step + ":live", ok: true, pkgpath: pkg, liveAfterSec: s }); }
}

// Budget: storage deposits of parked (inert) packages are charged when they are
// enabled, not in the addpkg result, so the budget is checked against the live
// balances of tavern + tavern2 relative to the first run's baseline.
const FUNDERS = ["tavern", "tavern2"].map((k) => [k, keyAddr(k)]);
const before = Object.fromEntries(FUNDERS.map(([k, a]) => [k, balance(a)]));
if (!done.has("baseline")) { const b = { step: "baseline", ok: true, balances: before }; log(b); done.set("baseline", b); }
const BASE = Object.values(done.get("baseline").balances).reduce((s, x) => s + x, 0);
const realSpent = () => BASE - FUNDERS.reduce((s, [, a]) => s + balance(a), 0);
console.error("balances now:", before, "spent since baseline:", realSpent() / 1e6, "GNOT");

await deployPkg("addpkg:pd", "tavern", PD, path.join(ROOT, "gno/p", ADMIN, "pd"));
await deployPkg("addpkg:arena", "tavern", ARENA, path.join(ROOT, "gno/r", ADMIN, "arena"));
for (const l of legends.legends) {
  if (balance(l.addr) < LEGEND_FUND / 2 && !done.has("fund:" + l.slug))
    await tx("fund:" + l.slug, "tavern2", "send", ["-send", LEGEND_FUND + "ugnot", "-to", l.addr], { simGas: 2_000_000, send: LEGEND_FUND });
}
await Promise.all(legends.legends.map((l) => deployPkg("addpkg:" + l.slug, l.key, l.path, path.join(ROOT, "gno/r", l.addr, l.slug))));
for (const l of legends.legends) await tx("enter:" + l.slug, l.key, ...call(l.path, "Enter"), { simGas: 30_000_000 });
await tx("setlegends", "tavern", ...call(ARENA, "SetLegends", legends.legends.map((l) => l.path).join(",")), { simGas: 500_000_000 });
await tx("start", "tavern", ...call(ARENA, "Start", 200, 5, legends.classicSeed), { simGas: 500_000_000 });
function remaining() {
  const q = gk(["query", "vm/qeval", "-data", `${ARENA}.BoardJSON()`, "-remote", RPC]);
  const m = /\\?"played\\?":(\d+),\\?"total\\?":(\d+)/.exec(q.out);
  if (!m) throw new Error("cannot read classic progress: " + q.out.slice(0, 300));
  return Number(m[2]) - Number(m[1]);
}
for (let i = 1; i <= 6 && remaining() > 0; i++) await tx("step:" + i, "tavern", ...call(ARENA, "Step", 120), { maxGas: 2_400_000_000 });

// the test challenger: a fresh key's Always Defect
let testAddr = keyAddr("arena-test-alld");
if (!testAddr) { gk(["add", "arena-test-alld", "--insecure-password-stdin", "-nobackup", "-quiet"], PW + "\n" + PW + "\n"); testAddr = keyAddr("arena-test-alld"); log({ step: "key:arena-test-alld", ok: true, addr: testAddr }); }
const w = wrap({ name: "Always Defect", slug: "alld", author: testAddr, body: "return D" });
const wdir = fs.mkdtempSync(path.join(os.tmpdir(), "arena-alld-"));
for (const [f, t] of Object.entries(w.files)) fs.writeFileSync(path.join(wdir, f), t);
if (balance(testAddr) < TEST_FUND / 2 && !done.has("fund:test")) await tx("fund:test", "tavern2", "send", ["-send", TEST_FUND + "ugnot", "-to", testAddr], { simGas: 2_000_000, send: TEST_FUND });
await deployPkg("addpkg:test-alld", "arena-test-alld", w.path, wdir);
await tx("enter:test-alld", "arena-test-alld", ...call(w.path, "Enter"), { simGas: 30_000_000 });
const ch = await tx("challenge:test-alld", "arena-test-alld", ...call(ARENA, "Challenge", w.path), { simGas: 880_000_000, maxGas: 1_000_000_000, margin: 1.02 });

const after = Object.fromEntries(["tavern", "tavern2"].map((k) => [k, balance(keyAddr(k))]));
console.log(JSON.stringify({ before, after, spentSinceBaseline: realSpent() / 1e6, testPath: w.path, challenge: ch && { hash: ch.hash, height: ch.height, gasUsed: ch.gasUsed } }, null, 1));
