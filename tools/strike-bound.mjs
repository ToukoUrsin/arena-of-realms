#!/usr/bin/env node
// strike-bound.mjs: the heaviest single-interval re-run (Check) of every deployed user of p/claimcheck, measured by
// simulation on Onyx (gnokey maketx call -simulate only: nothing is sent or paid), as a share of the 3B gas one
// transaction may spend. Writes ref/strike/bound.json (tools/numbers.mjs reads it).
//   checked/hashchain   MaxEvery 1,000 hashes: an interval of 1,000 (ref/strike/gas.json, tools/strike-gas.mjs)
//   addclaimcheck       MaxEvery 100 steps of sum: posts one honest claim of 10,000 steps (no bond) if none is there, then
//                       simulates a Check of one interval
//   checked/ecology     fixed intervals: 50 generations of 16 programs (replay), 25 generations of the population
//                       (population): the largest population claim in each world now, and the fit a + b n^2 over the
//                       measured ones taken to the largest population a season 1 league allows (15 + 45 = 60 programs)
//   GNOKEY_PASSWORD=... node tools/strike-bound.mjs --key tavern [--gnokey PATH]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as S from "./strike-core.mjs";
import * as C from "./claims.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2), A = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith("--")) { const v = argv[i + 1]; if (v != null && !v.startsWith("--")) { A[argv[i].slice(2)] = v; i++; } else A[argv[i].slice(2)] = true; }
const GNOKEY = A.gnokey || "gnokey", PW = process.env.GNOKEY_PASSWORD, RPC = A.rpc || S.RPCS[0], CAP = S.TX_GAS_CAP;
const ADM = S.ADMIN, ADD = "gno.land/r/" + ADM + "/addclaimcheck", ECO = "gno.land/r/" + ADM + "/checked/ecology";
const LEAGUES = { clean: "gno.land/r/" + ADM + "/ecoleague/v1", noisy: "gno.land/r/" + ADM + "/noisy/league" };
const R = S.reader(), RA = S.reader({ realm: ADD }), RE = S.reader({ realm: ECO });
function tx(pkg, func, args, { simulate = true, gas = 2_900_000_000 } = {}) {
  const out = execFileSync(GNOKEY, ["maketx", "call", "-pkgpath", pkg, "-func", func, ...args.flatMap((x) => ["-args", String(x)]), "-gas-wanted", String(gas), "-gas-fee", Math.ceil(gas / 1000) + "ugnot",
    "-max-deposit", "2000000ugnot", "-chainid", "onyx-1", "-remote", RPC, ...(simulate ? ["-simulate", "only"] : ["-broadcast"]), ...(PW ? ["-insecure-password-stdin"] : []), A.key],
    { input: PW ? PW + "\n" : undefined, encoding: "utf8", maxBuffer: 64 << 20 });
  const g = (re) => (re.exec(out) || [])[1];
  return { gasUsed: +g(/GAS USED:\s+(\d+)/), height: +g(/HEIGHT:\s+(\d+)/) || undefined, hash: g(/TX HASH:\s+(\S+)/), result: g(/\("?([^")]*)"? (?:string|int)\)/) };
}
const share = (g) => Math.round((10000 * g) / CAP) / 100;
const out = { at: new Date().toISOString(), method: "gnokey maketx call -simulate only on Onyx (" + RPC + ")", txGasCap: CAP };

// hashchain
const hg = JSON.parse(fs.readFileSync(path.join(ROOT, "ref/strike/gas.json"), "utf8")).hashchain;
out.hashchain = { realm: S.HASHCHAIN, maxEvery: S.MAX_EVERY, unit: "hashes", heaviest: hg.check1000.gasUsed, pctOfCap: share(hg.check1000.gasUsed), basis: "Check of a 1,000-hash interval (the most the realm allows), claim " + hg.check1000.claim + " interval " + hg.check1000.interval };
// the test lies are now 500,000 hashes (501 checkpoints, a longer Merkle path): a right interval of the latest one, --hc ID
if (A.hc != null) {
  const cl = await R.claim(+A.hc), post = S.postOf(cl, await R.txs(cl.posted));
  const v = S.verdict(post), iv = v.interval > 0 ? v.interval - 1 : 0;
  const sim = tx(S.HASHCHAIN, "Check", S.checkArgs(cl.id, iv, v.honest, post.leaves));
  out.hashchain.lie = { claim: cl.id, points: cl.points, interval: iv, gasUsed: sim.gasUsed, result: sim.result };
  if (sim.gasUsed > out.hashchain.heaviest) Object.assign(out.hashchain, { heaviest: sim.gasUsed, pctOfCap: share(sim.gasUsed), basis: "Check of a 1,000-hash interval of a 500,000-hash test lie (claim " + cl.id + ", " + cl.points + " checkpoints, interval " + iv + ")" });
}

// addclaimcheck: the sum machine (step i adds i+1, the state in decimal)
{
  const steps = 10000, every = 100, n = C.points(steps, every), states = [Buffer.from("0")];
  let s = 0n;
  for (let c = 1; c < n; c++) { for (let i = C.at(c - 1, steps, every); i < C.at(c, steps, every); i++) s += BigInt(i + 1); states.push(Buffer.from(s.toString())); }
  const leaves = states.map((x, c) => C.leaf(c, x));
  let id = -1;
  const len = +(/Claims posted here so far: (\d+)/.exec(await RA.abci("vm/qrender", ADD + ":")) || [])[1] || 0;
  for (let i = 0; i < len && id < 0; i++) { const c = await RA.claim(i); if (c.root === C.hex(C.root(leaves)) && c.status !== "struck") id = i; }
  if (id < 0) {
    const p = tx(ADD, "Post", [steps, every, states[n - 1].toString(), C.csv(leaves)], { simulate: false, gas: 200_000_000 });
    id = +p.result; out.addclaimcheckPost = { id, ...p };
  }
  const c = 50, sim = tx(ADD, "Check", [id, c, states[c].toString(), C.csv(C.proof(leaves, c)), C.hex(leaves[c + 1]), C.csv(C.proof(leaves, c + 1))]);
  out.addclaimcheck = { realm: ADD, maxEvery: 100, unit: "steps of sum", claim: id, interval: c, heaviest: sim.gasUsed, result: sim.result, pctOfCap: share(sim.gasUsed), basis: "Check of a 100-step interval (the most the realm allows)" };
}

// checked/ecology
{
  const head = JSON.parse(RE.unq(await RE.abci("vm/qeval", ECO + ".ClaimsJSON(0,0)")));
  const claims = [];
  for (let i = 0; i < head.len; i += 25) claims.push(...JSON.parse(RE.unq(await RE.abci("vm/qeval", ECO + ".ClaimsJSON(" + i + ",25)"))).claims);
  const live = claims.filter((c) => c.status !== "struck" && c.status !== "void");
  const pick = [];
  for (const w of ["clean", "noisy"]) {
    const pops = live.filter((c) => c.world === w && c.kind === "population");
    pick.push(pops.reduce((a, b) => (b.members.length > a.members.length ? b : a)));
    pick.push(pops.find((c) => c.seq === 0));
    pick.push(live.find((c) => c.world === w && c.kind === "replay"));
  }
  const cells = {};
  const meas = [];
  for (const c of pick.filter(Boolean)) {
    cells[c.world] = cells[c.world] || JSON.parse(RE.unq(await RE.abci("vm/qeval", LEAGUES[c.world] + ".CellsJSON()")));
    const L = C.league(cells[c.world]);
    const start = c.kind === "replay" ? C.fresh(C.LEGENDS + 1) : C.decode(Buffer.from(RE.unq(await RE.abci("vm/qeval", ECO + ".StartHex(" + c.id + ")")), "hex"));
    const r = C.claim(start, C.matrix(L, c.members), c.kind === "replay" ? 0 : c.base, c.steps, c.every);
    if (C.hex(C.root(r.leaves)) !== c.root) { console.error("claim " + c.id + ": recomputed root differs; skipped"); continue; }
    const iv = Math.floor((c.points - 1) / 2);
    const sim = tx(ECO, "Check", [c.id, iv, C.hex(r.states[iv]), C.csv(C.proof(r.leaves, iv)), C.hex(r.leaves[iv + 1]), C.csv(C.proof(r.leaves, iv + 1))]);
    meas.push({ claim: c.id, world: c.world, kind: c.kind, programs: c.members.length, generations: c.every, interval: iv, gasUsed: sim.gasUsed, result: sim.result, pctOfCap: share(sim.gasUsed) });
    console.error(JSON.stringify(meas.at(-1)));
  }
  // population Checks (25 generations): gas = a + b n^2, least squares over the measured ones
  const pts = meas.filter((m) => m.kind === "population");
  const xs = pts.map((m) => m.programs ** 2), ys = pts.map((m) => m.gasUsed), k = xs.length;
  const mx = xs.reduce((s, x) => s + x, 0) / k, my = ys.reduce((s, y) => s + y, 0) / k;
  const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0), a = my - b * mx;
  const at60 = Math.round(a + b * 3600), maxN = Math.floor(Math.sqrt((CAP - a) / b));
  const heaviest = meas.reduce((x, y) => (y.gasUsed > x.gasUsed ? y : x));
  out.ecology = { realm: ECO, measured: meas, heaviest: heaviest.gasUsed, heaviestClaim: heaviest.claim, pctOfCap: share(heaviest.gasUsed),
    fit: { a: Math.round(a), b: Math.round(b), note: "population Check (25 generations) = a + b x programs^2, least squares over the measured population Checks" },
    seasonMax: { programs: 60, gas: at60, pctOfCap: share(at60), basis: "the fit at 60 programs: 15 of 1980 plus a season 1 league's 45 entries (Enter refuses the 46th)" },
    programsAtCap: maxN };
}
out.verdict = "every deployed user's heaviest single-interval re-run is below the 3B cap; no new package version is needed";
for (const u of [out.hashchain, out.addclaimcheck, out.ecology]) if ((u.seasonMax ? u.seasonMax.gas : u.heaviest) >= CAP) out.verdict = "over the cap: see " + u.realm;
fs.mkdirSync(path.join(ROOT, "ref/strike"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "ref/strike/bound.json"), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, null, 1));
