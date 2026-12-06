#!/usr/bin/env node
// sample30.mjs: is the sample program's win luck? Enters Tit for Two Tats (Axelrod's
// sample program) and Tit for Tat as the sixteenth program 30 times each with
// tools/dryrun (the deployed arena code, off chain). The arena seeds a challenge from
// the entrant's package path, so 30 different slugs give 30 different seeds.
// Writes ref/sample30.json, which tools/numbers.mjs and the web page (GET /api/seeds) read.
//   GNO=... GNOROOT=... node ref/sample30.mjs
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AUTHOR = "g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy";
const BODIES = {
  tf2t: "n := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nreturn C",
  tft: "if len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]",
};
const SLUG = { tf2t: "sampleprogram", tft: "titfortatcopy" };
const N = 30;
const one = (k, i) => new Promise((res, rej) => {
  const slug = SLUG[k] + i;
  execFile(path.join(ROOT, "tools/dryrun"), ["--name", slug, "--slug", slug, "--author", AUTHOR, "--body", BODIES[k], "--json"],
    { encoding: "utf8", maxBuffer: 4 << 20 }, (err, out) => {
      try { const j = JSON.parse(out); res({ k, slug, place: j.place, avg: j.avg, ok: j.ok }); }
      catch { rej(new Error(slug + ": " + (err?.message || out.slice(-300)))); }
    });
});
const jobs = [];
for (let i = 0; i < N; i++) for (const k of ["tf2t", "tft"]) jobs.push([k, i]);
const out = [];
for (let i = 0; i < jobs.length; i += 8) out.push(...await Promise.all(jobs.slice(i, i + 8).map(([k, n]) => one(k, n))));
const by = (k) => out.filter((r) => r.k === k).sort((a, b) => +a.slug.replace(/\D/g, "") - +b.slug.replace(/\D/g, ""));
const tf2t = by("tf2t"), tft = by("tft");
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
// bootstrap 95% interval of the difference in mean score, resampling each side independently (seeded)
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const a = tf2t.map((r) => r.avg), b = tft.map((r) => r.avg), diffs = [];
for (let r = 0; r < 10000; r++) diffs.push(mean(a.map(() => a[Math.floor(rnd() * N)])) - mean(b.map(() => b[Math.floor(rnd() * N)])));
diffs.sort((x, y) => x - y);
const stats = {
  tf2tMean: mean(a), tftMean: mean(b), diff: mean(a) - mean(b), ci: [diffs[249], diffs[9749]],
  tf2tFirst: tf2t.filter((r) => r.place === 1).length, tf2tWorst: Math.max(...tf2t.map((r) => r.place)),
  tftFirst: tft.filter((r) => r.place === 1).length, tftBest: Math.min(...tft.map((r) => r.place)),
  tf2tRange: [Math.min(...a), Math.max(...a)], tftRange: [Math.min(...b), Math.max(...b)],
};
fs.writeFileSync(path.join(ROOT, "ref/sample30.json"), JSON.stringify({ method: "tools/dryrun (deployed arena code, classic 1980 field from chain), 30 seeds each; seed is derived from the package path", tf2t, tft, stats }, null, 1) + "\n");
console.log(JSON.stringify(stats));
