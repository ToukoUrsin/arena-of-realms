// tools/test-release.mjs: a test release by our own test tools. It runs the forecast, then the no-wallet release, as
// the page does, and prints the timings of each step. It sends the header x-builder-test with the secret token
// (BUILDER_TEST_TOKEN, or ECO_BUILDER_TEST_TOKEN as hsec names it), so the server marks the realm as a builder test
// entry (app/ours.mjs) and every page labels it so. Without the token it refuses to run.
//   hsec exec --only ECO_BUILDER_TEST_TOKEN -- node tools/test-release.mjs <app url> <name> <body of move> [nocheck]
const TOKEN = process.env.BUILDER_TEST_TOKEN || process.env.ECO_BUILDER_TEST_TOKEN || "";
if (!TOKEN) { console.error("no BUILDER_TEST_TOKEN: a test release must be marked as one (run it under hsec exec --only ECO_BUILDER_TEST_TOKEN)"); process.exit(2); }
const APP = process.argv[2], name = process.argv[3], body = process.argv[4], skipCheck = process.argv[5] === "nocheck";
let cookie = "";
const api = async (p, opts = {}) => {
  const r = await fetch(APP + p, { ...opts, headers: { ...(opts.headers || {}), "content-type": "application/json", "x-builder-test": TOKEN, cookie } });
  const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || r.status), { code: r.status }); return j;
};
const T0 = Date.now(), s = (t) => +((t - T0) / 1000).toFixed(1);
const out = { name };
if (!skipCheck) { const c = await api("/api/eco/check", { method: "POST", body: JSON.stringify({ name, body }) }); out.check = { s: s(Date.now()), ok: c.ok, cached: c.cached, ms: c.ms, stage: c.stage, error: c.error }; if (!c.ok) { console.log(JSON.stringify(out)); process.exit(1); } }
const tClick = Date.now();
let e; try { e = await api("/api/eco/enter", { method: "POST", body: JSON.stringify({ name, body }) }); } catch (x) { out.enterError = x.message; console.log(JSON.stringify(out)); process.exit(1); }
out.path = e.path;
let j, cleanAt = null, resultAt = null;
for (;;) {
  try { j = await api("/api/job?id=" + e.job); } catch (x) { out.pollError = x.message; await new Promise((r) => setTimeout(r, 2000)); if (Date.now() - tClick > 900_000) break; continue; }
  const rep = j.steps.find((x) => x.key === "replay"), eco = j.steps.find((x) => x.key === "ecology");
  if (!cleanAt && rep && rep.status === "ok" && rep.claim != null) cleanAt = Date.now();
  if (!resultAt && (j.result || j.replay)) resultAt = Date.now();
  if (j.done) break;
  await new Promise((r) => setTimeout(r, 1000));
}
out.clickToCleanClaimS = cleanAt ? +((cleanAt - tClick) / 1000).toFixed(1) : null;
out.clickToCleanResultS = resultAt ? +((resultAt - tClick) / 1000).toFixed(1) : null;
out.clickToDoneS = +((Date.now() - tClick) / 1000).toFixed(1);
out.error = j && j.error;
out.steps = j && j.steps.map((x) => [x.key, x.status, x.t1 ? +((x.t1 - x.t0) / 1000).toFixed(1) : null, x.t0 ? +((x.t0 - tClick) / 1000).toFixed(1) : null, x.claim, (x.txs || []).length || undefined, x.error ? String(x.error).slice(0, 160) : undefined, x.cached || undefined, x.note]);
out.result = j && j.result ? { share: j.result.program?.share, claim: j.result.claim?.id } : null;
console.log(JSON.stringify(out));
