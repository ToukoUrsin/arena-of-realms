#!/usr/bin/env node
// mainnet-chain.mjs: deploys the mainnet set in dependency order as gno.land's package approval enables each layer
// (gpas.gno.land: a review, then about an hour before a passed package is enabled), then founds the league, posts the
// founding run as one checked population claim, releases its bond once Final, and (if the balance allows) posts one test
// lie on checked/hashchain and strikes it. Every transaction goes through tools/mainnet-deploy.mjs (simulated first,
// logged to gno/deploy-log.jsonl). State in ref/mainnet/chain-state.json so a restart resumes.
//   GNOKEY_PASSWORD=... node tools/mainnet-chain.mjs
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import * as C from "./claims.mjs"; import * as S from "./strike-core.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ADM = S.ADMIN, RPC = "https://rpc.gno.land:443";
const SF = path.join(ROOT, "ref/mainnet/chain-state.json");
const st = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, "utf8")) : { done: {} };
const save = () => { fs.writeFileSync(SF, JSON.stringify(st, null, 1)); publish().catch((e) => say("publish", e.message)); };
// after each step: numbers.json's mainnet block, the README's mainnet line, mainnet-status.md, a commit and a push
async function publish() {
  const { mainnetNumbers } = await import("./mainnet-numbers.mjs");
  const f = path.join(ROOT, "numbers.json"), nj = JSON.parse(fs.readFileSync(f, "utf8"));
  nj.mainnet = await mainnetNumbers(ROOT);
  fs.writeFileSync(f, JSON.stringify(nj, null, 1) + "\n");
  const sh = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8" });
  sh("node", ["tools/readme-strike.mjs"]); sh("node", ["tools/mainnet-status.mjs"]);
  try { sh("git", ["add", "numbers.json", "README.md", "ref/mainnet", "gno/deploy-log.jsonl"]); sh("git", ["commit", "-q", "-m", "Mainnet: " + Object.keys(st.done).join(", ") + " (tools/mainnet-chain.mjs)\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"]); sh("git", ["push", "-q", "origin", "ecology"]); } catch (e) { say("git", String(e.message).slice(0, 200)); }
}
const say = (...a) => console.log(new Date().toISOString(), ...a);
async function abci(p, data = "") {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(15_000), body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: p, data: Buffer.from(data).toString("base64") } }) }).then((x) => x.json());
  const rb = r.result.response.ResponseBase; if (rb.Error) throw new Error((rb.Log || "").split("\n")[1] || "query failed");
  return rb.Data ? Buffer.from(rb.Data, "base64").toString() : "";
}
const unq = (s) => { const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim()); return m ? JSON.parse('"' + m[1] + '"') : s; };
const live = async (p) => { try { return (await abci("vm/qfile", p)).length > 0; } catch { return false; } };
const height = async () => +(await fetch(RPC.replace(/:443$/, "") + "/status").then((r) => r.json())).result.sync_info.latest_block_height;
const balance = async () => +(/(\d+)ugnot/.exec(await abci("bank/balances/" + ADM)) || [])[1] || 0;
function run(args, extraEnv = {}) {
  try { const out = execFileSync("node", [path.join(ROOT, "tools/mainnet-deploy.mjs"), ...args], { encoding: "utf8", env: { ...process.env, ...extraEnv }, maxBuffer: 1 << 26 }); const rec = JSON.parse(out.trim().split("\n").pop()); return rec; }
  catch (e) { const o = String(e.stdout || "") + String(e.stderr || ""); say("tx failed", args.slice(0, 3).join(" "), o.slice(-600)); return null; }
}
const P = (s) => "gno.land/p/" + ADM + "/" + s, Rr = (s) => "gno.land/r/" + ADM + "/" + s;
const PKGS = [
  { key: "pd", dir: "../gno-mainnet/p/" + ADM + "/pd", path: P("pd"), dep: 2_000_000, needs: [] },
  { key: "replicator", dir: "../gno-mainnet/p/" + ADM + "/replicator", path: P("replicator"), dep: 2_500_000, needs: [] },
  { key: "claimcheck", dir: "../gno-mainnet/p/" + ADM + "/claimcheck", path: P("claimcheck"), dep: 3_000_000, needs: [] },
  { key: "legends", dir: "../gno-mainnet/p/" + ADM + "/legends", path: P("legends"), dep: 3_500_000, needs: [P("pd")] },
  { key: "hashchain", dir: "../gno-mainnet/r/" + ADM + "/checked/hashchain", path: Rr("checked/hashchain"), dep: 2_000_000, needs: [P("claimcheck")] },
  { key: "addclaimcheck", dir: "../gno-mainnet/r/" + ADM + "/addclaimcheck", path: Rr("addclaimcheck"), dep: 2_000_000, needs: [P("claimcheck")], keepTests: true },
  { key: "ecoleague", dir: "../gno-mainnet/r/" + ADM + "/ecoleague/v1", path: Rr("ecoleague/v1"), dep: 11_000_000, needs: [P("pd"), P("legends")] },
  { key: "checked", dir: "../gno-mainnet/r/" + ADM + "/checked/ecology", path: Rr("checked/ecology"), dep: 5_000_000, needs: [P("claimcheck"), P("replicator"), Rr("ecoleague/v1")] },
];
// already submitted by hand before this tool (logged in deploy-log.jsonl)
for (const k of ["claimcheck", "pd", "replicator"]) st.done["addpkg:" + k] = st.done["addpkg:" + k] || "submitted by hand";
const FLOOR = 8_000_000;
const end = Date.now() + 12 * 3600_000;
async function recordLive() { for (const p of PKGS) if (!st.done["live:" + p.key] && await live(p.path)) { st.done["live:" + p.key] = { at: new Date().toISOString(), height: await height() }; save(); say("enabled", p.path); } }
let pass = 0; // ONE_PASS=1: run one pass and stop
while (Date.now() < end) {
  if (process.env.ONE_PASS && pass++) { await recordLive(); break; }
  for (const p of PKGS) {
    if (st.done["addpkg:" + p.key]) continue;
    let ok = true; for (const n of p.needs) if (!(await live(n))) { ok = false; break; }
    if (!ok) continue;
    say("submitting", p.path);
    const r = run(["addpkg", p.dir, p.path, String(p.dep)], p.keepTests ? { KEEP_TESTS: "1" } : {});
    if (r && r.ok) { st.done["addpkg:" + p.key] = { height: r.height, hash: r.hash }; save(); }
  }
  // the league founding: Play until the 120 matches of 1980 are played
  if (!st.done.founded && await live(Rr("ecoleague/v1"))) {
    const left = +unq(await abci("vm/qeval", Rr("ecoleague/v1") + ".Left()")).replace(/[^0-9]/g, "");
    if (left > 0) { const r = run(["call", Rr("ecoleague/v1"), "Play", "--deposit", "3000000", "--", "40"]); if (!r) run(["call", Rr("ecoleague/v1"), "Play", "--deposit", "3000000", "--", "10"]); continue; }
    st.done.founded = { height: await height() }; save(); say("league founded");
  }
  // the founding run as one checked claim, computed here from the league's stored matches (tools/claims.mjs)
  if (st.done.founded && !st.done.claim && await live(Rr("checked/ecology"))) {
    const cj = JSON.parse(unq(await abci("vm/qeval", Rr("ecoleague/v1") + ".CellsJSON()")));
    const run0 = C.population(C.league(cj), null);
    const r = run(["call", Rr("checked/ecology"), "PostPopulation", "--send", "1000000ugnot", "--deposit", "2000000", "--", "clean", C.hex(run0.final), C.csv(run0.leaves), ""]);
    if (r && r.ok) { st.done.claim = { height: r.height, hash: r.hash, id: r.result }; save(); say("claim posted", r.height); }
  }
  // its bond back once Final
  if (st.done.claim && !st.done.release && (await height()) >= st.done.claim.height + 300) {
    const r = run(["call", Rr("checked/ecology"), "Release", "--deposit", "1000000", "--", "10"]);
    if (r && r.ok) { st.done.release = { height: r.height, hash: r.hash }; save(); say("released"); }
  }
  // one test lie and its strike, while at least 8 GNOT stays
  if (st.done.release && !st.done.lie && (await live(Rr("checked/hashchain"))) && (await balance()) - 2_000_000 >= FLOOR) {
    const seed = "test lie on mainnet by the Arena of Realms builders (tavern), " + new Date().toISOString();
    const L = S.lie(seed, { interval: 123 });
    const r = run(["call", Rr("checked/hashchain"), "Post", "--send", "100000ugnot", "--deposit", "1000000", "--", ...L.args]);
    if (r && r.ok) {
      st.done.lie = { height: r.height, hash: r.hash, id: r.result, interval: L.interval, seed }; save();
      const h = S.honest(seed); const id = +String(r.result).replace(/[^0-9]/g, "");
      const s = run(["call", Rr("checked/hashchain"), "Check", "--deposit", "1000000", "--", ...S.checkArgs(id, L.interval, h, L.leaves)]);
      if (s && s.ok) { st.done.strike = { height: s.height, hash: s.hash, result: s.result, gasUsed: s.gasUsed }; save(); say("struck", s.result); }
    }
  }
  await recordLive();
  const all = PKGS.every((p) => st.done["addpkg:" + p.key]) && st.done.claim && st.done.release && (st.done.strike || (await balance()) - 2_000_000 < FLOOR);
  if (all && PKGS.every((p) => true)) { let ok = true; for (const p of PKGS) if (!(await live(p.path))) ok = false; if (ok) { say("all done"); break; } }
  await new Promise((r) => setTimeout(r, 120_000));
}
