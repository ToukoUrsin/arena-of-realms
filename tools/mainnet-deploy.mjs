#!/usr/bin/env node
// mainnet-deploy.mjs: deploys one package to gno.land mainnet (gnoland-1) from the tavern key, after a simulation,
// and logs it to gno/deploy-log.jsonl (chain gnoland-1). Tests are left out (not stored, no deposit).
//   GNOKEY_PASSWORD=... node tools/mainnet-deploy.mjs addpkg <dir under gno/> <pkgpath> <max deposit ugnot>
//   GNOKEY_PASSWORD=... node tools/mainnet-deploy.mjs call <pkgpath> <func> [--send Xugnot] [--deposit N] -- args...
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.MAINNET_RPC || "https://rpc.gno.land:443", CHAIN = "gnoland-1", KEY = process.env.KEY || "tavern";
const GNOKEY = process.env.GNOKEY || path.join(os.homedir(), ".gno/bin/gnokey"), PW = process.env.GNOKEY_PASSWORD;
const [kind, ...rest] = process.argv.slice(2);
function gk(args) { try { return { ok: true, out: execFileSync(GNOKEY, [...args, "-insecure-password-stdin", KEY], { input: PW + "\n", encoding: "utf8", maxBuffer: 1 << 26 }) }; } catch (e) { return { ok: false, out: String(e.stdout || "") + String(e.stderr || "") }; } }
const g = (re, s) => (re.exec(s) || [])[1];
let base, label, pkgpath;
if (kind === "addpkg") {
  const [dir, pp, dep] = rest; pkgpath = pp; label = "addpkg " + pp;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "mn-"));
  for (const f of fs.readdirSync(path.join(ROOT, "gno", dir))) { const s = path.join(ROOT, "gno", dir, f); if (fs.statSync(s).isFile() && (process.env.KEEP_TESTS || !/_test\.gno$|_filetest\.gno$/.test(f))) fs.copyFileSync(s, path.join(d, f)); }
  const mod = fs.readFileSync(path.join(d, "gnomod.toml"), "utf8");
  if (!mod.includes('"' + pp + '"')) throw new Error("gnomod.toml module is not " + pp + ":\n" + mod);
  console.log("files:", fs.readdirSync(d).join(" "));
  base = ["maketx", "addpkg", "-pkgpath", pp, "-pkgdir", d, "-max-deposit", dep + "ugnot"];
} else if (kind === "call") {
  const i = rest.indexOf("--"), opts = rest.slice(0, i < 0 ? rest.length : i), args = i < 0 ? [] : rest.slice(i + 1);
  const [pp, func] = opts; pkgpath = pp; label = "call " + pp + "." + func;
  const send = opts.includes("--send") ? opts[opts.indexOf("--send") + 1] : null, dep = opts.includes("--deposit") ? opts[opts.indexOf("--deposit") + 1] : "2000000";
  base = ["maketx", "call", "-pkgpath", pp, "-func", func, ...args.flatMap((a) => ["-args", a]), ...(send ? ["-send", send] : []), "-max-deposit", dep + "ugnot"];
} else throw new Error("addpkg or call");
const tail = ["-chainid", CHAIN, "-remote", RPC];
const sim = gk([...base, "-gas-wanted", "2900000000", "-gas-fee", "2900000ugnot", ...tail, "-simulate", "only"]);
const used = +g(/GAS USED:\s+(\d+)/, sim.out);
if (!sim.ok || !used) { console.error("simulation failed:\n" + sim.out.slice(-1500)); process.exit(1); }
const want = Math.ceil(used * 1.2) + 1_000_000, fee = Math.ceil(want / 1000);
const r = gk([...base, "-gas-wanted", String(want), "-gas-fee", fee + "ugnot", ...tail, "-simulate", "skip", "-broadcast"]);
const rec = { time: new Date().toISOString(), chain: CHAIN, step: "mainnet:" + label, key: KEY, kind, ok: r.ok && /OK!/.test(r.out), pkgpath, hash: g(/TX HASH:\s+(\S+)/, r.out), height: +g(/HEIGHT:\s+(\d+)/, r.out) || 0,
  gasWanted: want, gasUsed: +g(/GAS USED:\s+(\d+)/, r.out) || 0, fee, storageDelta: +g(/STORAGE DELTA:\s+(-?\d+)/, r.out) || 0, storageFee: +(g(/STORAGE FEE:\s+(\d+)ugnot/, r.out) || 0), result: g(/\(([^)]*)\)\s*\n/, r.out), error: r.ok ? undefined : r.out.slice(-800) };
fs.appendFileSync(path.join(ROOT, "gno/deploy-log.jsonl"), JSON.stringify(rec) + "\n");
console.log(JSON.stringify(rec));
process.exit(rec.ok ? 0 : 1);
