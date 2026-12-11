// hashchain-demo.mjs: the second consumer of p/claimcheck, live. Posts one claim to checked/hashchain
// (steps sha256 iterations from sha256(seed), a checkpoint every --every), then challenges one interval:
// the chain re-runs only that interval's hashes. With --release ID it returns a claim's bond instead.
//   hsec exec --only GNO_KEYBASE_PASSWORD -- node tools/hashchain-demo.mjs [--seed s] [--steps 10000] [--every 100] [--check 37]
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import { leaf, proof, points, at, hex, csv } from "./claims.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a, i, v) => a.startsWith("--") ? [a.slice(2), v[i + 1] && !v[i + 1].startsWith("--") ? v[i + 1] : true] : null).filter(Boolean));
const RPC = args.rpc || "https://rpc.apollo-validator.eu/gnoland-onyx/", CHAIN = "onyx-1", KEY = args.key || "tavern";
const REALM = "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain";
const GNOKEY = process.env.GNOKEY || path.join(os.homedir(), ".gno/bin/gnokey"), PW = process.env.GNO_KEYBASE_PASSWORD;
const call = (func, a, send) => {
  const out = execFileSync(GNOKEY, ["maketx", "call", "-pkgpath", REALM, "-func", func, ...a.flatMap((x) => ["-args", String(x)]), ...(send ? ["-send", send + "ugnot"] : []),
    "-max-deposit", "1000000ugnot", "-gas-wanted", "300000000", "-gas-fee", "300000ugnot", "-chainid", CHAIN, "-remote", RPC, "--insecure-password-stdin", "-broadcast", KEY], { input: PW + "\n", encoding: "utf8" });
  const g = (re) => (re.exec(out) || [])[1];
  return { func, height: +g(/HEIGHT:\s+(\d+)/), gasUsed: +g(/GAS USED:\s+(\d+)/), hash: g(/TX HASH:\s+(\S+)/), result: g(/\(("?[^)]*"?) (?:int|string)\)/) };
};
if (args.release) { console.log(JSON.stringify(call("Release", [args.release]))); process.exit(0); }
const seed = args.seed || "arena of realms: a second consumer of claimcheck", steps = +(args.steps || 10000), every = +(args.every || 100), n = points(steps, every);
let s = crypto.createHash("sha256").update(seed).digest();
const states = [s];
for (let c = 1; c < n; c++) { for (let k = at(c - 1, steps, every); k < at(c, steps, every); k++) s = crypto.createHash("sha256").update(s).digest(); states.push(s); }
const leaves = states.map((x, c) => leaf(c, x));
const p = call("Post", [seed, steps, every, hex(states[n - 1]), csv(leaves)], 100000);
console.log(JSON.stringify({ ...p, steps, every, points: n }));
const c = +(args.check || 37);
console.log(JSON.stringify({ interval: c, ...call("Check", [p.result, c, hex(states[c]), csv(proof(leaves, c)), hex(leaves[c + 1]), csv(proof(leaves, c + 1))]) }));
