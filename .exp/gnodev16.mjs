// drives finalleaders on the local gnodev chain (see gnodev16.sh)
import { execFileSync } from "node:child_process";
const RPC = "http://127.0.0.1:26657", ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", ECO = "gno.land/r/" + ADM + "/checked/ecology", FL = "gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders";
async function abci(path, data) {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path, data: Buffer.from(data).toString("base64") } }) }).then((x) => x.json());
  const rb = r.result.response.ResponseBase;
  if (rb.Error) throw new Error((rb.Log || "").split("\n").find((l) => /panic|Data|Msg/.test(l)) || "query failed");
  return Buffer.from(rb.Data, "base64").toString();
}
const height = async () => +(await fetch(RPC + "/status").then((r) => r.json())).result.sync_info.latest_block_height;
function tx(pkg, func, args, send) {
  try {
    const out = execFileSync("/tmp/gb/gnokey", ["maketx", "call", "-pkgpath", pkg, "-func", func, ...args.flatMap((a) => ["-args", String(a)]), ...(send ? ["-send", send] : []), "-gas-wanted", "2900000000", "-gas-fee", "3000000ugnot", "-max-deposit", "5000000ugnot",
      "-chainid", "dev", "-remote", RPC, "-broadcast", "-insecure-password-stdin", "-home", "/tmp/e2ehome", "test1"], { input: "pw\n", encoding: "utf8", maxBuffer: 1 << 26 });
    return "ok: " + ((/\((.*)\)\s*$/m.exec(out.split("OK!")[0]) || [])[1] || "").slice(0, 300) + " height " + (/HEIGHT:\s+(\d+)/.exec(out) || [])[1];
  } catch (e) { const s = String(e.stdout || "") + String(e.stderr || ""); return "refused: " + ((/finalleaders: [^"\n]*/.exec(s) || /panic[^\n]*/.exec(s) || [s.slice(0, 300)])[0]); }
}
const prep = await abci("vm/qeval", ECO + '.Prepare("clean","population","")');
const parts = [...prep.matchAll(/\("([^"]*)" string\)/g)].map((m) => m[1]);
console.log("prepare:", parts.length, "strings, final", parts[0].length / 2, "bytes");
console.log("post:", tx(ECO, "PostPopulation", ["clean", parts[0], parts[1], ""], "1000000ugnot"));
const posted = await height();
console.log("what (open):", await abci("vm/qeval", FL + ".What(0)"));
console.log("record while open:", tx(FL, "Record", ["0"]));
while ((await height()) < posted + 302) await new Promise((r) => setTimeout(r, 5000));
console.log("height", await height());
console.log("what (final):", await abci("vm/qeval", FL + ".What(0)"));
console.log("record when final:", tx(FL, "Record", ["0"]));
console.log("record again:", tx(FL, "Record", ["0"]));
console.log("render:\n" + (await abci("vm/qrender", FL + ":")));
