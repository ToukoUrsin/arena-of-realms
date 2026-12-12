// approver.mjs: how Onyx's package approver is doing right now, read live from the chain.
// On onyx-1 a new package is parked until the approver enables it (MsgEnablePackage). This reads the last
// enables from the tx indexer, the block times of each enable and of the deploy it enabled (from the RPC), and
// the status page of the approver's checker (gpas), whose banner says "degraded" when its last pass is stale.
const IDX = process.env.GNO_INDEXER || "https://indexer.onyx.testnets.gno.land/graphql/query";
const GPAS = process.env.GNO_GPAS || "https://gpas.onyx.testnets.gno.land/";
const RPCS = [...new Set([process.env.GNO_RPC || "https://rpc.onyx.testnets.gno.land:443", ...(process.env.GNO_RPC_FALLBACK || "").split(",").map((s) => s.trim()).filter(Boolean)])];
const times = new Map(); // height -> block time (ms)
async function rpcJson(p) {
  let last;
  for (const u of [...RPCS.slice(1), RPCS[0]]) {
    try { const r = await fetch(u.replace(/\/?$/, "/") + p, { signal: AbortSignal.timeout(8000) }); if (r.ok) return await r.json(); last = new Error("RPC " + r.status); } catch (e) { last = e; }
  }
  throw last;
}
export async function blockTime(h) {
  if (times.has(h)) return times.get(h);
  const j = await rpcJson("block?height=" + h);
  const t = Date.parse(j.result.block.header.time);
  if (times.size > 500) times.clear();
  times.set(h, t);
  return t;
}
async function gql(query) {
  const r = await fetch(IDX, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(10000) });
  const j = await r.json();
  if (j.errors) throw new Error(j.errors[0].message);
  return j.data;
}
// the checker's own status line: { mode: "ok" | "degraded" | ..., lastPass: ms or null }
async function checker() {
  try {
    const t = await (await fetch(GPAS, { signal: AbortSignal.timeout(8000) })).text();
    const m = /<p class="mode ([a-z]+)"/.exec(t), lp = /Last pass (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)/.exec(t);
    return { mode: m ? m[1] : "ok", lastPass: lp ? Date.parse(lp[1]) : null };
  } catch { return null; }
}
let cache = null, inflight = null;
// { lastEnableAt, lastEnableHeight, recent: [seconds from deploy to enable, newest first], median, checker, slow, at }
export function approverStatus() {
  if (cache && Date.now() - cache.at < 60_000) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = (async () => {
    const st = await rpcJson("status");
    const H = +st.result.sync_info.latest_block_height;
    const [d, ck] = await Promise.all([gql(`{ getTransactions(where:{block_height:{gt:${H - 20000}}, success:{eq:true}, messages:{typeUrl:{eq:"enable_package"}}}, order:{heightAndIndex:DESC}, limit:8){ block_height messages{ value{ ... on MsgEnablePackage{ pkg_path pkg_height } } } } }`), checker()]);
    const xs = (d.getTransactions || []).map((t) => ({ h: t.block_height, ph: +(t.messages[0]?.value?.pkg_height || 0) })).filter((x) => x.h);
    const recent = [];
    for (const x of xs.slice(0, 6)) { if (x.ph > 0) { try { recent.push(Math.round((await blockTime(x.h) - await blockTime(x.ph)) / 1000)); } catch {} } }
    const lastEnableAt = xs.length ? await blockTime(xs[0].h).catch(() => null) : null;
    const srt = [...recent].sort((a, b) => a - b), median = srt.length ? srt[Math.floor((srt.length - 1) / 2)] : null;
    const degraded = !!(ck && ck.mode && ck.mode !== "ok" && ck.mode !== "normal");
    // slower than usual: the checker says its last pass is stale, or nothing was enabled for 10 minutes
    const slow = degraded || (lastEnableAt != null && Date.now() - lastEnableAt > 10 * 60_000);
    cache = { lastEnableAt, lastEnableHeight: xs[0]?.h || null, recent, median, checker: ck, degraded, slow, at: Date.now() };
    return cache;
  })().finally(() => { inflight = null; });
  return inflight;
}
