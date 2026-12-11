#!/usr/bin/env node
// e2e-eco-summary.mjs DIR T0 T1 T2: turns the raw outputs of tools/e2e-eco-local.sh into
// ref/e2e-eco-local.json (status codes, sizes, the guest job's steps and timing, gas per tx).
import fs from "node:fs";
import path from "node:path";
const [dir, t0, t1, t2] = process.argv.slice(2);
const out = { chain: "dev (gnodev v1.8.1, in memory, local: not Onyx)", note: "end-to-end run of the ecology on a local chain before deploying to Onyx", secondsFounding: t1 - t0, secondsServer: t2 - t1, endpoints: {} };
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".out")).sort()) {
  const s = fs.readFileSync(path.join(dir, f), "utf8"), i = s.lastIndexOf("\n");
  const body = s.slice(0, i), code = +s.slice(i + 1);
  let j = null; try { j = JSON.parse(body); } catch {}
  const e = { status: code, bytes: body.length };
  if (j && j.error) e.error = j.error;
  if (f.startsWith("gnoweb")) e.svgs = (body.match(/data:image\/svg\+xml;base64,/g) || []).length;
  if (f.startsWith("check") || f === "wrap.out") Object.assign(e, { ok: j?.ok, stage: j?.stage, line: j?.line, error: j?.error, ms: j?.ms, share: j?.forecast?.share, extinctGen: j?.forecast?.extinctGen, peakGen: j?.forecast?.peakGen, taker: j?.forecast?.taker });
  if (f.startsWith("state")) Object.assign(e, { gen: j?.gen, programs: j?.programs?.length, left: j?.left });
  if (f === "founding.out") Object.assign(e, { gens: j?.gens, done: j?.done });
  out.endpoints[f.replace(/\.out$/, "")] = e;
}
try {
  const job = JSON.parse(fs.readFileSync(path.join(dir, "job.json"), "utf8"));
  out.guestEntry = { done: job.done, error: job.error || null, timing: job.timing || null, forecast: job.forecast ? { share: job.forecast.share, extinctGen: job.forecast.extinctGen, peakGen: job.forecast.peakGen } : null,
    result: job.result ? { share: job.result.program.share, peak: job.result.program.peak, peakGen: job.result.program.peakGen, extinctGen: job.result.program.extinctGen, taker: job.result.program.taker, startGen: job.result.program.startGen } : null,
    steps: job.steps.map((s) => ({ key: s.key, status: s.status, seconds: s.t1 ? Math.round((s.t1 - s.t0) / 1000) : null, error: s.error, txs: (s.txs || []).map((t) => ({ kind: t.kind, gasUsed: t.gasUsed, storage: t.storage })) })) };
} catch (e) { out.guestEntry = { error: String(e.message) }; }
const log = fs.readFileSync(path.join(dir, "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
out.deploy = log.filter((l) => l.kind || /result|forecast|state/.test(l.step)).map((l) => ({ step: l.step, ok: l.ok, gasUsed: l.gasUsed, storage: l.storageDelta, height: l.height, ...(l.seconds != null ? { seconds: l.seconds, share: l.share, extinctGen: l.extinctGen, taker: l.taker } : {}), ...(/forecast$/.test(l.step) ? { share: l.share, extinctGen: l.extinctGen } : {}), ...(l.gen != null ? { gen: l.gen, programs: l.programs } : {}) }));
console.log(JSON.stringify(out, null, 1));
