#!/usr/bin/env node
// numbers.mjs: writes numbers.json, the single source of every number in the
// README, the web page copy and the film. It reads the chain (the arena's
// BoardJSON and the deploy log) and the measurement files in ref/.
//   node tools/numbers.mjs            # writes numbers.json
//   node tools/numbers.mjs --check    # exits 1 if numbers.json is stale
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.GNO_RPC || "https://rpc.onyx.testnets.gno.land:443";
const ARENA = "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena";
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const SECOND = ARENA.replace(/\/arena$/, "/second");
class ChainError extends Error {}
// the Onyx RPC sometimes times out or answers 502 HTML for a while: retry those, not the chain's own errors
// every RPC in turn (GNO_RPCS, comma-separated): a heavy query that one node's query limit or wall clock refuses may pass on another
const RPCS = (process.env.GNO_RPCS || [RPC, "https://gno-onyx-rpc.bonynode.online:443", "https://rpc.apollo-validator.eu/gnoland-onyx/"].join(",")).split(",");
async function qeval(expr, pkg = ARENA) {
  let last;
  for (let i = 1; i <= 2; i++) for (const u of RPCS) {
    try { return await qeval1(expr, pkg, u); } catch (e) { last = e; if (e instanceof ChainError && !/Timeout|OutOfGas|CPUCycles/.test(String(e.message))) throw e; await new Promise((ok) => setTimeout(ok, 1000 * i)); }
  }
  throw last;
}
async function qeval1(expr, pkg, RPC) {
  const r = await fetch(RPC, { method: "POST", signal: AbortSignal.timeout(30_000), headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qeval", data: Buffer.from(pkg + "." + expr).toString("base64") } }) });
  const rb = (await r.json()).result.response.ResponseBase;
  if (rb.Error) throw new ChainError(rb.Log);
  const s = Buffer.from(rb.Data, "base64").toString();
  const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim());
  return JSON.parse(JSON.parse('"' + m[1] + '"'));
}
const log = fs.readFileSync(path.join(ROOT, "gno/deploy-log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const board = await qeval("BoardJSON()");
const round1 = await qeval("RoundJSON(1)", SECOND);
// a test package is a directory under gno/p or gno/tests holding a _test.gno or _filetest.gno file
const testDirs = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? testDirs(path.join(d, e.name)) : /_(file)?test\.gno$/.test(e.name) ? [d] : []);
const repro = read("ref/repro30.json");
const sample = read("ref/sample30.json").stats;
const e2e = fs.existsSync(path.join(ROOT, "ref/e2e.json")) ? read("ref/e2e.json") : null;
const steps = log.filter((l) => /^step:\d+$/.test(l.step) && l.ok);
// Legend realms were deployed in one batch, so their live times count from the batch start;
// only the single deploys (pd, arena, the test entry) measure one package's enable wait.
const lives = log.filter((l) => /^addpkg:(pd|arena|test-alld):live$/.test(l.step));
const r1 = (x) => Math.round(x * 10) / 10;
const byPaper = Object.fromEntries(board.legends.map((l) => [l.paperPlace, l]));
const tft = byPaper[1];
const first = board.legends.find((l) => l.chainPlace === 1);
const n = {
  chain: "onyx-1",
  arena: ARENA,
  legends: board.legends.length,
  legendAddresses: new Set(board.legends.map((l) => l.author)).size,
  classic: { turns: board.turns, reps: board.reps, matches: board.classic.played, startHeight: board.classic.startHeight, doneHeight: board.classic.doneHeight,
    stepTxs: steps.length, stepGasMax: Math.max(...steps.map((s) => s.gasUsed)), stepGasMin: Math.min(...steps.map((s) => s.gasUsed)) },
  txGasCap: 3_000_000_000,
  tftChainPlace: tft.chainPlace, tftChainAvg: r1(tft.avg), tftPaperScore: tft.paperScore,
  chainWinner: first.name, chainWinnerAvg: r1(first.avg), chainWinnerPaperPlace: first.paperPlace,
  sample: { seeds: 30, tf2tMean: r1(sample.tf2tMean), tftMean: r1(sample.tftMean), diff: r1(sample.diff), ci95: sample.ci.map(r1), tf2tFirst: sample.tf2tFirst, tf2tTop2: read("ref/sample30.json").tf2t.filter((r) => r.place <= 2).length, tf2tWorst: sample.tf2tWorst, tftFirst: sample.tftFirst, tftBest: sample.tftBest },
  repro: { seeds: repro.seeds, spearman: repro.spearmanOfMeans, samePlaces: repro.samePlaceCount, meanAbsDiff: repro.meanAbsDiff, maxAbsDiff: Math.abs(repro.maxAbsDiff.diff), axelrodPython: repro.axelrod },
  challengeMatches: 80, challengeMoves: 16000,
  challengeGas: (() => { const g = read("ref/gas.json"); return { onyx: Object.fromEntries(Object.entries(g.onyx).map(([k, v]) => [k, v.gas])), estimate: Object.fromEntries(Object.entries(g.dryrun).map(([k, v]) => [k, v.chainEstimate])) }; })(),
  enableSeconds: { min: Math.min(...lives.map((l) => l.liveAfterSec)), max: Math.max(...lives.map((l) => l.liveAfterSec)), count: lives.length },
  challengers: board.challengers.length,
  sampleOnChain: (() => { const s = board.challengers.filter((c) => /two tats|sample program/i.test(c.name)).sort((a, b) => a.height - b.height)[0];
    return s ? { name: s.name, path: s.path, place: s.place, avg: r1(s.avg), enterHeight: s.height, challengeHeight: s.challengeHeight } : null; })(),
  testPackages: new Set([...testDirs(path.join(ROOT, "gno/p")), ...testDirs(path.join(ROOT, "gno/tests"))]).size,
  openRound: (() => { const o = read("ref/open-round.json"); const f = [...round1.field].sort((a, b) => a.place - b.place); const steps = o.txs.filter((t) => t.func === "Step");
    const sample = f.find((m) => /sample program/i.test(m.name));
    return { realm: SECOND, round: round1.round, programs: f.length, entries: f.filter((m) => m.author).length, matches: round1.total, movesPerSide: round1.total * 200, startHeight: round1.startHeight, doneHeight: round1.doneHeight, seed: round1.seed,
      startGas: o.txs.find((t) => t.func === "Start").gas, stepTxs: steps.length, stepGasTotal: steps.reduce((s, t) => s + t.gas, 0), feeGnot: Math.round(o.txs.reduce((s, t) => s + t.gasWanted, 0) / 1e8) / 10,
      winner: f[0].name, winnerPerMatch: r1(f[0].score / f[0].games), samplePlace: sample ? sample.place : null, everyHours: 12 }; })(),
  futureRound: (() => { const o = read("ref/future-round.json"), rp = read("ref/future-replay.json"); const steps = o.txs.filter((t) => t.func === "Step");
    const f = [...rp.field].sort((a, b) => a.cutPlace - b.cutPlace); const sr = f.find((m) => m.id === "1980/steinrapoport");
    const tf2t = f.filter((m) => /sample program/i.test(m.name));
    return { realm: o.realm, round: rp.round, programs: f.length, entries: f.filter((m) => m.entry).length, matches: rp.matches, minLen: rp.minLen, maxLen: rp.maxLen, meanLen: rp.meanLen,
      startHeight: o.txs[0].height, doneHeight: o.txs[o.txs.length - 1].height, startGas: o.txs.find((t) => t.func === "Start").gas, stepTxs: steps.length, stepGasTotal: steps.reduce((s, t) => s + t.gas, 0),
      feeGnot: Math.round(o.txs.reduce((s, t) => s + t.gasWanted, 0) / 1e8) / 10,
      winner: f[0].name, winnerPer200: f[0].cutPer200, steinRapoport: { cutPlace: sr.cutPlace, fullPlace: sr.fullPlace, cutPer200: sr.cutPer200, fullPer200: sr.fullPer200 },
      sampleBestPlace: Math.min(...tf2t.map((m) => m.cutPlace)), sampleEntries: tf2t.length }; })(),
  league: (() => { const l = read("ref/league.json"), log = fs.readFileSync(path.join(ROOT, "gno/deploy-log.jsonl"), "utf8").trim().split("\n").map((x) => JSON.parse(x));
    const imp = log.find((t) => t.step === "call:openleague.Import" && t.ok), add = log.find((t) => t.step === "addpkg:openleague" && t.ok);
    return { realm: l.realm, addHeight: add.height, importHeight: imp.height, importGas: imp.gasUsed, importedMatches: 325, storageBytes: l.storageBytes, depositGnot: Math.round(l.depositUgnot / 1e4) / 100, readAtHeight: l.readAtHeight, programs: l.programs, matches: l.matches, entries: l.entries, firstJoin: l.joins[0] || null }; })(),
  adena: read("ref/adena.json"),
  e2e,
  cheatOnChain: fs.existsSync(path.join(ROOT, "ref/cheat-onchain.json")) ? read("ref/cheat-onchain.json") : null,
  quote: { text: "The sample program sent to prospective contestants to show them how to make a submission would in fact have won the tournament if anyone had simply clipped it and mailed it in! But no one did.", source: "Robert Axelrod, The Evolution of Cooperation (1984), chapter 2" },
  year: 1980,
  yearsLate: 2026 - 1980,
  field: board.legends.length + 1,
};
async function pkgStatus(p) {
  // the Onyx RPC sometimes answers 502 HTML for a while: try a few times
  for (let i = 1; ; i++) {
    try { return await pkgStatus1(p, RPCS[(i - 1) % RPCS.length]); } catch (e) { if (i >= 4) throw e; await new Promise((ok) => setTimeout(ok, 3000 * i)); }
  }
}
async function pkgStatus1(p, RPC) {
  const r = await fetch(RPC, { method: "POST", signal: AbortSignal.timeout(30_000), headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qpkgmeta_json", data: Buffer.from(p).toString("base64") } }) });
  const rb = (await r.json()).result.response.ResponseBase;
  return rb.Error ? "unknown" : JSON.parse(Buffer.from(rb.Data, "base64").toString()).status;
}
// The ecology (branch ecology): chain state of r/ecology/v1, the parity file, the deploy log's eco steps.
n.ecology = await (async () => {
  const ECO = ARENA.replace(/\/arena$/, "/ecology/v1");
  const par = read("ref/ecology_parity.json");
  const parity = { axelrod: par.axelrod || "4.14.0", gens: par.gens, maxAbsDiff: par.maxAbsDiff, maxAbsDiffUnits: par.maxAbsDiffUnits, unit: "2^-40", input: par.source || null };
  let st;
  try { st = await qeval("StateJSON()", ECO); } catch (e) { return { realm: ECO, deployed: false, parity }; }
  const eco = log.filter((l) => l.ok && /^eco:/.test(l.step));
  const plays = eco.filter((l) => /:ecology:\d+$/.test(l.step));
  const leaguePlays = eco.filter((l) => /:league:\d+$/.test(l.step));
  const adds = eco.filter((l) => /^eco:addpkg:[a-z]+$/.test(l.step));
  const legends = st.programs.filter((p) => p.legend);
  const byShare = [...legends].sort((a, b) => b.share - a.share);
  const found = await qeval("FoundingJSON()", ECO);
  const foundShares = found.ids.map((id, i) => [id, found.shares[i] / found.one]).sort((a, b) => b[1] - a[1]);
  const deadAt = (gens) => legends.filter((p) => p.extinctGen >= 0 && p.extinctGen <= gens).map((p) => ({ id: p.id, extinctGen: p.extinctGen, taker: p.taker })).sort((a, b) => a.extinctGen - b.extinctGen);
  const demos = eco.filter((l) => /^eco:demo:[a-z0-9]+:result$/.test(l.step));
  // the dry run's length for a new program: Forecast caps generations at ForecastBudget / (n+1)^2 (n: programs now)
  const fbudget = +(/const ForecastBudget = (\d+)/.exec(fs.readFileSync(path.join(ROOT, "gno/r/" + ECO.replace(/^gno\.land\/r\//, "") + "/query.gno"), "utf8")) || [])[1] || null;
  const fgens = fbudget ? Math.min(st.runGens, Math.floor(fbudget / ((st.programs.length + 1) ** 2))) : null;
  // entries the builder made through the guest path, as the page labels them (BUILDER_TESTS in app/public/app.js)
  const bt = /const BUILDER_TESTS = new Set\(\[([\s\S]*?)\]\)/.exec(fs.readFileSync(path.join(ROOT, "app/public/app.js"), "utf8"));
  const builderTests = bt ? [...bt[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
  // the newest entry, as the chain has it now
  const last = st.programs.filter((p) => !p.legend).sort((a, b) => b.startGen - a.startGen || b.k - a.k)[0];
  // no-wallet entries per UTC day: ECO_DAILY_ENTRIES in fly.eco.toml, else app/eco.mjs's default
  const dailyEnv = /ECO_DAILY_ENTRIES\s*=\s*"?(\d+)/.exec(fs.readFileSync(path.join(ROOT, "fly.eco.toml"), "utf8"));
  const dailyDef = /ECO_DAILY_ENTRIES \|\| (\d+)/.exec(fs.readFileSync(path.join(ROOT, "app/eco.mjs"), "utf8"));
  const guestEntriesPerDay = +(dailyEnv || dailyDef || [])[1] || null;
  // the population at generation 3,000 from the realm's own history (one record every 10 generations, units of 1/65535),
  // as shares and as 1,000 counters (largest remainder), the film's unit
  // the fewest records that still hold generation 3,000 (public nodes other than Onyx's own refuse large queries)
  let hist = null, row3000 = null;
  for (const s of [100, 50, 25, 20, 10, 5, 4, 2, 1]) {
    const hs = await qeval("HistoryJSON(" + s + ")", ECO).catch(() => null);
    const r = hs && hs.rows.find((x) => x[0] === 3000);
    if (r) { hist = hs; row3000 = r; break; }
  }
  const at3000 = row3000 ? (() => {
    const s = row3000.slice(1).map((v) => v / hist.unit), tot = s.reduce((a, b) => a + b, 0);
    const x = s.map((v) => (v / tot) * 1000), c = x.map(Math.floor);
    let left = 1000 - c.reduce((a, b) => a + b, 0);
    for (const i of x.map((v, i) => [v - c[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i)) { if (left-- <= 0) break; c[i]++; }
    // only the programs that had entered by generation 3,000
    const inAt = (id) => { const p = st.programs.find((q) => q.id === id); return !p || p.legend || p.startGen <= 3000; };
    return { gen: 3000, unit: hist.unit, programs: hist.ids.map((id, i) => ({ id, name: hist.names[i], share: Math.round(s[i] * 1e4) / 1e4, counters: c[i] })).filter((p) => inAt(p.id)) };
  })() : null;
  return {
    realm: ECO, deployed: true, parity,
    year1984: 1984, year1984Source: "Robert Axelrod, The Evolution of Cooperation (1984): the ecological analysis of the tournament",
    at3000,
    // status from vm/qpkgmeta_json: "live", or "inert" while onyx-1's package approver has not enabled it
    packages: Object.fromEntries(await Promise.all(adds.map(async (l) => [l.step.split(":")[2], { addHeight: l.height, status: await pkgStatus(l.args.split(" ")[1]) }]))),
    generations: st.gen, populationSize: st.programs.length, alive: st.programs.filter((p) => p.extinctGen < 0 && p.benchedGen < 0).length,
    every: st.every, entryShare: st.entryShare, extinctBelow: st.extinctBelow, budget: st.budget, maxGensPerPlay: st.maxGensPerPlay,
    founding: { programs: found.ids.length, gens: found.gens, winner: foundShares[0][0], winnerShare: Math.round(foundShares[0][1] * 1e4) / 1e4,
      survivors: foundShares.filter(([, s]) => s * 1e6 >= 1).length, extinct: deadAt(found.gens) },
    nowLeader: byShare[0] ? { id: byShare[0].id, share: Math.round(byShare[0].share * 1e4) / 1e4 } : null,
    ecologyTxs: plays.length, ecologyGasPerTx: plays.length ? { min: Math.min(...plays.map((l) => l.gasUsed)), max: Math.max(...plays.map((l) => l.gasUsed)), mean: Math.round(plays.reduce((s, l) => s + l.gasUsed, 0) / plays.length) } : null,
    leagueTxs: leaguePlays.length, leagueGasMax: leaguePlays.length ? Math.max(...leaguePlays.map((l) => l.gasUsed)) : null,
    forecastBudget: fbudget, forecastGens: fgens, guestEntriesPerDay,
    latestEntry: last ? { id: last.id, name: last.name, author: last.author, enteredGen: last.startGen, enteredHeight: last.enteredHeight,
      entryShare: Math.round(last.startShare * 1e4) / 1e4, shareNow: Math.round(last.share * 1e4) / 1e4, atGen: st.gen,
      extinctGen: last.extinctGen, builderDemo: last.ours || builderTests.includes(last.id) } : null,
    entries: demos.map((l) => ({ id: l.path, ours: true, entryToResultSeconds: l.seconds, share: l.share, extinctGen: l.extinctGen, taker: l.taker || "" })),
    // what the film's in-world screen shows: one live session on the no-wallet front end, captured (not re-read from the chain)
    // what the film's captured live session showed on screen (film v10: one uncut session, plain words -> forecast ->
    // release -> its replay of 1980 on its page; its on-chain result is in replays.leaderboard)
    filmSession: {
      capturedUTC: "2026-12-11 10:22-10:28", source: "https://hk-gnome-tavern-eco.fly.dev/ (film-eco/src/screen/steps-rel3.json, headless Chrome)",
      program: "Forgiving Copycat", id: "gno.land/r/g197l2du9radgv4mu4nv7ta7pxwv49vf3rkx92ze/forgivingcopycat0b3c",
      ideaChars: 105, ideaMaxChars: 500, guestEntriesLeft: 4, guestEntriesPerDay: 4, guestEntriesPerVisitor: 2,
      // the forecast panel (off chain, 8 seeds): its rank and share range, Tit for Tat's, and the median seed's end labels
      forecastSeeds: 8, forecastRank: [1, 6], forecastShare: [0.1047, 0.1362], forecastTftRank: [1, 2], forecastTftShare: [0.1306, 0.1348],
      forecastMedianShare: 0.118, forecastMedianTftShare: 0.133,
      // axis labels of the charts on screen; labels, not claims
      chartTicks: { sharePct: [0, 5, 10, 15], gens: [0, 10, 100, 1000] },
      // the same entry's page, captured for film v12: its noisy re-entry headline (peak and Tit for Tat's rank) and chart ticks
      noisyPage: {
        capturedUTC: "2026-12-11 13:56", source: "https://hk-gnome-tavern-eco.fly.dev/?p=<Forgiving Copycat> (film-eco/src/screen/steps-pg12.json, headless Chrome)",
        noisyShare: 0.7321, noisyPeakShare: 0.7412, noisyPeakGen: 217, noisyTftRank: 3, noisyTftShare: 0.0853, noiseShownPct: 1,
        chartTicks: { sharePct: [0, 20, 40, 60, 80, 100] },
      },
      // film v13: gnoscan's page of that release's deploy transaction (the first of its on-chain steps), captured
      releaseTx: {capturedUTC: "2026-12-11 18:43", source: "https://gnoscan.io/transactions/details?txhash=Lw9hPU%2FSmTqCcx%2BtCzKuxZ28hcXxyZsOf5tDjX8evOI%3D&chainId=onyx-1 (film-eco/src/screen/steps-gs13b.json, headless Chrome)", what: "the release's first on-chain step: the deploy (AddPackage) of the entry's realm", chainId: "onyx-1", status: "Success", deployHeight: 1779869, blockTimeUTC: "2026-12-11T10:24:16Z", hash: "2f0f613d4fd2993a82731fad0b32aec59dbc85c5f1c99b0e7f9b438d7f1ebce2", hashB64: "Lw9hPU/SmTqCcx+tCzKuxZ28hcXxyZsOf5tDjX8evOI=", msgType: "/vm.m_addpkg", files: ["forgivingcopycat0b3c.gno","gnomod.toml"]},
      // film v14: the rooms page of the builder's demo room (its entries ranked by their replays on chain); the gnoscan page above was recaptured at a higher device scale (steps-gs14.json)
      roomPage: {"capturedUTC":"2026-12-11 19:13","source":"https://hk-gnome-tavern-eco.fly.dev/?room=builder-tests-demo-room-1#rooms (film-eco/src/screen/steps-rm14.json, headless Chrome); data /api/eco/room?id=builder-tests-demo-room-1","realm":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms","id":"builder-tests-demo-room-1","name":"Builder tests (demo room)","height":1788246,"rowsShown":7,"rows":[{"place":1,"name":"Generous Tit for Tat","clean":{"rank":1,"of":16,"share":0.141877518,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.999982343,"extinctGen":-1},"noisyReentry":true,"mean":0.5709299305},{"place":2,"name":"Three-Strike Copy","clean":{"rank":1,"of":16,"share":0.156391737,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.968185876,"extinctGen":-1},"noisyReentry":true,"mean":0.5622888065},{"place":3,"name":"Patient Echo","clean":{"rank":2,"of":16,"share":0.12698509,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.742216221,"extinctGen":-1},"noisyReentry":true,"mean":0.4346006555},{"place":4,"name":"Forgiving Copycat","clean":{"rank":1,"of":16,"share":0.134913755,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.732066514,"extinctGen":-1},"noisyReentry":true,"mean":0.4334901345},{"place":5,"name":"Quarter Test","clean":{"rank":9,"of":16,"share":0,"extinctGen":127},"noisy":{"rank":1,"of":16,"share":0.838643707,"extinctGen":-1},"noisyReentry":true,"mean":0.4193218535},{"place":6,"name":"Grudge Score","clean":{"rank":1,"of":16,"share":0.136784805,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.629300486,"extinctGen":-1},"noisyReentry":true,"mean":0.3830426455},{"place":7,"name":"Tit for Two Tats","clean":{"rank":1,"of":16,"share":0.134034102,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.57741899,"extinctGen":-1},"noisyReentry":true,"mean":0.355726546},{"place":8,"name":"Two-Betrayal Strike","clean":{"rank":2,"of":16,"share":0.126128871,"extinctGen":-1},"noisy":{"rank":1,"of":16,"share":0.562106501,"extinctGen":-1},"noisyReentry":true,"mean":0.34411768600000003},{"place":9,"name":"Odd Grudge","clean":{"rank":1,"of":16,"share":0.135984627,"extinctGen":-1},"noisy":{"rank":4,"of":16,"share":0.019888087,"extinctGen":-1},"noisyReentry":false,"mean":0.077936357},{"place":10,"name":"Two-Betrayal Forgiver","clean":{"rank":5,"of":16,"share":0.115959204,"extinctGen":-1},"noisy":{"rank":4,"of":16,"share":0,"extinctGen":532},"noisyReentry":true,"mean":0.057979602},{"place":11,"name":"Always Defect","clean":{"rank":12,"of":16,"share":0,"extinctGen":27},"noisy":{"rank":13,"of":16,"share":0,"extinctGen":54},"noisyReentry":true,"mean":0},{"place":12,"name":"Probe Apology Cycle","clean":{"rank":10,"of":16,"share":0,"extinctGen":59},"noisy":{"rank":7,"of":16,"share":0,"extinctGen":132},"noisyReentry":true,"mean":0}]},
      // film v15: the home page's charts (founding population, shared noisy population) and the release page's Gno help line, as shown on the in-world monitor
      homePage: {"capturedUTC":"2026-12-11 20:52","source":"https://hk-gnome-tavern-eco.fly.dev/ home page (film-eco/src/screen/steps-hm15.json and steps-hn15.json, headless Chrome); data /api/eco/state","foundingGen":17512,"foundingSharesShown":{"Tit For Tat":0.132756415,"Tideman and Chieruzzi":0.104862524,"Nydegger":0.103156394,"Grofman":0.11489743,"Shubik":0.118816653,"Stein and Rapoport":0.125193476,"Grudger (Friedman)":0.085462424,"Davis":0.083859432,"Third Strike Forgiver":0.01},"chartTicksPct":[0,25,50,75,100],"noisyChart":"the shared noisy population chart, widened so its first generations fill the view (to about generation 4,000)","codeHelp":{"text":"pd.Choose(r, 0.9) cooperates with probability 0.9","chooseProb":0.9}},
      // film v16: the Claims section (checked/ecology): claim 0, the builder's deliberately wrong test claim, struck; claim 1 void
      claimsPage: {"capturedUTC":"2026-12-11 22:28","source":"https://hk-gnome-tavern-eco.fly.dev/ #claims (film-eco/src/screen/steps-cl16b.json, headless Chrome); data /api/eco/claims (film-eco/src/screen/claims-api-16b.json, fetched 22:28:01 UTC at block 1791987)","realm":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology","shownHeight":1791994,"claims":80,"open":0,"final":78,"struck":1,"void":1,"checksLeftToday":40,"windowBlocks":300,"rowsShown":[{"id":1,"kind":"population","world":"clean","seq":1,"name":"Tit for Two Tats","status":"void","note":"TEST: built on the deliberately wrong test claim; its own arithmetic is right","posted":1790790,"until":1791090,"generations":[1000,2000],"steps":1000,"every":25,"intervals":40,"bondGNOT":2,"voidBy":0,"released":1791093},{"id":0,"kind":"population","world":"clean","seq":0,"name":"","status":"struck","note":"TEST: deliberately wrong claim by the builder (checkpoint 20 on is wrong)","posted":1790789,"until":1791089,"struckAt":1790808,"interval":19,"generations":[0,1000],"steps":1000,"every":25,"intervals":40,"bondGNOT":2,"intervalGenerations":[475,500],"blocksAfterPosted":19}],"sectionText":{"windowBlocks":300,"windowMinutesAbout":18,"checkpointEvery":{"replays":50,"population":25},"bondGNOT":1},"checkForm":{"claimDefault":79,"intervals":[0,39]},"claimcheckLive":{"what":"the builder's deliberately wrong test claim (claim 0) struck by the watcher's challenge of one interval; claim 1, built on it, void in the same transaction","strikeTxs":1}},
      // film v17: the coin stacks of the noisy world, read back from the chain
      coinsRead: {"capturedUTC":"2026-12-11 23:12","source":"Onyx RPC abci_query vm/qeval gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/ecology.HistoryJSON(10) (film-eco/src/eco/noisy_history_read17.json); latest block 1792733 by /status just before and just after the query","what":"the film's coin stacks for the noisy world (film-eco/src/eco/noisy_history_s2.json): each stack is one program's share from the realm's own history; every record read here for generations 0 to 4,000 equals the film's","realm":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/ecology","height":1792733,"generations":[0,4000],"recordsChecked":41,"recordsEqual":41,"unit":65535},
      // film v19: the real app full-screen: one game against the noisy world's leader, its "played most like", the rule and its free forecast (no release)
      gameV19: {"capturedUTC":"2026-12-12 02:05","source":"https://hk-gnome-tavern-eco.fly.dev/ (static v=73; film-eco cap19/steps-g19f.json, headless Chrome, 640x360 CSS at 3x); opponents from /api/eco/game/opponents read at the same time (cap19/f/opponents-at-capture.json)","latestBlockAtCapture":1795616,"what":"Play it yourself against the default opponent, then Make this my program and its free forecast (no release)","pageText":{"payoffs":{"bothCooperate":3,"bothDefect":1,"defector":5,"other":0},"roundsBetween":[12,20],"parityChecks":[168,168],"toldMoves":200,"noisyMisreadPer":100},"opponent":{"name":"Nice Tester","id":"gno.land/r/g1lg0wqt27v8vf9c87kjhz3ttuufd7vk2vhhtq4k/nicetester914b","note":"leads the noisy world with 72.2%","share":0.721941429},"rounds":16,"mine":"CCDCCCCCCCCCDCCC","theirs":"CCCCCCCCCCCCCCCC","scoreYou":52,"scoreThem":42,"bothCooperateEach":48,"playedMostLike":{"names":["Tit for Tat","Tideman and Chieruzzi","Shubik"],"more":8,"same":14,"of":16,"next":{"name":"Nydegger","same":12,"of":16}},"rule":"Cooperate on the first move, then copy the opponent's last move (Tit for Tat).","forecast":{"seeds":8,"rank":[1,3],"of":16,"share":[0.1205,0.1359],"tft1980Rank":[1,2],"tft1980Share":[0.1302,0.1321],"medianLabels":{"yours":0.124,"tft1980":0.132},"chartTicks":{"sharePct":[0,5,10,15],"gens":[0,10,100,1000]}}},
      // film v19: Forgiving Copycat's page (its replays of 1980, clean and noisy) and its share card
      progPageV19: {"capturedUTC":"2026-12-12 01:55","source":"https://hk-gnome-tavern-eco.fly.dev/?p=<Forgiving Copycat> and /og.png?p=<Forgiving Copycat> (film-eco cap19/steps-p19.json, headless Chrome, 640x360 CSS at 3x)","program":"Forgiving Copycat","clean":{"rank":1,"of":16,"share":0.1349,"tftRank":2,"tftShare":0.1307,"chartLabels":{"fc":0.135,"tft":0.131},"chartTicksPct":[10,15]},"noisy":{"rank":1,"of":16,"share":0.7321,"peak":0.7412,"peakGen":217,"tftRank":3,"tftShare":0.0853,"chartTicksPct":[40,60,80,100]},"shareCard":{"cleanShare":0.0081,"cleanGen":31000,"cleanPeak":0.01,"noisy":"not yet (its claim is not posted yet)","enteredHeight":1779895,"noiseShownPct":1}},
      // film v19b: the claim 0 row in the app, its strike transaction on gnoscan, and the 14-line addclaimcheck realm on gnoweb
      claimRowV19: {"capturedUTC":"2026-12-12 02:49","source":"https://hk-gnome-tavern-eco.fly.dev/#claim-0 (film-eco cap19/steps-cr21.json, headless Chrome, 640x360 CSS at 3x)","realm":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology","row":{"id":0,"run":0,"world":"clean","generations":[0,1000],"note":"TEST: deliberately wrong claim by the builder (checkpoint 20 on is wrong)","wrongFromCheckpoint":20,"steps":1000,"intervals":40,"every":25,"bondGNOT":2,"status":"struck","struckAt":1790808,"interval":19,"intervalGenerations":[475,500],"blocksAfterPosted":19},"showAllClaims":144,"shownHeight":1796344,"gasPerTx":{"bondReturns":"7.1M","count":1},"checksLeftToday":40},
      strikeTxV19: {"capturedUTC":"2026-12-12 02:47","source":"https://gnoscan.io/transactions/details?txhash=Eli6laPiVlMKQYLlfLVT7OD%2FkX8Zu0Yi9BWcJ9TDeiw%3D&chainId=onyx-1 (film-eco cap19/steps-b20.json, headless Chrome, 480x270 CSS at 4x)","txhash":"Eli6laPiVlMKQYLlfLVT7OD/kX8Zu0Yi9BWcJ9TDeiw=","what":"the transaction that struck claim 0 (a Check of one interval) and voided claim 1","status":"Success","timestampUTC":"2026-12-11 21:16:45","shownAgo":"5 hours ago","network":"onyx-1","block":1790808,"feeGNOT":0.080443,"feeUSD":0.003,"function":"Check","pkgName":"ecology","pkgPath":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology","gasUsed":69950004},
      gnowebV19: {"capturedUTC":"2026-12-12 02:49","source":"https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck and its $source&file=addclaimcheck.gno (film-eco cap19/steps-cw21.json, headless Chrome, 480x270 CSS at 4x)","realm":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck","renderText":{"heading":"Use p/claimcheck in your realm","machine":"Step(i int, state []byte) []byte","linesOfCode":14,"wrongAtStep":42,"struckAtInterval":4},"sourceShown":{"lines":[22,43],"stepAdds":"i+1","sumOfNSteps":"n(n+1)/2","newBook":[0,100,100,101],"windowBlocks":100,"maxStepsPerCheck":100,"checkpoints":101,"start":"0"}},
      // film v19e: the play loop and the program page re-captured at app v=78
      gameV19e: {"capturedUTC":"2026-12-12 03:41","source":"https://hk-gnome-tavern-eco.fly.dev/ (static v=78; film-eco cap19/steps-g78.json, headless Chrome, 640x360 CSS at 3x)","what":"Play it yourself against the default opponent, then Make this my program, the writer and its free forecast (no release)","pageText":{"payoffs":{"bothCooperate":3,"bothDefect":1,"defector":5,"other":0},"roundsBetween":[12,20],"parityChecks":[168,168],"leagueMatchEndBetween":[100,199],"noisyMisreadPer":100,"ideaChars":[78,1000]},"opponent":{"name":"Builder test: Nice Tester","id":"gno.land/r/g1lg0wqt27v8vf9c87kjhz3ttuufd7vk2vhhtq4k/nicetester914b","selector":"leads, 73.2%","noisyShare":0.732,"noisyGen":36000,"cleanDiedOutGen":13055},"rounds":13,"mine":"CCDCCCCCCCCCD","theirs":"CCCCCCCCCCCCC","scoreYou":43,"scoreThem":33,"scoresShownByRound":{"you":[3,6,11,14,17,20,23,26,29,32,35,38,43],"them":[3,6,6,9,12,15,18,21,24,27,30,33,33]},"playedMostLike":{"names":["Tit for Tat","Tideman and Chieruzzi","Shubik"],"more":8,"same":11,"of":13,"next":{"name":"Nydegger","same":10,"of":13}},"rule":"Cooperate on the first move, then copy the opponent's last move (Tit for Tat).","forecast":{"seeds":8,"rank":[1,3],"of":16,"share":[0.1219,0.1373],"tft1980Rank":[1,2],"tft1980Share":[0.1298,0.1318],"programsOf1980":15,"medianLabels":{"tftA":0.131,"tftB":0.128},"chartTicks":{"sharePct":[5,10,15]}}},
      progPageV19e: {"capturedUTC":"2026-12-12 03:41 (page) and 03:46 (noisy chart, 800x450 CSS at 2.4x)","source":"https://hk-gnome-tavern-eco.fly.dev/?p=<Forgiving Copycat> (static v=78; film-eco cap19/steps-p78.json and steps-p78b.json, headless Chrome)","program":"Builder test: Forgiving Copycat","noisy":{"rank":1,"of":16,"share":0.7321,"peak":0.7412,"peakGen":217,"tftRank":3,"tftShare":0.0853,"chartLabels":{"fc":0.732,"peak":0.741,"peakGen":217,"tft":0.0853},"chartTicksPct":[0,20,40,60,80,100],"chartGens":[0,10,100,1000]},"league":{"rank":28,"of":50,"pointsPerMove":2.805,"points":21492,"moves":7663,"matches":50},"shareCard":{"cleanShare":0.0077,"cleanGen":36000,"cleanPeak":0.01,"noisy":"not yet (its claim is not posted yet)","enteredHeight":1779895,"noiseShownPct":1}},
      // film v21: real product use, cut flat and large from the captures: a program page's Check it yourself (a live check of claim 79, interval 22, it holds), that check on gnoscan, and today's challenge played; the voice says the gas cap in words
      filmV21: {"capturedUTC":"2026-12-12 10:20-10:26","source":"film-eco cap21/steps-c21.json (d21), steps-ck21.json (ck21), steps-tx21.json (tx21): headless Chrome on https://hk-gnome-tavern-eco.fly.dev/ (app.js v=85), 640x360 CSS at 4.5x; gnoscan 480x270 CSS at 6x","spokenGasCap":{"three":3,"billion":1000000000,"note":"the voice says txGasCap as 'three billion gas'"},"programPage":{"program":"Builder claims test Pavlov","replayClaim":76,"replayClaimFinal":1791817,"replayClaimPosted":1791517,"replayRank":5,"replayOf":16,"replayShare":0.1118,"tftRank":1,"tftShare":0.1341,"gasLineShown":{"height":1803992,"from":1790789,"to":1797263,"postingClaimsM":[40,270],"postingTxs":112,"claimsPerTx":[1,4],"replayClaimM":[40,67],"replayTxs":40,"populationClaimM":[61,111],"populationTxs":44,"challengesM":[70,271],"challengeTxs":8,"bondReturnsM":[5.5,8.9],"bondReturnTxs":39},"checksLeftToday":40},"checkV21":{"claim":79,"interval":22,"generations":[19550,19575],"result":"agreed (It holds.)","height":1804004,"gasUsed":160730416,"txhash":"+pMgAGwlYDYkvLNS4yfLWbl53LMBIrdod6/4cj49K0w=","timeUTC":"2026-12-12 10:24:24","timeShown":[2026,12,12,10,24,24],"feeGNOT":0.18484,"feeUSDShown":0.007,"claimChecksAfter":2},"dailyV21":{"date":"2026-12-12","opponent":"Tit for Tat","shown":{"cleanShare":0.112,"cleanGen":36000,"noisyExtinctGen":3979,"ofPrograms1980":15,"roundsBetween":[12,20]},"played":{"rounds":20,"you":58,"them":58,"allCooperate":60,"firstRoundsShown":[1,2,3,4,5,6,7,8,9],"scoresShown":[3,6,11,14,17,20,23,26,29]}}},
    },
  };
})();
// Every entry's replay of 1980 (ecology/v2): its board from the chain, the deploy log's Play
// transactions, the gas filetests, and the off-chain forecast's seeds (tools/ecodry).
n.replays = await (async () => {
  const ECO2 = ARENA.replace(/\/arena$/, "/ecology/v2");
  const golden = (t) => +(/\/\/ Gas:\n\/\/ (\d+)/.exec(fs.readFileSync(path.join(ROOT, "gno/tests", t, "filetests", t + "_filetest.gno"), "utf8")) || [])[1] || null;
  const filetestGas = { setupAndPlay1: golden("eco10_replaygas1"), setupAndPlay1000: golden("eco11_replaygas1000") };
  filetestGas.gens999 = filetestGas.setupAndPlay1000 - filetestGas.setupAndPlay1;
  const seeds = +(/ECODRY_SEEDS \|\| (\d+)/.exec(fs.readFileSync(path.join(ROOT, "tools/ecodry"), "utf8")) || [])[1] || null;
  let st, b;
  try { st = await qeval("StateJSON()", ECO2); b = await qeval("BoardJSON()", ECO2); } catch { return { realm: ECO2, deployed: false, filetestGas, forecastSeeds: seeds }; }
  const plays = log.filter((l) => l.ok && /^eco:replay:play:\d+$/.test(l.step));
  const bt = /const BUILDER_TESTS = new Set\(\[([\s\S]*?)\]\)/.exec(fs.readFileSync(path.join(ROOT, "app/public/app.js"), "utf8"));
  const builderTests = bt ? [...bt[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
  const r4 = (x) => Math.round(Number(x) * 1e4) / 1e4;
  return {
    realm: ECO2, deployed: true, status: await pkgStatus(ECO2),
    size: st.size, gens: st.gens, every: st.every, gensPerPlay: st.gensPerPlay, budget: st.budget, extinctBelow: st.extinctBelow,
    runs: st.runs, finished: st.finished, playTxs: st.plays, left: st.left,
    deployLogPlays: plays.length ? { txs: plays.length, gasMin: Math.min(...plays.map((l) => l.gasUsed)), gasMax: Math.max(...plays.map((l) => l.gasUsed)),
      storageMax: Math.max(...plays.map((l) => l.storageDelta || 0)) } : null,
    filetestGas, forecastSeeds: seeds,
    // entries made through the guest path by the builder or the builder's test agents (BUILDER_TESTS in app/public/app.js)
    builderTests,
    leaderboard: b.entries.map((e) => ({ place: e.place, id: e.id, name: e.name, builderDemo: e.ours || builderTests.includes(e.id), rank: e.rank, of: e.of,
      share: r4(e.share), peak: r4(e.peak), peakGen: e.peakGen, extinctGen: e.extinctGen, tft: { rank: e.tft.rank, share: r4(e.tft.share) }, playTxs: e.plays })),
  };
})();
// The noisy world (r/noisy/*): Axelrod's 1% misperception (1984, pp. 182-183), five games per pair.
// The league and the shared population from the chain, the deploy log's transactions, the two parity files,
// how each entry moved the shared population (its history at the entry's generation and 1,000 later),
// and each entry's noisy replay of 1980 next to its clean one (ecology/v2).
n.noisy = await (async () => {
  const P = (s) => ARENA.replace(/\/arena$/, "/noisy/" + s), NL = P("league"), NE = P("ecology"), NR = P("replay");
  const lsrc = fs.readFileSync(path.join(ROOT, "gno/r", NL.replace(/^gno\.land\/r\//, ""), "league.gno"), "utf8");
  const cst = (k) => +(new RegExp("\\b" + k + "\\s*=\\s*(\\d+)").exec(lsrc) || [])[1] || null;
  const parity = { cells: fs.existsSync(path.join(ROOT, "ref/noisy_parity.json")) ? (({ differing, ported, ...c }) => ({ ...c, ported: ported.length }))(read("ref/noisy_parity.json")) : null,
    founding: fs.existsSync(path.join(ROOT, "ref/noisy_eco_parity.json")) ? (({ perProgram, dead, survivors, ...f }) => ({ ...f, dead: dead.length, survivors }))(read("ref/noisy_eco_parity.json")) : null };
  let st, b, b2;
  try { st = await qeval("StateJSON()", NE); b = await qeval("BoardJSON()", NR); b2 = await qeval("BoardJSON()", ARENA.replace(/\/arena$/, "/ecology/v2")); } catch { return { deployed: false, parity }; }
  const L = log.filter((l) => l.ok && /^noisy:/.test(l.step));
  const gas = (re) => { const x = L.filter((l) => re.test(l.step) && l.gasUsed); return x.length ? { txs: x.length, min: Math.min(...x.map((l) => l.gasUsed)), max: Math.max(...x.map((l) => l.gasUsed)) } : null; };
  const r4 = (x) => Math.round(Number(x) * 1e4) / 1e4;
  // the history (one record every 10 generations; an entry adds a record at its generation)
  // noisy/ecology stopped at generation 18,000 on 11 December 2026 and never changes; when no node will answer the heavy
  // history query (Onyx's main RPC answered 502 on 12 December), the last numbers.json computed from it is still exact
  const h = await qeval("HistoryJSON(1)", NE).catch(() => qeval("HistoryJSON(2)", NE)).catch(() => null);
  if (!h) { const prev = JSON.parse(fs.readFileSync(path.join(ROOT, "numbers.json"), "utf8")).noisy; if (prev && prev.deployed) return prev; throw new Error("noisy/ecology HistoryJSON: no node answered"); }
  // the record at generation g already holds a program entering at g (at its entry share, the others scaled down to make room):
  // the population just before that entry is the record without it, rescaled
  const rowAt = (g) => {
    const r = h.rows.find((x) => x[0] >= g);
    if (!r || r[0] !== g) return r;
    const joins = h.ids.map((id, i) => (st.programs.find((p) => p.id === id && !p.legend && p.startGen === g) ? i : -1)).filter((i) => i >= 0);
    const gone = joins.reduce((s, i) => s + r[1 + i], 0);
    return gone ? r.map((v, k) => (k === 0 ? v : joins.includes(k - 1) ? 0 : (v * h.unit) / (h.unit - gone))) : r;
  };
  const top = (r, k = 4) => r ? h.ids.map((id, i) => ({ id, name: h.names[i], share: r4(r[1 + i] / h.unit) })).filter((x) => x.share > 0).sort((a, c) => c.share - a.share).slice(0, k) : null;
  const ents = st.programs.filter((p) => !p.legend).sort((a, c) => a.startGen - c.startGen);
  const re = new Map((read("ref/noisy/v1-entries.json").order || []).map((p) => [P("e/" + p.split("/").pop()), p]));
  const clean = new Map(b2.entries.map((e) => [e.id, e]));
  return {
    deployed: true, league: NL, ecology: NE, replay: NR,
    noisePer10000: cst("Noise"), gamesPerPair: cst("Games"), source: "Axelrod 1984, The Evolution of Cooperation, pp. 182-183 (his first round rerun with 1% misperception)",
    generations: st.gen, programs: st.programs.length, entryShare: st.entryShare, runGens: st.runGens,
    tft: (({ share, peak, extinctGen }) => ({ share: r4(share), peak: r4(peak), extinctGen }))(st.programs.find((p) => p.id === "1980/tft")),
    founding: { gens: st.foundingGens, after: top(rowAt(st.foundingGens), 3) },
    entries: ents.map((p) => ({ id: p.id, name: p.name, cleanId: re.get(p.id) || null, builder: p.ours || re.has(p.id), enteredGen: p.startGen,
      peak: r4(p.peak), peakGen: p.peakGen, shareNow: r4(p.share), extinctGen: p.extinctGen,
      populationBefore: top(rowAt(p.startGen)), populationAfter1000: top(rowAt(p.startGen + 1000)),
      shareAfter1000: rowAt(p.startGen + 1000) ? r4(rowAt(p.startGen + 1000)[1 + h.ids.indexOf(p.id)] / h.unit) : null })),
    now: top(h.rows.at(-1), 6),
    gas: { addpkg: Object.fromEntries(L.filter((l) => /^noisy:addpkg:[a-z]+$/.test(l.step)).map((l) => [l.step.split(":")[2], l.gasUsed])),
      leaguePlay: gas(/:league:\d+$/), ecologyPlay: gas(/:ecology:\d+$/), replayPlay: gas(/^noisy:replay:play:\d+$/), enter: gas(/:enter$/), txCap: 3e9 },
    deployGnot: Math.round(L.reduce((s, l) => s + (l.fee || 0) + (l.storageFee || 0), 0) / 1e4) / 100,
    parity,
    // each entry's replay of 1980, clean (ecology/v2) and noisy (noisy/replay); a v1 entry's noisy run is the builder's re-entry of its code
    replays: b.entries.map((e) => { const cid = re.get(e.id) || e.id, c = clean.get(cid);
      return { name: e.name, noisyId: e.id, cleanId: c ? cid : null, clean: c ? { rank: c.rank, share: r4(c.share), extinctGen: c.extinctGen, tftShare: r4(c.tft.share) } : null,
        noisy: { rank: e.rank, share: r4(e.share), extinctGen: e.extinctGen, tftShare: r4(e.tft.share), tftExtinctGen: e.tft.extinctGen } }; }),
    // the population at generation 16,000, Nice Tester's entry and the Play txs of the runs 13,000 to 16,000 (written by hand from the chain and its tx indexer)
    gen16000: fs.existsSync(path.join(ROOT, "ref/noisy/gen16000.json")) ? read("ref/noisy/gen16000.json") : null,
  };
})();
// for the submission text (2026-12-11): the Pavlov release's block times, every entry's replays (boards and checked claims),
// the shared noisy population now and the checked chain against noisy/ecology and ecology/v1 (written by hand from the chain)
n.claims = fs.existsSync(path.join(ROOT, "ref/claims/submission.json")) ? read("ref/claims/submission.json") : null;
// "Strike a lie" (app/strike.mjs): measured gas of single-interval re-runs and the tally of checked/hashchain (tools/strike-numbers.mjs)
n.strike = await (await import("./strike-numbers.mjs")).strikeNumbers(ROOT);
// Gno.land mainnet: our transactions there and the packages' live state (tools/mainnet-numbers.mjs)
n.mainnet = await (await import("./mainnet-numbers.mjs")).mainnetNumbers(ROOT);
const out = JSON.stringify(n, null, 1) + "\n";
const file = path.join(ROOT, "numbers.json");
if (process.argv.includes("--check")) {
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const strip = (s) => s.replace(/"challengers": \d+,/, "");
  if (strip(old) !== strip(out)) { console.error("numbers.json is stale; run node tools/numbers.mjs"); process.exit(1); }
  console.log("numbers.json is current");
} else { fs.writeFileSync(file, out); console.log(out); }
