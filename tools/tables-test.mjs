// tools/tables-test.mjs: app/tables.mjs against the slot realm (gno/tables/ruletable1): the code a table program
// runs is the realm's own move function, line for line; a table's code gives its table back; the known tables play
// as the realm's unit test says. Run: node tools/tables-test.mjs
import fs from "node:fs";
import assert from "node:assert/strict";
import { INTERP, tableBody, tableFromBody, playTable, checkTable, CLASSICS, ruleTable, readTable, learnTable, ruleBodyTable, slotSource } from "../app/tables.mjs";
const src = fs.readFileSync(new URL("../gno/tables/ruletable1/ruletable1.gno", import.meta.url), "utf8");
// the realm's next and choose, with their arguments renamed as the inlined code has them, are INTERP's two parts
const body = (name) => { const f = src.slice(src.indexOf("func " + name + "(")); return f.slice(f.indexOf("{\n") + 2, f.indexOf("\n}\n")).split("\n").map((l) => l.replace(/^\t/, "")); };
const nx = body("next").map((l) => l.replace("mine == D", "mine[i] == D").replace("theirs == D", "theirs[i] == D").replace(/^return int\(/, "s = int("));
assert.deepEqual(INTERP.slice(2, 10).map((l) => l.replace(/^\t/, "")), nx, "the realm's next and INTERP's loop differ");
assert.deepEqual(INTERP.slice(11), body("choose"), "the realm's choose and INTERP's end differ");
for (const [k, c] of Object.entries(CLASSICS)) {
  assert.equal(checkTable(c.table), "", k);
  assert.equal(tableFromBody(tableBody(c.table, c.name)), c.table, k);
}
assert.equal(tableFromBody(tableBody("10000101,00000101").replace("return C", "return D")), null);
assert.equal(playTable(CLASSICS.tft.table, "CDDCCD"), "CCDDCC");
assert.equal(playTable(CLASSICS.pavlov.table, "CDDCCDD"), "CCDCCCD");
assert.equal(playTable(CLASSICS.tf2t.table, "CDCDDCC"), "CCCCCDC");
assert.equal(checkTable(ruleTable(1, 0, 0.5)), "");
assert.equal(ruleTable(1, 0, 0.5), "10001212,00001212,05001212");
for (const bad of ["", "1000010", "10010101", "10000102", "10000101;00000101"]) assert.notEqual(checkTable(bad), "", bad);
assert.equal(ruleBodyTable("if len(theirs) == 0 {\n\treturn C\n}\nif theirs[len(theirs)-1] == C {\n\treturn D\n}\nreturn pd.Choose(r, 0.5)"), "10001212,00001212,05001212");
assert.equal(ruleBodyTable("if len(theirs) == 0 {\n\treturn D\n}\nif theirs[len(theirs)-1] == C {\n\treturn C\n}\nreturn pd.Choose(r, 0.1)"), "00001212,10001212,01001212");
assert.equal(ruleBodyTable("if len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]"), null);
console.log(readTable(CLASSICS.tf2t.table).join("\n"));
console.log(tableBody(ruleTable(1, 0, 0.5), "Nice 50% Retaliator"));
// learnTable on programs written in JS (moves[t] sees the opponent's first t moves)
const prog = (f) => async (seqs) => seqs.map((s) => { let mine = ""; for (let t = 0; t < s.length; t++) mine += f(mine, s.slice(0, t)); return mine; });
const grim = await learnTable(prog((m, th) => (th.includes("D") ? "D" : "C")));
assert.equal(grim.ok, true); assert.equal(playTable(grim.table, "CCDCC"), "CCCDD");
const tf2t = await learnTable(prog((m, th) => (th.endsWith("DD") ? "D" : "C")));
assert.equal(tf2t.ok, true, JSON.stringify(tf2t));
const countdown = await learnTable(prog((m, th) => (th.length >= 190 ? "D" : "C")));
assert.equal(countdown.ok, false);
const rand = await learnTable(async (seqs, seed) => seqs.map((s) => [...s].map((_, i) => ((i * 7 + seed) % 3 ? "C" : "D")).join("")));
assert.equal(rand.ok, false); assert.equal(rand.why, "it is random");
const cyc = await learnTable(prog((m) => ("CCD"[m.length % 3])));
assert.equal(cyc.ok, true, JSON.stringify(cyc));
console.log("grim", grim.table, "tf2t", tf2t.table, "cycle", cyc.table, "countdown:", countdown.why);
// season 2's slot: gno/tables/s2table1 (tested by gno/tests/s2_table_enter) is slotSource's output for slot 1
{
  const A = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", dir = new URL("../gno/tables/", import.meta.url);
  for (const f of fs.readdirSync(new URL("ruletable1/", dir))) {
    if (!f.endsWith(".gno") || f.endsWith("_test.gno")) continue;
    const got = slotSource(fs.readFileSync(new URL("ruletable1/" + f, dir), "utf8"), 1, { season: 2, admin: A, clean: `gno.land/r/${A}/season2/league`, noisy: `gno.land/r/${A}/season2/noisy` });
    assert.equal(got, fs.readFileSync(new URL("s2table1/" + f.replace("ruletable1", "s2table1"), dir), "utf8"), f);
    assert.ok(!/ecoleague\/v1|noisy\/league/.test(got), f + " still names season 1");
    assert.equal(slotSource(fs.readFileSync(new URL("ruletable1/" + f, dir), "utf8"), 3), fs.readFileSync(new URL("ruletable1/" + f, dir), "utf8").replace(/\bruletable1\b/g, "ruletable3"));
  }
  console.log("season 2 slot source: ok");
}
console.log("tables-test: ok");
