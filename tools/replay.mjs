// replay.mjs: the replay of ecology/v2 (one entry and the 15 programs of 1980, equal
// shares, 1,000 generations) in JavaScript, for the off-chain forecast over several
// seeds. It is a port of the realm's arithmetic: replicator.Step, PerMove, Fixed and
// q16 in exact integers (BigInt), and the realm's run, order and JSON. trialJSON returns
// the same string as the realm's TrialJSON for the same matches; tools/ecodry checks
// that on every run with ECODRY_VMCHECK=1 (tools/ecodry-check.mjs sets it).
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
export function legendPayFromCells(cellsJSON) {
  const cells = cellsJSON.cells.map((h) => Buffer.from(h, "hex"));
  const cell = (i, j) => { const c = cells[i]; return 3 * (j + 1) > c.length ? [0, 0] : [(c[3 * j] << 8) | c[3 * j + 1], c[3 * j + 2]]; };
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
