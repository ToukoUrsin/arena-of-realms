#!/usr/bin/env node
// loadtest-eco.mjs: two visitors forecast and then release at the same time (no wallet), while the home
// page's reads are timed every 20 s; prints every timing as JSON lines. Each release is a real on-chain entry
// paid by the server's treasury, so the names say they are the builder's load tests.
//   hsec exec --only ECO_BUILDER_TEST_TOKEN -- node tools/loadtest-eco.mjs https://hk-gnome-tavern-eco.fly.dev [--no-release]
// Releases send the header x-builder-test with that token, so the server marks them as builder test entries (app/ours.mjs).
const BASE = process.argv[2] || "http://127.0.0.1:8080", RELEASE = !process.argv.includes("--no-release");
const TOKEN = process.env.BUILDER_TEST_TOKEN || process.env.ECO_BUILDER_TEST_TOKEN || "";
if (RELEASE && !TOKEN) { console.error("no BUILDER_TEST_TOKEN: test releases must be marked as ones (run under hsec exec --only ECO_BUILDER_TEST_TOKEN), or pass --no-release"); process.exit(2); }
const T0 = Date.now(), s = () => +((Date.now() - T0) / 1000).toFixed(1);
const out = (o) => console.log(JSON.stringify({ t: s(), ...o }));
const progs = [
  { who: "A", name: "Builder load test A", body: "// The builder's load test A: cooperate until the opponent has defected three times, then defect.\nif defections(theirs) >= 3 {\n\treturn D\n}\nreturn C" },
  { who: "B", name: "Builder load test B", body: "// The builder's load test B: copy the opponent's last move, but cooperate on every tenth move.\nn := len(theirs)\nif n == 0 || n%10 == 9 {\n\treturn C\n}\nreturn theirs[n-1]" },
];
async function req(p, cookie, body) {
  const t = Date.now();
  const r = await fetch(BASE + p, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(TOKEN ? { "x-builder-test": TOKEN } : {}), ...(cookie.v ? { cookie: cookie.v } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get("set-cookie"); if (sc) cookie.v = sc.split(";")[0];
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ms: Date.now() - t, j };
}
let stop = false;
async function home() {
  const c = {};
  while (!stop) {
    const r = await Promise.all(["/", "/api/eco/state", "/api/eco/history?stride=2", "/api/eco/noisy/history?stride=2", "/api/eco/replays", "/api/eco/noisy/state"].map(async (p) => {
      const t = Date.now(); try { const x = await fetch(BASE + p); await x.arrayBuffer(); return [p, x.status, Date.now() - t]; } catch (e) { return [p, "err", Date.now() - t]; } }));
    out({ home: Object.fromEntries(r.map(([p, st, ms]) => [p, st === 200 ? ms : st + "@" + ms])) });
    for (let k = 0; k < 20 && !stop; k++) await new Promise((r) => setTimeout(r, 1000));
  }
}
async function visitor(p) {
  const c = {};
  const ck = await req("/api/eco/check", c, { name: p.name, body: p.body });
  out({ who: p.who, check: { status: ck.status, ms: ck.ms, ok: ck.j.ok, stage: ck.j.stage, cached: ck.j.cached, error: ck.j.error && String(ck.j.error).slice(0, 200), retryS: ck.j.retryS } });
  if (!RELEASE || !ck.j.ok) return;
  const en = await req("/api/eco/enter", c, { name: p.name, body: p.body });
  out({ who: p.who, enter: { status: en.status, ms: en.ms, job: en.j.job, path: en.j.path, error: en.j.error } });
  if (!en.j.job) return;
  let first = null, seen = new Set(), last = null;
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    let j; try { j = (await req("/api/job?id=" + en.j.job, c)).j; } catch { continue; }
    if (!first && j.expect) { first = Object.values(j.expect).reduce((a, x) => a + x, 0); out({ who: p.who, expectTotalS: first, expect: j.expect }); }
    for (const st of j.steps || []) {
      const k = st.key + ":" + st.status;
      if (!seen.has(k) && st.status !== "running") { seen.add(k); out({ who: p.who, step: st.key, status: st.status, s: st.t1 && st.t0 ? Math.round((st.t1 - st.t0) / 1000) : null, label: st.status === "ok" && st.key === "check" ? st.label.slice(0, 90) : undefined, error: st.error && st.error.slice(0, 200) }); }
    }
    if (j.cleanAt && !seen.has("clean")) { seen.add("clean"); out({ who: p.who, cleanResultAfterS: Math.round((j.cleanAt - j.t0) / 1000), share: j.result?.program?.share, extinct: j.result?.program?.extinctGen }); }
    last = j;
    if (j.done) break;
  }
  out({ who: p.who, done: true, totalS: Math.round((Date.now() - T0) / 1000), jobS: last.timing?.seconds, error: last.error, expectedS: first, path: en.j.path });
}
const h = home();
await Promise.all(progs.map(visitor));
stop = true; await h;
out({ end: true });
