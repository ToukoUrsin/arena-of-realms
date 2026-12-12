// replay.mjs: the replay of ecology/v2 (one entry and the 15 programs of 1980, equal
// shares, 1,000 generations) in JavaScript, for the off-chain forecast over several
// seeds. It is a port of the realm's arithmetic: replicator.Step, PerMove, Fixed and
// q16 in exact integers (BigInt), and the realm's run, order and JSON. trialJSON returns
// the same string as the realm's TrialJSON for the same matches; tools/ecodry checks
// that on every run with ECODRY_VMCHECK=1 (tools/ecodry-check.mjs sets it).
import * as C2 from "./claims.mjs";

const ONE = 1n << 40n, PAY_ONE = 1n << 20n, M64 = (1n << 64n) - 1n;
export const LEGENDS = 15, SIZE = 16, GENS = 1000, EVERY = 10, TFT = 0;
const EXTINCT_BELOW = ONE / 1000000n;

export function perMove(points, moves) {
  return (BigInt(points) * PAY_ONE) / BigInt(moves);
}

function step(s, pay) {
  const n = s.length;
  const f = new Array(n);
  for (let i = 0; i < n; i++) {
    let x = 0n;
    const row = pay[i];
    for (let j = 0; j < n; j++) if (s[j] !== 0n) x += s[j] * row[j];
    f[i] = x & M64;
  }
  let w = 0n;
  for (let i = 0; i < n; i++) w += s[i] * f[i];
  const mean = (w >> 40n) & M64;
  if (mean === 0n) return;
  for (let i = 0; i < n; i++) s[i] = (s[i] * f[i]) / mean;
  settle(s);
}

function settle(s) {
  let t = 0n;
  for (const x of s) t += x;
  if (t === ONE) return;
  let k = 0;
  for (let i = 0; i < s.length; i++) if (s[i] > s[k]) k = i;
  if (t < ONE) s[k] += ONE - t;
  else s[k] -= t - ONE;
}

const q16 = (x) => (x * 65535n + ONE / 2n) >> 40n;

function fixed(share, digits) {
  const scale = 10n ** BigInt(digits);
  const x = (share * scale + ONE / 2n) >> 40n;
  return (x / scale).toString() + "." + (x % scale).toString().padStart(digits, "0");
}

function q(s) {
  let o = '"';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (ch === '"' || ch === "\\") o += "\\" + ch;
    else if (c < 0x20) o += "\\u00" + "0123456789abcdef"[c >> 4] + "0123456789abcdef"[c & 15];
    else o += ch;
  }
  return o + '"';
}

// run: the realm's run, from generation 0 to GENS
export function runPay(pay) {
  const s = new Array(SIZE).fill(ONE / BigInt(SIZE));
  const peak = s.slice(), peakGen = new Array(SIZE).fill(0), below = new Array(SIZE).fill(-1);
  const hist = [s.map(q16)];
  for (let g = 1; g <= GENS; g++) {
    step(s, pay);
    for (let k = 0; k < SIZE; k++) {
      if (s[k] > peak[k]) { peak[k] = s[k]; peakGen[k] = g; }
      if (s[k] < EXTINCT_BELOW) { if (below[k] < 0) below[k] = g; } else below[k] = -1;
    }
    if (g % EVERY === 0) hist.push(s.map(q16));
  }
  return { s, peak, peakGen, below, hist, gen: GENS };
}

function order(r) {
  const o = [...Array(SIZE).keys()];
  const better = (a, b) => {
    if (r.s[a] !== r.s[b]) return r.s[a] > r.s[b];
    const ea = r.below[a], eb = r.below[b];
    if (ea !== eb) return ea < 0 || (eb >= 0 && ea > eb);
    return a < b;
  };
  for (let i = 1; i < o.length; i++) for (let j = i; j > 0 && better(o[j], o[j - 1]); j--) [o[j], o[j - 1]] = [o[j - 1], o[j]];
  return o;
}

// legendPay: 15 x 15 payoffs (BigInt) of the legends' stored league results;
// legends: [{id, name}] in league order; t: the trial's fields.
export function trialPay(t, legendPay) {
  const pay = [...Array(SIZE)].map((_, a) => [...Array(SIZE)].map((_, b) => (a < LEGENDS && b < LEGENDS ? legendPay[a][b] : 0n)));
  t.opp.forEach((j, x) => {
    if (j < LEGENDS) { pay[LEGENDS][j] = perMove(t.mine[x], t.moves[x]); pay[j][LEGENDS] = perMove(t.theirs[x], t.moves[x]); }
  });
  pay[LEGENDS][LEGENDS] = perMove(t.self, t.selfMoves);
  return pay;
}

// the payoffs of legend a against legend b, from the league's CellsJSON
// cellAt reads league cell j of row c: points (2 bytes) and moves, 1 byte in the clean league
// (ecoleague/v1, 3-byte cells) or 2 bytes in the noisy league (cellBytes 4: five games summed).
export function cellAt(c, j, cellBytes = 3) {
  const b = cellBytes || 3;
  if (!c || b * (j + 1) > c.length) return [0, 0];
  const p = (c[b * j] << 8) | c[b * j + 1];
  return [p, b === 4 ? (c[b * j + 2] << 8) | c[b * j + 3] : c[b * j + 2]];
}
// cellReader: cell(i, j) of either season's CellsJSON (season 2's sparse rows: tools/claims.mjs league)
function cellReader(cellsJSON) {
  if (cellsJSON.sparse) return C2.league(cellsJSON, cellsJSON.extraRows).cell;
  const cells = cellsJSON.cells.map((h) => Buffer.from(h, "hex"));
  return (i, j) => cellAt(cells[i], j, cellsJSON.cellBytes);
}
export function legendPayFromCells(cellsJSON) {
  const cell = cellReader(cellsJSON);
  return [...Array(LEGENDS)].map((_, a) => [...Array(LEGENDS)].map((_, b) => { const [p, m] = cell(a, b); return m > 0 ? perMove(p, m) : 0n; }));
}

// trialJSON: the realm's TrialJSON for the same matches, byte for byte
export function trialJSON(t, legendPay, legends) {
  const r = runPay(trialPay(t, legendPay));
  const o = order(r), rk = new Array(SIZE);
  o.forEach((k, p) => (rk[k] = p + 1));
  const L = LEGENDS;
  let h = '"id":' + q(t.id) + ',"name":' + q(t.name) + ',"author":' + q("") + ',"ours":false' +
    ',"league":-1,"benched":false,"queued":0,"finished":0' +
    ',"plays":0,"gen":' + r.gen + ',"gens":' + GENS + ',"done":' + (r.gen === GENS) +
    ',"rank":' + rk[L] + ',"of":' + SIZE +
    ',"share":' + fixed(r.s[L], 9) + ',"peak":' + fixed(r.peak[L], 9) + ',"peakGen":' + r.peakGen[L] +
    ',"extinctGen":' + r.below[L] +
    ',"tft":{"share":' + fixed(r.s[TFT], 9) + ',"rank":' + rk[TFT] + ',"peak":' + fixed(r.peak[TFT], 9) + ',"peakGen":' + r.peakGen[TFT] + "}" +
    ',"winner":' + o[0];
  const progs = [...Array(SIZE)].map((_, k) => {
    const id = k < L ? legends[k].id : t.id, name = k < L ? legends[k].name : t.name;
    return '{"k":' + k + ',"id":' + q(id) + ',"name":' + q(name) + ',"share":' + fixed(r.s[k], 9) +
      ',"peak":' + fixed(r.peak[k], 9) + ',"peakGen":' + r.peakGen[k] + ',"extinctGen":' + r.below[k] + ',"rank":' + rk[k] + "}";
  });
  const rows = r.hist.map((c, i) => "[" + i * EVERY + c.map((v) => "," + v).join("") + "]");
  const s = "{" + h + ',"programs":[' + progs.join(",") + '],"unit":65535,"every":' + EVERY + ',"rows":[' + rows.join(",") + "]}";
  return '{"forecast":true,"note":"simulated, not on chain: forecast seed, nothing stored",' + s.slice(1);
}


// ---- words: the same sentences for the forecast panel, the job log and the entry page

// pct2: a share (a fraction with 9 decimals, as the realm's JSON gives it) as a
// percentage with 2 decimals, rounded half up like the realm's replicator.Percent.
export function pct2(f) {
  const n = Math.round(Number(f) * 1e9), r = Math.floor((n + 50000) / 100000);
  return Math.floor(r / 100) + "." + String(r % 100).padStart(2, "0") + "%";
}
export function ordinal(n) {
  const s = String(n);
  if (n % 100 >= 11 && n % 100 <= 13) return s + "th";
  return s + (["th", "st", "nd", "rd"][n % 10] || "th");
}
const range = (a, b, f) => (f(a) === f(b) ? f(a) : f(a) + "–" + f(b));
const fmtN = (n) => Number(n).toLocaleString("en-US");

// runHeadline: one run's result in one sentence, the realm's headline() on its entry page (h: a run's head
// from ReplayJSON or TrialJSON) in the same words, except a program that died out: the realm says
// "ends 6th of 16 with 0.00%, extinct at generation N"; this says "died out at generation N", since the
// place of a program with no share left means nothing.
export function runHeadline(h) {
  let s = h.name;
  if (h.extinctGen >= 0) {
    s += " died out at generation " + h.extinctGen;
    if (h.peakGen > 0) s += " after a peak of " + pct2(h.peak) + " at generation " + h.peakGen;
  } else s += " ends " + ordinal(h.rank) + " of " + h.of + " with " + pct2(h.share);
  if (h.extinctGen < 0 && Number(h.peak) > Number(h.share) && h.peakGen > 0) s += " (peak " + pct2(h.peak) + " at generation " + h.peakGen + ")";
  return s + "; Tit for Tat ends " + ordinal(h.tft.rank) + " with " + pct2(h.tft.share) + ".";
}

// forecastHeadline: the range over the forecast seeds, in the same words, except
// that the program of 1980 is "1980's Tit for Tat", and a program the visitor
// also called Tit for Tat is "Your Tit for Tat", so the two are told apart, and a program that dies out
// in every seed is said to die out (when), not given a place with 0.00%.
// sum: ecodry's replay summary (rank, share, extinct, peak, peakGen, tft, seeds).
export function forecastHeadline(sum) {
  const pr = (a, b) => (pct2(a) === pct2(b) ? pct2(a) : pct2(a).slice(0, -1) + "–" + pct2(b));
  const self = /^\s*tit[\s-]*for[\s-]*tat\s*$/i.test(sum.self) ? "Your " + sum.self.trim() : sum.self;
  const e = sum.extinct;
  let s = self + " ends " + range(sum.rank[0], sum.rank[1], ordinal) + " of " + sum.of + " with " + pr(sum.share[0], sum.share[1]);
  // dead in every seed: when it died, not a place with 0.00%
  if (e.seeds === sum.seeds) s = self + " dies out at generation " + range(e.gens[0], e.gens[1], String) + " in every seed" + (sum.peakGen[0] > 0 ? " after a peak of " + pr(sum.peak[0], sum.peak[1]) : "");
  else if (e.seeds > 0) s += "; extinct in " + e.seeds + " of " + sum.seeds + " seeds, at generation " + range(e.gens[0], e.gens[1], String);
  return s + "; 1980's Tit for Tat ends " + range(sum.tft.rank[0], sum.tft.rank[1], ordinal) + " with " + pr(sum.tft.share[0], sum.tft.share[1]) + ".";
}

// memberPay: the payoff matrix of league member l's run (programs 0 to 14 the
// legends, 15 the member), from the league's CellsJSON, as the realm's matrix(l).
export function memberPay(cellsJSON, l) {
  const cell = cellReader(cellsJSON);
  const mem = (k) => (k < LEGENDS ? k : l);
  return [...Array(SIZE)].map((_, a) => [...Array(SIZE)].map((_, b) => {
    const [p, m] = cell(mem(a), mem(b));
    return m > 0 ? perMove(p, m) : 0n;
  }));
}

// why: why a program's place in the run is not its place in the league. Its
// share grows while it scores more per move than the population's average,
// and both are weighted by who is in the population: everyone at 1/16 at
// generation 0, the survivors at the end. pay: the run's matrix (BigInt,
// points per move * 2^20); run: the run's JSON (programs with share, extinctGen).
export function why(pay, run) {
  const L = LEGENDS, n = SIZE, one = Number(PAY_ONE);
  const sh0 = new Array(n).fill(1 / n), sh1 = run.programs.map((p) => Number(p.share));
  const fit = (i, s) => s.reduce((x, w, j) => x + w * Number(pay[i][j]), 0) / one;
  const avg = (s) => s.reduce((x, w, i) => x + w * fit(i, s), 0);
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const at = (s) => ({ me: r3(fit(L, s)), tft: r3(fit(TFT, s)), avg: r3(avg(s)) });
  // the middle snapshot: the first record after the last program died out (from the run's records, 1/65535)
  const lastExt = Math.max(-1, ...run.programs.map((p) => p.extinctGen));
  const gm = lastExt > 0 ? Math.ceil(lastExt / EVERY) * EVERY : -1, row = gm > 0 && gm < run.gen ? run.rows.find((r) => r[0] === gm) : null;
  const shm = row ? (() => { const t = row.slice(1).reduce((a, b) => a + b, 0); return row.slice(1).map((v) => v / t); })() : null;
  const best = [...Array(L).keys()].sort((a, b) => Number(pay[L][b] - pay[L][a]) || a - b).slice(0, 2)
    .map((k) => ({ k, name: run.programs[k].name, perMove: r3(Number(pay[L][k]) / one), extinctGen: run.programs[k].extinctGen, share: sh1[k] }));
  const w = { start: at(sh0), mid: shm ? { gen: gm, ...at(shm) } : null, end: at(sh1), best, gens: run.gen };
  // settled: from the middle snapshot on, every survivor scores within 0.005 of the average, so shares barely move
  if (shm) { const a = avg(shm); w.settled = sh1.every((s, i) => s === 0 || Math.abs(fit(i, shm) - a) < 0.005); }
  const f = (x) => x.toFixed(2);
  const op = (b) => b.name + " (" + f(b.perMove) + (b.extinctGen >= 0 ? ", extinct at generation " + b.extinctGen : ", " + pct2(b.share) + " at the end") + ")";
  const said = (x) => run.name + " " + f(x.me) + ", Tit for Tat " + f(x.tft) + ", the average " + f(x.avg);
  w.text = "A share grows while the program scores more per move than the population's average, and every opponent counts by its share, unlike the league table, which counts every match the same. " +
    "Points per move against the population: at generation 0, everyone at 1/" + n + ", " + said(w.start) + "; " +
    (w.mid ? "at generation " + fmtN(w.mid.gen) + ", once the last program had died out, " + said(w.mid) + "; " : "") +
    "at generation " + fmtN(run.gen) + ", " + said(w.end) + ". " +
    (w.settled ? "From generation " + fmtN(w.mid.gen) + " on every survivor scores within 0.005 of the average, so the shares barely move: the places are settled in the first " + fmtN(w.mid.gen) + " generations. " : "") +
    run.name + " scores most against " + best.map(op).join(" and ") + ".";
  return w;
}
