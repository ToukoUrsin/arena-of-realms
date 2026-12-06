// repro30.mjs: compares the Gno arena's classic tournament over seeds 1..30
// (gno/repro30/sNN filetests, run with gno test) with the Python axelrod 4.14
// reference over seeds 1..30 (ref/axl_seeds30.py). Writes ref/gno_seeds30.json
// and ref/repro30.json.   node ref/repro30.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const legends = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/classic1980.json"), "utf8"));
const NAMES = legends.names; // 1980 paper order, as the arena names them
const N = NAMES.length, S = 30;

// Gno: one ClassicText per seed, "name points*1000/match"
const gno = [];
for (let s = 1; s <= S; s++) {
  const n = "s" + String(s).padStart(2, "0");
  const src = fs.readFileSync(path.join(ROOT, "gno/repro30", n, "filetests", n + "_filetest.gno"), "utf8");
  const out = /\/\/ Output:\n([\s\S]*?)(?:\n\n|\n?$)/.exec(src)[1].split("\n").filter((l) => l.startsWith("// ")).map((l) => l.slice(3));
  const row = new Array(N).fill(null);
  for (const l of out) { const m = /^(.*) (\d+)$/.exec(l); row[NAMES.indexOf(m[1])] = Number(m[2]) / 1000; }
  if (row.includes(null)) throw new Error("seed " + s + ": missing a legend");
  gno.push(row);
}
fs.writeFileSync(path.join(ROOT, "ref/gno_seeds30.json"), JSON.stringify({ note: "average points per match (200 moves) of each legend in the Gno arena's classic tournament, 5 repetitions, seeds 1..30; names in 1980 paper order", names: NAMES, seeds: Object.fromEntries(gno.map((r, i) => [i + 1, r])) }, null, 1));

// Python axelrod: per_match in axelrod_first_strategies order (= paper order)
const axl = JSON.parse(fs.readFileSync(path.join(ROOT, "ref/axl_seeds30.json"), "utf8"));
const py = [];
for (let s = 1; s <= S; s++) py.push(axl.seeds[String(s)].per_match);

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const colMeans = (rows) => Array.from({ length: N }, (_, k) => mean(rows.map((r) => r[k])));
const ranks = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]); const r = new Array(v.length); o.forEach(([, i], p) => (r[i] = p + 1)); return r; };
function spearman(a, b) { const ra = ranks(a), rb = ranks(b); const d2 = ra.reduce((s, x, i) => s + (x - rb[i]) ** 2, 0); return 1 - (6 * d2) / (N * (N * N - 1)); }
const mad = (g, p) => mean(g.map((x, i) => Math.abs(x - p[i])));
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };

const gm = colMeans(gno), pm = colMeans(py);
const gp = ranks(gm), pp = ranks(pm);
// mean place per seed
const meanPlace = (rows) => colMeans(rows.map(ranks));

// bootstrap: resample the 30 seeds of each side independently (the two RNGs are unrelated)
let st = 0x2545f491n;
const rnd = () => { st ^= st << 13n; st &= 0xffffffffffffffffn; st ^= st >> 7n; st ^= st << 17n; st &= 0xffffffffffffffffn; return Number(st % 1000000n) / 1000000; };
const B = 10000, boots = [];
for (let b = 0; b < B; b++) {
  const gs = [], ps = [];
  for (let i = 0; i < S; i++) { gs.push(gno[Math.floor(rnd() * S)]); ps.push(py[Math.floor(rnd() * S)]); }
  boots.push(mad(colMeans(gs), colMeans(ps)));
}
boots.sort((a, b) => a - b);
// what the same statistic gives when both sides come from one pooled population
// (Gno and Python seeds mixed): the part of the difference that is seed noise
const pool = [...gno, ...py], nulls = [];
for (let b = 0; b < B; b++) {
  const gs = [], ps = [];
  for (let i = 0; i < S; i++) { gs.push(pool[Math.floor(rnd() * 2 * S)]); ps.push(pool[Math.floor(rnd() * 2 * S)]); }
  nulls.push(mad(colMeans(gs), colMeans(ps)));
}
nulls.sort((a, b) => a - b);
const r3 = (x) => Math.round(x * 1000) / 1000;
const per = NAMES.map((name, k) => ({
  paperPlace: k + 1, name, pythonName: axl.names[k],
  gnoMean: r3(gm[k]), pythonMean: r3(pm[k]), diff: r3(gm[k] - pm[k]),
  gnoSd: r3(sd(gno.map((r) => r[k]))), pythonSd: r3(sd(py.map((r) => r[k]))),
  gnoPlace: gp[k], pythonPlace: pp[k],
  gnoMeanPlacePerSeed: r3(meanPlace(gno)[k]), pythonMeanPlacePerSeed: r3(meanPlace(py)[k]),
}));
const out = {
  what: "Classic Axelrod 1980 tournament (15 strategies, 200 moves, 5 repetitions), seeds 1..30: Gno arena (gno test) vs Python axelrod " + axl.axelrod + ". Scores are average points per match.",
  seeds: S, gnoVersion: "gno v1.8.1", axelrod: axl.axelrod,
  spearmanOfMeans: r3(spearman(gm, pm)),
  spearmanPerSeed: { mean: r3(mean(gno.map((g, i) => spearman(g, py[i])))), min: r3(Math.min(...gno.map((g, i) => spearman(g, py[i])))) },
  samePlaceCount: per.filter((p) => p.gnoPlace === p.pythonPlace).length,
  meanAbsDiff: r3(mad(gm, pm)),
  meanAbsDiffBootstrap95: [r3(boots[Math.floor(B * 0.025)]), r3(boots[Math.floor(B * 0.975)])],
  bootstrap: B + " resamples of the 30 seeds, each side resampled independently (the interval sits above the point estimate because resampling adds noise to an absolute difference)",
  noiseOnlyMeanAbsDiff: { median: r3(nulls[B >> 1]), p95: r3(nulls[Math.floor(B * 0.95)]), how: "same statistic with both sides resampled from the pooled 60 seeds: the value expected if Gno and Python played identical strategies with different random streams" },
  maxAbsDiff: per.reduce((m, p) => (Math.abs(p.diff) > Math.abs(m.diff) ? p : m)),
  strategies: per,
};
fs.writeFileSync(path.join(ROOT, "ref/repro30.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ spearman: out.spearmanOfMeans, perSeed: out.spearmanPerSeed, samePlace: out.samePlaceCount, mad: out.meanAbsDiff, ci: out.meanAbsDiffBootstrap95, noise: out.noiseOnlyMeanAbsDiff, max: out.maxAbsDiff.name + " " + out.maxAbsDiff.diff }));
