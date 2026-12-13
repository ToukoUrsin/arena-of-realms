// see mainnet-cost.sh
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { execFileSync } from "node:child_process";
import * as C from "../tools/claims.mjs";
const ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", T1 = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5", RPC = "http://127.0.0.1:26657";
const LEG = [{"slug":"tft","addr":"g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324"},{"slug":"tidemanchieruzzi","addr":"g1lx8ytk0gqfy0npm0z93htaajwkxmp5s7vl8dsr"},{"slug":"nydegger","addr":"g1rkrd3c3jrvfzqf7ueepqdy46j28a5daz53ys0u"},{"slug":"grofman","addr":"g1g26utxtp49k7ykrk6xy0md99ajgwh6n9yltw54"},{"slug":"shubik","addr":"g1nhpuhqvgs54dewz8a0hyemrt6n5vveey8pz2nh"},{"slug":"steinrapoport","addr":"g1veezsurahl9p54frzw6pj39f7ueapha8g9zqyx"},{"slug":"grudger","addr":"g1gutkcfmjefcffg3affjacjledfjs9zsy5j90d0"},{"slug":"davis","addr":"g1my6ey2yrc0as6vkjkqnkaejxh5eg8pw9s44kf2"},{"slug":"graaskamp","addr":"g1hrz9mzw38vf5ueathtmn3h5rsum4v0ty9kwf9h"},{"slug":"downing","addr":"g1t9su0ksjsgctq5jl07wswcp6433hf9uwnl0tk6"},{"slug":"feld","addr":"g10vhfeyp4a9sntnd8lt4jjk02j2pztw0x09zvy2"},{"slug":"joss","addr":"g1632896qktr029ltftxuge4wkj98fxy2xx2qngu"},{"slug":"tullock","addr":"g17wsqfxsk2mgxr9lcpms86wdtaa7s6svll4fv06"},{"slug":"anonymous","addr":"g1wq8plucx04yzkgctjeegklxc0t2gk5rwx6u8c7"},{"slug":"random","addr":"g183wtj820uc649d7a4g45ec3xdc4vdr20ht6m82"}];
const W = fs.mkdtempSync(path.join(os.tmpdir(), "mcw-"));
// a package dir (from gno/), copied without tests, our address replaced by test1's; legend realms moved under it
function stage(rel, rename) {
  const d = path.join(W, rename || rel); fs.mkdirSync(d, { recursive: true });
  for (const f of fs.readdirSync(path.join("gno-mainnet", rel))) {
    const src = path.join("gno-mainnet", rel, f);
    if (!fs.statSync(src).isFile() || /_test\.gno$|_filetest/.test(f)) continue;
    let s = fs.readFileSync(src, "utf8").split(ADM).join(T1);
    if (rename) s = s.split(rel.replace(/^r\//, "gno.land/r/")).join(("gno.land/" + rename).split(ADM).join(T1));
    fs.writeFileSync(path.join(d, f), s);
  }
  return d;
}
const out = [];
function tx(kind, args, label, send) {
  const full = ["maketx", kind, ...args, ...(send ? ["-send", send] : []), "-gas-wanted", "2900000000", "-gas-fee", "2900000ugnot", "-max-deposit", "100000000ugnot", "-chainid", "dev", "-remote", RPC, "-broadcast", "-insecure-password-stdin", "-home", "/tmp/mchome", "test1"];
  let o;
  try { o = execFileSync("/tmp/gb/gnokey", full, { input: "pw\n", encoding: "utf8", maxBuffer: 1 << 26 }); } catch (e) { o = String(e.stdout || "") + String(e.stderr || ""); }
  const g = (re) => (re.exec(o) || [])[1];
  const r = { label, ok: /OK!/.test(o), gas: +g(/GAS USED:\s+(\d+)/) || 0, delta: +g(/STORAGE DELTA:\s+(-?\d+)/) || 0, storageFee: +(g(/STORAGE FEE:\s+(\d+)ugnot/) || 0), result: (g(/\(([^)]*)\)\s*\n/) || "").slice(0, 80), err: /OK!/.test(o) ? undefined : (o.split("\n").find((l) => /Data:|panic|Error/.test(l)) || o.slice(0, 200)).slice(0, 240) };
  out.push(r); console.log(JSON.stringify(r)); return r;
}
const addpkg = (rel, pkgpath, rename) => tx("addpkg", ["-pkgpath", pkgpath.split(ADM).join(T1), "-pkgdir", stage(rel, rename)], "addpkg " + pkgpath);
const call = (pkg, func, args = [], label, send) => tx("call", ["-pkgpath", pkg.split(ADM).join(T1), "-func", func, ...args.flatMap((a) => ["-args", String(a)])], label || pkg.split("/").slice(-2).join("/") + "." + func, send);
async function q(expr) {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qeval", data: Buffer.from(expr.split(ADM).join(T1)).toString("base64") } }) }).then((x) => x.json());
  const rb = r.result.response.ResponseBase; if (rb.Error) throw new Error((rb.Log || "").split("\n")[1]);
  return Buffer.from(rb.Data, "base64").toString();
}
const P = (s) => "gno.land/p/" + ADM + "/" + s, Rr = (s) => "gno.land/r/" + ADM + "/" + s;
// the one-world mainnet build (gno-mainnet/)
for (const p of ["pd", "legends", "replicator", "claimcheck"]) addpkg("p/" + ADM + "/" + p, P(p));
for (const r of ["ecoleague/v1", "checked/ecology", "checked/hashchain", "addclaimcheck"]) addpkg("r/" + ADM + "/" + r, Rr(r));
for (let i = 0; i < 80; i++) { const left = +(await q(Rr("ecoleague/v1") + ".Left()")).replace(/[^0-9]/g, ""); if (!left) break; const r = call(Rr("ecoleague/v1"), "Play", [40], "clean league Play"); if (!r.ok && /out of gas/.test(r.err || "")) call(Rr("ecoleague/v1"), "Play", [10], "clean league Play"); }
const prep = [...(await q(Rr("checked/ecology") + '.Prepare("clean","population","")')).matchAll(/\("([^"]*)" string\)/g)].map((m) => m[1]);
// parity: tools/claims.mjs (the server's poster, the watcher) from the league's stored matches gives the same claim
const unq = (s) => JSON.parse(JSON.parse('"' + /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim())[1] + '"'));
const cj = unq(await q(Rr("ecoleague/v1") + ".CellsJSON()"));
const run = C.population(C.league(cj), null);
const parity = { finalSame: C.hex(run.final) === prep[0], leavesSame: C.csv(run.leaves) === prep[1], shares: C.decode(run.final).sh.map((x) => Number(x) / 2 ** 40) };
console.log("PARITY", JSON.stringify(parity));
fs.writeFileSync("ref/mainnet/gnodev-parity.json", JSON.stringify({ ...parity, ids: cj.members.map((m) => m.id) }, null, 1));
call(Rr("checked/ecology"), "PostPopulation", ["clean", prep[0], prep[1], ""], "PostPopulation (clean founding run, 41 checkpoints)", "1000000ugnot");
fs.writeFileSync("/tmp/mc/result.json", JSON.stringify(out, null, 1));
fs.mkdirSync("ref/mainnet", { recursive: true }); fs.writeFileSync("ref/mainnet/gnodev-cost-mainnet-build.json", JSON.stringify(out, null, 1));
const sum = (f) => out.filter(f).reduce((a, r) => ({ gas: a.gas + r.gas, storage: a.storage + r.storageFee, n: a.n + 1 }), { gas: 0, storage: 0, n: 0 });
console.log("SUM", JSON.stringify({ addpkg: sum((r) => r.label.startsWith("addpkg")), calls: sum((r) => !r.label.startsWith("addpkg")), failed: out.filter((r) => !r.ok).map((r) => r.label + ": " + r.err) }));
