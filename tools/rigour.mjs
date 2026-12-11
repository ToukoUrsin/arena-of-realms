#!/usr/bin/env node
// rigour.mjs: turns the mutation runs in docs/mutation/*.json (written by tools/mutate.mjs on drun) into
// app/public/rigour.json for the Proof page, and writes into each run why every surviving mutant survives.
// A survivor listed here was read by hand: "equivalent" means no input the package accepts gives a different
// result. A survivor not listed makes this script stop, so a new one cannot be published without a reason.
//   node tools/rigour.mjs
import fs from "node:fs";
const root = new URL("../", import.meta.url).pathname;
const runs = [
  ["replicator.json", "p/replicator (every function)"],
  ["noisy-league.json", "the noisy league's match code"],
  ["ecoleague.json", "the clean league's match code"],
  ["claimcheck-claimcheck.json", "p/claimcheck's claims (every function)"],
  ["claimcheck-merkle.json", "p/claimcheck's Merkle tree (every function)"],
];
const cap = "equivalent: only the starting capacity of a slice changes; append grows it as needed and the contents are the same";
const grow = "equivalent: the row's bytes are only grown (or regrown with the same contents) at a different moment; every stored result reads the same";
const REASONS = {
  "claimcheck-claimcheck.json": { 13: "equivalent: when c * every equals steps, returning it or returning steps is the same number" },
  "claimcheck-merkle.json": { 6: cap, 18: cap, 30: cap, 31: cap, 32: cap, 33: cap, 72: cap, 73: cap, 74: cap, 75: cap },
  "replicator.json": {
    77: "equivalent: with one program its share is One (Check), so One times (One-e) / One is exact and the sum is already One",
    95: "equivalent: t == One returned just above, so t <= One and t < One agree",
    96: "equivalent: when t < One, shares[k] -= t - One wraps to shares[k] + (One - t), the same number",
    147: "equivalent: with 0 digits the rounded share is 0 or 1, written the same in base 10 and 11",
    149: "equivalent: the whole part of a share is 0 or 1, written the same in base 10 and 11",
    162: "equivalent: the carry-in changes the rounding only when x * 10^(d+2) mod 2^40 is 2^39 - 1, an odd number, but 10^(d+2) is a multiple of 4",
  },
  "noisy-league.json": { 1: grow, 3: grow, 4: grow, 23: grow,
    58: "equivalent: append to a nil slice gives the same moves; only the starting capacity differs",
    126: "equivalent: binary.BigEndian.Uint64 reads the first 8 bytes of the 32-byte hash either way" },
  "ecoleague.json": { 4: "equivalent: a row is first made by the entry's first result, when it is empty, and both make it 3*(i+1) bytes", 5: "equivalent: as for 4", 18: grow, 19: grow,
    68: "equivalent: binary.BigEndian.Uint64 reads the first 8 bytes of the 32-byte hash either way" },
};
const out = { at: null, gno: "v1.8.1", mutation: [], properties: "", gas: "" };
for (const [f, name] of runs) {
  const p = root + "docs/mutation/" + f, j = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const m of j.mutants.filter((x) => x.status === "survived")) {
    const r = (REASONS[f] || {})[m.id];
    if (!r) { console.error(`${f}: mutant ${m.id} (line ${m.line} ${m.func}: ${m.from} -> ${m.to}) survives with no reason written`); process.exit(1); }
    m.reason = r;
  }
  fs.writeFileSync(p, JSON.stringify(j, null, 1) + "\n");
  const s = j.summary;
  out.mutation.push({ name, file: s.file, killed: s.killed, viable: s.viable, notViable: s.notViable, survived: s.survived, equivalent: s.survived, score: s.score });
  if (!out.at || s.at > out.at) out.at = s.at;
}
out.survivorsNote = "each one was read and is equivalent (no accepted input gives a different result): the reason is written next to it";
out.properties = "Property tests of p/replicator, each on 30 random populations of 2 to 30 programs (random shares and payoffs from a fixed SplitMix64 stream): through 150 generations, Admit and Drop the shares add up to exactly One (2^40 units) and none is above One (a negative share would wrap above it); over 300 generations a program that has died out never comes back; shuffling the programs' order shuffles the result to the unit (a case stops early if two programs tie for the largest share, which gets the rounding remainder; at most 7 of 30 may); Step equals the rule computed apart with schoolbook 128-bit arithmetic. Fixed and Percent match 378 vectors computed apart with JavaScript BigInt, and every guard panics with its own message at its edge.";
out.gas = "Gas: replicator.Step skips nothing; a variant that skips the programs that died out (share 0) and multiplies each share by its fitness once uses 572,003,685 gas instead of 1,061,372,400 for the founding population's 1,000 generations (gno test, 46% less) and ends on the same shares to the unit. It is measured in gno/tests/zgas_replicator only: the deployed p/replicator cannot be changed, and using it would mean new ecology realms.";
fs.writeFileSync(root + "app/public/rigour.json", JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out.mutation));
