#!/usr/bin/env node
// ecodry-check.mjs: checks that the off-chain dry run (tools/ecodry) gives the
// same forecast as the realm itself. The filetest gno/tests/eco8_dryfixture
// runs the founding population and one entry, prints the league's CellsJSON
// and the ecology's StateJSON, enters gno/tests/ecodryfixture (made by
// tools/wrap.mjs with eco: true from tools/testdata/ecodry-body.txt) and prints
// ecology.Forecast for it. This script feeds the printed state to tools/ecodry
// with the same name, slug, author and body and compares the two forecasts.
// It also checks the replay of 1980 (ecology/v2): with ECODRY_VMCHECK=1 tools/ecodry
// runs seed 0's replay through the realm's own TrialJSON in the gno VM and requires
// tools/replay.mjs (the JavaScript port the forecast uses for its 8 seeds) to give
// the same bytes ("replayVM": true).
// Run after gno test --update-golden-tests ./tests/eco8_dryfixture (GNO and
// GNOROOT as for tools/ecodry).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(ROOT, "gno/tests/eco8_dryfixture/filetests/eco8_dryfixture_filetest.gno"), "utf8");
const out = src.slice(src.indexOf("// Output:\n") + 11).split("\n").map((l) => l.replace(/^\/\/ ?/, ""));
const after = (tag) => out[out.indexOf(tag) + 1];
const cells = JSON.parse(after("@@cells")), state = JSON.parse(after("@@state")), want = after("@@forecast");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecodry-check-"));
const stateFile = path.join(dir, "state.json");
fs.writeFileSync(stateFile, JSON.stringify({ cells, state, realms: [{ path: "gno.land/r/tavern/ecoalld", dir: path.join(ROOT, "gno/tests/ecoalld") }] }));
let res;
try {
  res = JSON.parse(execFileSync(path.join(ROOT, "tools/ecodry"), ["--name", "Forgiving Tit for Tat", "--slug", "dryfixture", "--author", "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy",
    "--body-file", path.join(ROOT, "tools/testdata/ecodry-body.txt"), "--state", stateFile, "--json"], { encoding: "utf8", maxBuffer: 16 << 20, env: { ...process.env, ECODRY_VMCHECK: "1", ECODRY_SHARED: "1" } }));
} catch (e) { res = JSON.parse(String(e.stdout || "{}") || "{}"); }
fs.rmSync(dir, { recursive: true, force: true });
if (!res.ok) { console.error("ecodry failed:", res.stage, res.error); process.exit(1); }
const got = JSON.stringify(res.forecast);
const same = got === JSON.stringify(JSON.parse(want));
const replayVM = res.replay && res.replay.vmChecked === true;
console.log(JSON.stringify({ same, replayVM, ms: res.ms, gas: res.gas.filetest, sandbox: res.sandbox, share: res.forecast.share, extinctGen: res.forecast.extinctGen, bytes: got.length }));
process.exit(same && replayVM ? 0 : 1);
