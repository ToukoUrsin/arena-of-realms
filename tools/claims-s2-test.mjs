// claims-s2-test.mjs: checks tools/claims.mjs against season 2's realms. tools/testdata/s2-league.txt is
// printed by season2/league's TestFieldAndRetirement (51 entries, 6 of them retired): its CellsJSON, its
// RowsJSON and Pair(a, b) of every two members. The removal hex is printed by season2/claims'
// TestAfterParentRemoves. Run: node tools/claims-s2-test.mjs
import fs from "node:fs";
import * as C from "./claims.mjs";

const ONE = 1n << 40n;
let fails = 0;
const ok = (c, what) => { if (!c) { fails++; console.log("FAIL " + what); } else console.log("ok   " + what); };
const fx = Object.fromEntries(fs.readFileSync(new URL("./testdata/s2-league.txt", import.meta.url), "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)]));
const cj = JSON.parse(fx["FIXTURE-CELLS"]), rows = JSON.parse(fx["FIXTURE-ROWS"]);

// the rows CellsJSON leaves out are exactly the members out of the field
const miss = C.missingRows(cj);
ok(JSON.stringify(miss) === JSON.stringify(cj.members.map((m, i) => (+m.retired || +m.benched ? i : -1)).filter((i) => i >= 0 && i < cj.done)), "missingRows lists the retired members (" + miss.join(",") + ")");
const L = C.league(cj, Object.fromEntries(miss.map((i) => [i, rows[i]])));
ok(miss.every((i) => L.has(i)), "RowsJSON fills them in");

// every pair as the realm's Pair gives it
const want = new Map();
for (const t of fx["FIXTURE-PAIRS"].split(";").filter(Boolean)) { const [a, b, p, n] = t.split(",").map(Number); want.set(a + "," + b, [p, n]); }
let bad = 0, seen = 0;
for (let a = 0; a < cj.done; a++) for (let b = 0; b < cj.done; b++) {
  const w = want.get(a + "," + b) || [0, 0], c = L.cell(a, b);
  if (c[0] !== w[0] || c[1] !== w[1]) bad++;
  if (w[1]) seen++;
}
ok(bad === 0 && seen === want.size, "cell(a, b) equals Pair(a, b) for all " + cj.done * cj.done + " pairs (" + seen + " played)");
const L0 = C.league(cj);
ok(miss.every((i) => L0.cell(i, 0)[1] === 0) && cj.live.every((i) => L0.cell(i, 0)[1] > 0), "without RowsJSON only the live field's matches are read");

// removal: the realm's afterParent (TestAfterParentRemoves)
const sh = [ONE / 10n * 3n, ONE / 10n * 2n, ONE / 10n, ONE - ONE / 10n * 6n, 0n];
const final = C.encode({ sh, pk: [ONE / 2n, ONE / 3n, ONE / 4n, ONE / 5n, ONE / 100n], pg: [10, 20, 30, 40, 50], bl: [-1, -1, -1, -1, 900] });
const gone = new Set([2, 21]), r = C.afterParent(final, [0, 1, 2, 20, 21], (lk) => gone.has(lk));
const realmHex = "000000555555555300000080000000000000000affffffff00000038e38e38e2000000555555555500000014ffffffff00000071c71c71cb000000333333333300000028ffffffff";
ok(C.hex(C.encode(r.st)) === realmHex && r.members.join() === "0,1,20" && r.dropped.join() === "2,21", "afterParent equals the realm's removal byte for byte");

// a population run over the fixture: the programs out of the field leave, the next entry joins at 1%
const members = [...Array(cj.done - 1).keys()].filter((i) => !+cj.members[i].benched);
const parent = { seq: 0, members, next: cj.done - 1, base: 0, steps: C.GENS, final: C.encode(C.fresh(members.length)) };
const run = C.population(L, parent);
ok(run && JSON.stringify([...run.members].sort((a, b) => a - b)) === JSON.stringify([...cj.live].sort((a, b) => a - b)), "the next run holds exactly the live field (" + run.members.length + " programs)");
ok(JSON.stringify(run.dropped) === JSON.stringify(miss), "it drops the retired members");
const again = C.population(L, parent, run.dropped);
ok(C.hex(again.final) === C.hex(run.final), "the same run from the claim's own dropped list");
const s = C.decode(run.final);
ok(s.sh.reduce((a, b) => a + b, 0n) === ONE, "shares sum to one");
if (fails) { console.log(fails + " failed"); process.exitCode = 1; } else console.log("all passed");
