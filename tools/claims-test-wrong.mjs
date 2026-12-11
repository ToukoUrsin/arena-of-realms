// claims-test-wrong.mjs: the live test of the watcher. The builder's own key posts one deliberately wrong
// claim to checked/ecology, labelled as a test in the claim's note, and (with --child) a second test claim
// built on it, so that striking the first one also marks the second. Our server's watcher (app/claims.mjs)
// should find the first wrong checkpoint and strike the claim on chain within the 300-block window.
//   hsec exec --only GNO_KEYBASE_PASSWORD -- node tools/claims-test-wrong.mjs [--world clean] [--at 20] [--child]
// The wrong claim is the world's founding population run (seq 0, 1,000 generations, a checkpoint every 25)
// computed honestly up to checkpoint --at - 1; at checkpoint --at one hundredth of the first program's share
// is moved to the second, and the run goes on honestly from there, so every later checkpoint is wrong too.
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import * as C from "./claims.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a, i, v) => a.startsWith("--") ? [a.slice(2), v[i + 1] && !v[i + 1].startsWith("--") ? v[i + 1] : true] : null).filter(Boolean));
const RPC = args.rpc || "https://rpc.apollo-validator.eu/gnoland-onyx/", CHAIN = "onyx-1", KEY = args.key || "tavern";
const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", REALM = `gno.land/r/${ADMIN}/checked/ecology`;
const LEAGUE = { clean: `gno.land/r/${ADMIN}/ecoleague/v1`, noisy: `gno.land/r/${ADMIN}/noisy/league` };
const world = args.world || "clean", AT = +(args.at || 20), BOND = 2_000_000;
const GNOKEY = process.env.GNOKEY || path.join(os.homedir(), ".gno/bin/gnokey"), PW = process.env.GNO_KEYBASE_PASSWORD;
if (!PW && !args.dry) throw new Error("GNO_KEYBASE_PASSWORD is not set");
const q = (expr, pkg = REALM) => {
  const s = execFileSync(GNOKEY, ["query", "vm/qeval", "-data", pkg + "." + expr, "-remote", RPC], { maxBuffer: 64 << 20 }).toString();
  const m = /data: \("((?:[^"\\]|\\.)*)" string\)/s.exec(s);
  return JSON.parse(JSON.parse('"' + m[1] + '"'));
};
const L = C.league(q("CellsJSON()", LEAGUE[world]));
const honest = C.population(L, null);
const pay = C.matrix(L, honest.members), n = C.points(C.GENS, C.POP_EVERY);
const states = honest.states.slice(0, AT);
let s = C.decode(honest.states[AT]);
const moved = s.sh[0] / 100n; s.sh[0] -= moved; s.sh[1] += moved;
states.push(C.encode(s));
for (let c = AT + 1; c < n; c++) { const from = C.at(c - 1, C.GENS, C.POP_EVERY), to = C.at(c, C.GENS, C.POP_EVERY); s = C.run(s, pay, 0, from, to - from); states.push(C.encode(s)); }
const leaves = states.map((x, c) => C.leaf(c, x)), fin = states[n - 1];
console.log(JSON.stringify({ world, honestFinal: C.hex(honest.final).slice(0, 16), wrongFinal: C.hex(fin).slice(0, 16), firstWrongInterval: C.firstWrong(honest.leaves, leaves) }));
function post(func, a, note) {
  const base = ["maketx", "call", "-pkgpath", REALM, "-func", func, ...a.flatMap((x) => ["-args", x]), "-args", note, "-send", BOND + "ugnot", "-max-deposit", "2000000ugnot",
    "-chainid", CHAIN, "-remote", RPC, "--insecure-password-stdin", "-broadcast"];
  const out = execFileSync(GNOKEY, [...base, "-gas-wanted", "400000000", "-gas-fee", "400000ugnot", KEY], { input: PW + "\n", encoding: "utf8" });
  const g = (re) => (re.exec(out) || [])[1];
  return { height: +g(/HEIGHT:\s+(\d+)/), gasUsed: +g(/GAS USED:\s+(\d+)/), hash: g(/TX HASH:\s+(\S+)/), result: g(/\((\d+) int\)/) };
}
if (!args.dry) {
  const r = post("PostPopulation", [world, C.hex(fin), C.csv(leaves)], "TEST: deliberately wrong claim by the builder (checkpoint " + AT + " on is wrong)");
  console.log(JSON.stringify({ posted: "wrong", ...r }));
  if (args.child) {
    const child = C.population(L, { seq: 0, members: honest.members, next: C.LEGENDS, base: 0, steps: C.GENS, final: fin });
    const r2 = post("PostPopulation", [world, C.hex(child.final), C.csv(child.leaves)], "TEST: built on the deliberately wrong test claim; its own arithmetic is right");
    console.log(JSON.stringify({ posted: "child", entry: child.l, ...r2 }));
  }
}
