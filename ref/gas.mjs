#!/usr/bin/env node
// gas.mjs: measures the Challenge gas of the web page's templates with tools/dryrun
// (the deployed arena code, off chain) and writes ref/gas.json. The Onyx numbers
// are copied from transactions on chain: Always Defect from gno/deploy-log.jsonl,
// Tit for Two Tats from block 1674289 (the first "Mail it in" from the web app).
//   GNO=... GNOROOT=... node ref/gas.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bodies = {
 "alld": "return D",
 "tft": "if len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]",
 "coinflip": "return pd.Choose(r, 0.5)",
 "tf2t": "n := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nreturn C",
 "grudger": "if pd.Count(theirs, D) > 0 {\n\treturn D\n}\nreturn C",
 "gtft": "n := len(theirs)\nif n == 0 || theirs[n-1] == C {\n\treturn C\n}\nreturn pd.Choose(r, 0.1)",
 "wsls": "n := len(mine)\nif n == 0 {\n\treturn C\n}\nif mine[n-1] == theirs[n-1] {\n\treturn C\n}\nreturn D"
};
const names = { alld: "Always Defect", tft: "Tit for Tat", tf2t: "Tit for Two Tats", wsls: "Win-Stay Lose-Shift", gtft: "Generous Tit for Tat", coinflip: "Coin flip", grudger: "Grudger" };
const dryrun = {};
for (const [k, body] of Object.entries(bodies)) {
  const j = JSON.parse(execFileSync(path.join(ROOT, "tools/dryrun"), ["--name", names[k], "--slug", "g" + k, "--author", "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy", "--body", body, "--json"], { encoding: "utf8" }));
  dryrun[k] = { name: names[k], place: j.place, avg: j.avg, gas: j.gas.challenge, chainEstimate: j.gas.chainEstimate };
}
const onyx = {
  alld: { name: "Always Defect", gas: 823803768, height: 1673864, hash: "CIUqJrENd8zzdv3VSw6OgRGlFwW7vGR9zNnVh1QDdys=" },
  tf2t: { name: "Tit for Two Tats", gas: 906604946, height: 1674289 },
};
fs.writeFileSync(path.join(ROOT, "ref/gas.json"), JSON.stringify({ measured: new Date().toISOString(), cap: 3000000000, onyx, dryrun }, null, 1) + "\n");
console.log(JSON.stringify({ onyx, dryrun }, null, 1));
