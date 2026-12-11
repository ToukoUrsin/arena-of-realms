#!/usr/bin/env node
// eco-state.mjs: writes ref/eco-state/ (state.json and the source of every entry's realm), the
// copy of the ecology's population that the server falls back on when the Onyx RPC does not
// answer before its first read after a boot. Run before each deploy of hk-gnome-tavern-eco.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.GNO_RPC || "https://rpc.onyx.testnets.gno.land:443";
const ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const L = `gno.land/r/${ADM}/ecoleague/v1`, E = `gno.land/r/${ADM}/ecology/v1`;
const OUT = path.join(ROOT, "ref/eco-state");

async function post(body) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(RPC, { method: "POST", signal: AbortSignal.timeout(30_000), headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error("RPC answered " + r.status);
      return await r.json();
    } catch (e) { if (i >= 8) throw e; await new Promise((ok) => setTimeout(ok, 5000 * i)); }
  }
}
async function abci(p, data) {
  const rb = (await post({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: p, data: Buffer.from(data).toString("base64") } })).result.response.ResponseBase;
  if (rb.Error) throw new Error(rb.Log);
  return Buffer.from(rb.Data, "base64").toString();
}
async function q(pkg, expr) {
  const s = await abci("vm/qeval", pkg + "." + expr);
  const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim());
  return JSON.parse(JSON.parse('"' + m[1] + '"'));
}
// The RPC's nodes are not always at the same height: read until the league and the ecology agree
// (every entered program is the league member the ecology says it is).
let height, cells, state;
for (let i = 1; ; i++) {
  height = +(await post({ jsonrpc: "2.0", id: 1, method: "status", params: {} })).result.sync_info.latest_block_height;
  [cells, state] = [await q(L, "CellsJSON()"), await q(E, "StateJSON()")];
  if (state.programs.every((p) => p.legend || (cells.members[p.league] && cells.members[p.league].id === p.id)) && !state.programs.some((p) => p.enteredHeight > height)) break;
  if (i >= 12) throw new Error("the RPC's nodes kept disagreeing about the population");
  await new Promise((ok) => setTimeout(ok, 5000));
}
fs.rmSync(OUT, { recursive: true, force: true });
const realms = [];
for (const m of cells.members) {
  if (m.id.startsWith("1980/")) continue;
  const d = path.join(OUT, "src", m.id.replace(/^gno\.land\//, ""));
  fs.mkdirSync(d, { recursive: true });
  const files = (await abci("vm/qfile", m.id)).split("\n").map((s) => s.trim()).filter((f) => /^[\w.-]+\.(gno|toml)$/.test(f) && !/_test\.gno$/.test(f));
  for (const f of files) fs.writeFileSync(path.join(d, f), await abci("vm/qfile", m.id + "/" + f));
  if (!files.includes("gnomod.toml")) fs.writeFileSync(path.join(d, "gnomod.toml"), `module = "${m.id}"\ngno = "0.9"\n`);
  realms.push({ path: m.id });
}
fs.writeFileSync(path.join(OUT, "state.json"), JSON.stringify({ at: new Date().toISOString(), height, cells, state, realms }) + "\n");
console.log(JSON.stringify({ height, gen: state.gen, programs: state.programs.length, realms: realms.length }));
