#!/usr/bin/env node
// strike-gas.mjs: measures, by simulation on Onyx (gnokey maketx call -simulate only: nothing is sent, nothing is
// paid), the gas of single-interval re-runs (Check) of the deployed users of p/claimcheck, and writes
// ref/strike/gas.json, which tools/numbers.mjs reads.
//   hashchain: an interval of 100 hashes (claim 0) and of 1,000 hashes (the realm's MaxEvery; a right interval of a
//              test lie), both on the "agreed" path; the difference gives the gas per hash, and so an estimate of
//              re-running a whole 100,000-hash claim in one transaction.
//   GNOKEY_PASSWORD=... node tools/strike-gas.mjs --key tavern [--gnokey PATH]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as S from "./strike-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2), A = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith("--")) { const v = argv[i + 1]; if (v != null && !v.startsWith("--")) { A[argv[i].slice(2)] = v; i++; } else A[argv[i].slice(2)] = true; }
const GNOKEY = A.gnokey || "gnokey", PW = process.env.GNOKEY_PASSWORD, RPC = A.rpc || S.RPCS[0];
const R = S.reader();
export function simulate(pkg, func, args, key = A.key) {
  const out = execFileSync(GNOKEY, ["maketx", "call", "-pkgpath", pkg, "-func", func, ...args.flatMap((x) => ["-args", String(x)]), "-gas-wanted", "2900000000", "-gas-fee", "2900000ugnot",
    "-chainid", "onyx-1", "-remote", RPC, "-simulate", "only", ...(PW ? ["-insecure-password-stdin"] : []), key], { input: PW ? PW + "\n" : undefined, encoding: "utf8", maxBuffer: 64 << 20 });
  const g = (re) => (re.exec(out) || [])[1];
  return { gasUsed: +g(/GAS USED:\s+(\d+)/), result: g(/\("?([^")]*)"? (?:string|int)\)/) };
}
async function hashchainCheck(id, c) {
  const cl = await R.claim(id), txs = await R.txs(cl.posted), post = S.postOf(cl, txs);
  const h = S.honest(post.seed, post.steps, post.every);
  if (!h.leaves[c + 1].equals(post.leaves[c + 1])) throw new Error("interval " + c + " of claim " + id + " is not a right one");
  return { claim: id, interval: c, hashes: S.at(c + 1, cl.steps, cl.every) - S.at(c, cl.steps, cl.every), ...simulate(S.HASHCHAIN, "Check", S.checkArgs(id, c, h, post.leaves)) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = { at: new Date().toISOString(), rpc: RPC, method: "gnokey maketx call -simulate only (Onyx, " + RPC + ")", hashchain: {} };
  const a = await hashchainCheck(0, 37), b = await hashchainCheck(+(A.lie || 1), +(A.right || 36));
  const perHash = (b.gasUsed - a.gasUsed) / (b.hashes - a.hashes);
  out.hashchain = { check100: a, check1000: b, perHash: Math.round(perHash), overhead: Math.round(a.gasUsed - perHash * a.hashes),
    full100k: Math.round(a.gasUsed - perHash * a.hashes + perHash * S.STEPS), note: "full100k: an estimate, the fixed part of one Check plus 100,000 times the gas per hash; no transaction re-runs a whole claim" };
  fs.mkdirSync(path.join(ROOT, "ref/strike"), { recursive: true });
  const f = path.join(ROOT, "ref/strike/gas.json"), prev = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
  fs.writeFileSync(f, JSON.stringify({ ...prev, ...out }, null, 1) + "\n");
  console.log(JSON.stringify(out, null, 1));
}
