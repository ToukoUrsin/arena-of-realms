#!/usr/bin/env node
// future-replay.mjs: replays every match of round 1 of the future realm through its free
// read-only Match query, checks each program's counted points add up to its score in
// RoundJSON, and ranks the same field on the same moves had every match run all 200 moves.
// Writes ref/future-replay.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.GNO_RPC || "https://rpc.onyx.testnets.gno.land:443";
const FUT = "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future";
const ROUND = 1;
async function qeval(expr) {
  for (let t = 0; ; t++) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qeval", data: Buffer.from(FUT + "." + expr).toString("base64") } }) });
      const rb = (await r.json()).result.response.ResponseBase;
      if (rb.Error) throw new Error(rb.Log);
      const s = Buffer.from(rb.Data, "base64").toString();
      const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim());
      return JSON.parse(JSON.parse('"' + m[1] + '"'));
    } catch (e) { if (t >= 4) throw e; await new Promise((ok) => setTimeout(ok, 1000 * (t + 1))); }
  }
}
const PAY = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] };
const round = await qeval("RoundJSON(" + ROUND + ")");
const ids = round.field.map((f) => f.id);
const pairs = [];
for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
const acc = Object.fromEntries(ids.map((id) => [id, { cut: 0, cutMoves: 0, full: 0, fullMoves: 0 }]));
const lens = [];
let next = 0;
async function worker() {
  while (next < pairs.length) {
    const [a, b] = pairs[next++];
    const m = await qeval("Match(" + JSON.stringify(a) + "," + JSON.stringify(b) + "," + ROUND + ")");
    lens.push(m.len);
    let ca = 0, cb = 0, fa = 0, fb = 0;
    for (let k = 0; k < m.aMoves.length; k++) {
      const [pa, pb] = PAY[m.aMoves[k] + m.bMoves[k]];
      fa += pa; fb += pb;
      if (k < m.len) { ca += pa; cb += pb; }
    }
    if (ca !== m.aScore || cb !== m.bScore) throw new Error("score mismatch " + a + " " + b);
    const add = (id, c, f) => { acc[id].cut += c; acc[id].cutMoves += m.len; acc[id].full += f; acc[id].fullMoves += m.aMoves.length; };
    add(a, ca, fa);
    if (a !== b) add(b, cb, fb);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
for (const f of round.field) if (acc[f.id].cut !== f.score || acc[f.id].cutMoves !== f.moves) throw new Error("table mismatch " + f.id);
const r1 = (x) => Math.round(x * 10) / 10;
const rank = (key, mv) => [...ids].sort((x, y) => acc[y][key] / acc[y][mv] - acc[x][key] / acc[x][mv]);
const cutOrder = rank("cut", "cutMoves"), fullOrder = rank("full", "fullMoves");
const field = round.field.map((f) => ({ id: f.id, name: f.name, entry: !!f.author,
  cutPlace: cutOrder.indexOf(f.id) + 1, cutPer200: r1(acc[f.id].cut * 200 / acc[f.id].cutMoves),
  fullPlace: fullOrder.indexOf(f.id) + 1, fullPer200: r1(acc[f.id].full * 200 / acc[f.id].fullMoves) }));
const out = { what: "Every match of round " + ROUND + " of the future realm replayed through its free Match query. cut: the moves up to each match's drawn end (the round as played; points per counted move, shown per 200 moves). full: the same moves had every match run all 200.",
  realm: FUT, round: ROUND, seed: round.seed, matches: pairs.length, checked: "every match's counted points equal its Match score, and every program's sum equals its RoundJSON score",
  minLen: Math.min(...lens), maxLen: Math.max(...lens), meanLen: r1(lens.reduce((s, x) => s + x, 0) / lens.length), field };
fs.writeFileSync(path.join(ROOT, "ref/future-replay.json"), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(field.sort((a, b) => a.cutPlace - b.cutPlace).map((f) => [f.cutPlace, f.fullPlace, f.name, f.cutPer200, f.fullPer200])));
