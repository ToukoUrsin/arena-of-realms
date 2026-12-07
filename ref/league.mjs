// Reads the open league's state and storage from Onyx and writes ref/league.json.
// node ref/league.mjs
import { writeFileSync } from "node:fs";
const RPC = process.env.GNO_RPC || "https://rpc.onyx.testnets.gno.land:443";
const PKG = "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/openleague";
async function abci(path, data) {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path, data: Buffer.from(data).toString("base64") } }) });
  const j = await r.json(), rb = j.result.response.ResponseBase;
  if (rb.Error) throw new Error(rb.Log);
  return { text: Buffer.from(rb.Data, "base64").toString(), height: +j.result.response.Height };
}
const unq = (s) => { const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim()); return m ? JSON.parse('"' + m[1] + '"') : s; };
const height = +(await (await fetch(RPC + "/status")).json()).result.sync_info.latest_block_height;
const st = await abci("vm/qstorage", PKG);
const [, bytes, deposit] = /storage: (\d+), deposit: (\d+)/.exec(st.text).map(Number);
const lg = JSON.parse(unq((await abci("vm/qeval", PKG + ".LeagueJSON()")).text));
const out = { realm: PKG, readAtHeight: height, storageBytes: bytes, depositUgnot: deposit, programs: lg.programs, matches: lg.matches,
  entries: lg.field.filter((f) => f.author).length, field: lg.field.map(({ id, name, place, score, moves, height }) => ({ id, name, place, score, moves, height })) };
// every program that joined after the import: the Play transactions of its block that wrote to the league
const joins = [];
for (const p of lg.field.filter((f) => f.height > 1682921)) {
  const j = await (await fetch(RPC + "/block_results?height=" + p.height)).json();
  const txs = (j.result?.results?.deliver_tx || []).map((t) => ({ gas: +t.GasUsed, ev: (t.ResponseBase?.Events || []).find((e) => e.pkg_path === PKG && e.bytes_delta) })).filter((t) => t.ev);
  joins.push({ id: p.id, name: p.name, height: p.height, playTxs: txs.length, gas: txs.reduce((s, t) => s + t.gas, 0), bytes: txs.reduce((s, t) => s + +t.ev.bytes_delta, 0), matches: lg.field.filter((f) => f.height <= p.height).length });
}
out.joins = joins;
writeFileSync(new URL("./league.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(out.programs, "programs", out.matches, "matches", bytes, "bytes", deposit, "ugnot");
