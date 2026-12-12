// claims.mjs: the claims of gno.land/r/<ADM>/checked/ecology computed off chain, byte for
// byte: the replicator in exact integers (BigInt, a port of p/<ADM>/replicator's Equal, Step,
// Admit, Drop), the realm's state encoding (24 bytes per program: share, peak, peak
// generation, generation it fell below one in a million or -1), and claimcheck's leaves and
// Merkle paths (sha256). The server's poster and watcher use it; tools/claims-parity.mjs checks
// it against the realm's own Prepare (a filetest fixture) and against ecology/v2's runs on Onyx;
// tools/claims-s2-test.mjs checks season 2's sparse matches and removals against the season 2 realms' tests.
import { createHash } from "node:crypto";

const ONE = 1n << 40n, PAY_ONE = 1n << 20n, M64 = (1n << 64n) - 1n;
export const LEGENDS = 15, GENS = 1000, REPLAY_EVERY = 50, POP_EVERY = 25;
const EXTINCT_BELOW = ONE / 1000000n, ENTRY_SHARE = ONE / 100n;

// ---- replicator (p/<ADM>/replicator)
export function equal(n) {
  const q = ONE / BigInt(n), r = ONE % BigInt(n);
  return [...Array(n)].map((_, i) => q + (BigInt(i) < r ? 1n : 0n));
}
function largest(s) { let k = 0; for (let i = 0; i < s.length; i++) if (s[i] > s[k]) k = i; return k; }
function settle(s) {
  let t = 0n;
  for (const x of s) t += x;
  if (t === ONE) return;
  const k = largest(s);
  if (t < ONE) s[k] += ONE - t; else s[k] -= t - ONE;
}
export function step(s, pay) {
  const n = s.length, f = new Array(n);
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
export function admit(s, e) {
  const out = s.map((x) => ((x * (ONE - e)) >> 40n) & M64);
  out.push(e);
  let t = 0n;
  for (const x of out) t += x;
  if (t !== ONE && s.length > 0) out[largest(s)] += ONE - t;
  return out;
}
export function drop(s, k) {
  const rest = ONE - s[k];
  if (rest === 0n) throw new Error("cannot drop the whole population");
  s[k] = 0n;
  for (let i = 0; i < s.length; i++) s[i] = (s[i] * ONE) / rest;
  settle(s);
}
export const perMove = (points, moves) => (BigInt(points) * PAY_ONE) / BigInt(moves);

// ---- the realm's state: 24 bytes per program
export function encode(st) {
  const b = Buffer.alloc(24 * st.sh.length);
  st.sh.forEach((_, k) => {
    b.writeBigUInt64BE(st.sh[k], 24 * k);
    b.writeBigUInt64BE(st.pk[k], 24 * k + 8);
    b.writeUInt32BE(st.pg[k] >>> 0, 24 * k + 16);
    b.writeInt32BE(st.bl[k], 24 * k + 20);
  });
  return b;
}
export function decode(b) {
  if (!b.length || b.length % 24) throw new Error("a state is 24 bytes per program");
  const n = b.length / 24, st = { sh: [], pk: [], pg: [], bl: [] };
  for (let k = 0; k < n; k++) {
    st.sh.push(b.readBigUInt64BE(24 * k)); st.pk.push(b.readBigUInt64BE(24 * k + 8));
    st.pg.push(b.readUInt32BE(24 * k + 16)); st.bl.push(b.readInt32BE(24 * k + 20));
  }
  return st;
}
export function fresh(n) {
  const sh = equal(n);
  return { sh, pk: sh.slice(), pg: new Array(n).fill(0), bl: new Array(n).fill(-1) };
}
// run: n generations from step i of a claim whose start is at generation base (the realm's machine.Run)
export function run(st, pay, base, i, n) {
  for (let k = 0; k < n; k++) {
    step(st.sh, pay);
    const g = base + i + k + 1;
    for (let j = 0; j < st.sh.length; j++) {
      const x = st.sh[j];
      if (x > st.pk[j]) { st.pk[j] = x; st.pg[j] = g; }
      if (x < EXTINCT_BELOW) { if (st.bl[j] < 0) st.bl[j] = g; } else st.bl[j] = -1;
    }
  }
  return st;
}
const clone = (st) => ({ sh: st.sh.slice(), pk: st.pk.slice(), pg: st.pg.slice(), bl: st.bl.slice() });

// ---- claimcheck: leaves, root, paths
const H = (b) => createHash("sha256").update(b).digest();
export function leaf(c, state) {
  const p = Buffer.alloc(9);
  p.writeBigUInt64BE(BigInt(c), 1);
  return H(Buffer.concat([p, H(state)]));
}
const node = (l, r) => H(Buffer.concat([Buffer.from([1]), l, r]));
function up(level) {
  const out = [];
  for (let i = 0; i < level.length; i += 2) out.push(i + 1 < level.length ? node(level[i], level[i + 1]) : level[i]);
  return out;
}
export function root(leaves) { let l = leaves; while (l.length > 1) l = up(l); return l[0]; }
export function proof(leaves, c) {
  const p = [];
  let l = leaves;
  while (l.length > 1) {
    if (c % 2 === 1) p.push(l[c - 1]); else if (c + 1 < l.length) p.push(l[c + 1]);
    l = up(l); c = Math.floor(c / 2);
  }
  return p;
}
export const points = (steps, every) => Math.ceil(steps / every) + 1;
export const at = (c, steps, every) => Math.min(c * every, steps);

// ---- the league (CellsJSON of ecoleague/v1 or noisy/league; season 2's leagues: see sparse)
export function league(cellsJSON, rows = cellsJSON.extraRows) {
  if (cellsJSON.sparse) return sparse(cellsJSON, rows);
  const b = cellsJSON.cellBytes || 3;
  const cells = cellsJSON.cells.map((h) => Buffer.from(h, "hex"));
  const cell = (i, j) => {
    const c = cells[i];
    if (!c || b * (j + 1) > c.length) return [0, 0];
    return [(c[b * j] << 8) | c[b * j + 1], b === 4 ? (c[b * j + 2] << 8) | c[b * j + 3] : c[b * j + 2]];
  };
  const benched = (i) => +cellsJSON.members[i].benched !== 0;
  return { season: 1, done: cellsJSON.done, members: cellsJSON.members, cell, benched, out: benched };
}
// sparse: a season 2 league (season2/league, season2/noisy). Each match is stored once, in the row of the
// newer of its two members: 8 bytes (the older member's index, the newer's points, the older's points,
// moves; 16 bits each), sorted by the older index. CellsJSON holds the rows of the live field only; rows
// ({"i": "hex"}, from RowsJSON) adds those of members out of the field (missingRows lists them).
function sparse(cj, rows = {}) {
  const B = cj.cellBytes || 8, R = new Map();
  for (const src of [rows || {}, cj.rows || {}]) for (const [k, h] of Object.entries(src)) R.set(+k, Buffer.from(h, "hex"));
  const cell = (a, b) => {
    const i = Math.max(a, b), j = Math.min(a, b), r = R.get(i);
    if (!r) return [0, 0];
    let lo = 0, hi = r.length / B;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (r.readUInt16BE(mid * B) < j) lo = mid + 1; else hi = mid; }
    if (lo * B >= r.length || r.readUInt16BE(lo * B) !== j) return [0, 0];
    const k = lo * B;
    return [r.readUInt16BE(k + (a === i ? 2 : 4)), r.readUInt16BE(k + 6)];
  };
  const ms = cj.members, benched = (i) => +ms[i].benched !== 0;
  return { season: 2, done: cj.done, members: ms, live: cj.live || [], cell, has: (i) => R.has(i), benched, out: (i) => benched(i) || +ms[i].retired !== 0 };
}
// missingRows: the members that have finished their join whose rows CellsJSON does not hold (season 2)
export function missingRows(cj, have = {}) {
  if (!cj.sparse) return [];
  const out = [];
  for (let i = 0; i < cj.done; i++) if (!(String(i) in (cj.rows || {})) && !(String(i) in have)) out.push(i);
  return out;
}
export function matrix(L, members) {
  return members.map((la) => members.map((lb) => { const [p, m] = L.cell(la, lb); return lb < L.done && m > 0 ? perMove(p, m) : 0n; }));
}

// claim: run a start state through every checkpoint; returns states and leaves (Buffers) and final
export function claim(start, pay, base, steps, every) {
  const n = points(steps, every);
  let st = clone(start);
  const states = [encode(st)];
  for (let c = 1; c < n; c++) {
    const from = at(c - 1, steps, every), to = at(c, steps, every);
    st = run(st, pay, base, from, to - from);
    states.push(encode(st));
  }
  return { states, leaves: states.map((s, c) => leaf(c, s)), final: states[n - 1], steps, every, base };
}

// replay: entry l's claim (PostReplay)
export function replay(L, l) {
  if (l < LEGENDS || l >= L.done || L.benched(l)) throw new Error("not a finished entry: " + l);
  const members = [...Array(LEGENDS).keys(), l];
  return { members, ...claim(fresh(LEGENDS + 1), matrix(L, members), 0, GENS, REPLAY_EVERY) };
}

// population: the next claim of the chain after parent (null: claim 0); parent is a population
// result ({members, next, base, steps, final}). Returns null when no entry is ready.
// afterParent: season 2's start of a population run: the parent's final state with the programs that left
// the field removed (gone: their league indexes; a nonzero share is dropped first, so the others grow in
// proportion; one holding the whole population stays), as the claims realm's afterParent.
export function afterParent(final, members, isGone) {
  const st = decode(final), keep = [], dropped = [];
  members.forEach((lk, k) => {
    if (!isGone(lk) || st.sh[k] >= ONE) { keep.push(k); return; }
    if (st.sh[k] !== 0n) drop(st.sh, k);
    dropped.push(lk);
  });
  return { st: { sh: keep.map((k) => st.sh[k]), pk: keep.map((k) => st.pk[k]), pg: keep.map((k) => st.pg[k]), bl: keep.map((k) => st.bl[k]) }, members: keep.map((k) => members[k]), dropped };
}

export function population(L, parent, gone) {
  if (!parent) {
    if (L.done < LEGENDS) return null;
    const members = [...Array(LEGENDS).keys()];
    return { seq: 0, l: -1, members, dropped: [], next: LEGENDS, ...claim(fresh(LEGENDS), matrix(L, members), 0, GENS, POP_EVERY) };
  }
  if (L.season === 2) { // season 2: the programs out of the field leave the state (gone: a posted claim's dropped list)
    let l = parent.next;
    while (l < L.done && L.out(l)) l++;
    if (l >= L.done) return null;
    const base = parent.base + parent.steps, g = gone ? new Set(gone) : null;
    const a = afterParent(parent.final, parent.members, (lk) => (g ? g.has(lk) : L.out(lk))), st = a.st;
    st.sh = admit(st.sh, ENTRY_SHARE); st.pk.push(ENTRY_SHARE); st.pg.push(base); st.bl.push(-1);
    const members = [...a.members, l];
    return { seq: parent.seq + 1, l, members, dropped: a.dropped, next: l + 1, ...claim(st, matrix(L, members), base, GENS, POP_EVERY) };
  }
  let l = parent.next;
  while (l < L.done && L.benched(l)) l++;
  if (l >= L.done) return null;
  const base = parent.base + parent.steps;
  const st = decode(parent.final), dropped = [];
  parent.members.forEach((lk, k) => {
    if (L.benched(lk) && st.sh[k] !== 0n && st.sh[k] < ONE) { drop(st.sh, k); if (st.bl[k] < 0) st.bl[k] = base; dropped.push(k); }
  });
  st.sh = admit(st.sh, ENTRY_SHARE); st.pk.push(ENTRY_SHARE); st.pg.push(base); st.bl.push(-1);
  const members = [...parent.members, l];
  return { seq: parent.seq + 1, l, members, dropped, next: l + 1, ...claim(st, matrix(L, members), base, GENS, POP_EVERY) };
}

// firstWrong: the first interval c whose claimed leaf c+1 differs from the honest one (-1: none)
export function firstWrong(honestLeaves, claimed) {
  if (honestLeaves.length !== claimed.length) return -2;
  for (let c = 0; c + 1 < claimed.length; c++) if (!honestLeaves[c + 1].equals(claimed[c + 1])) return c;
  return -1;
}

export const hex = (b) => Buffer.from(b).toString("hex");
export const csv = (bs) => bs.map(hex).join(",");
export function fixed(share, digits) {
  const scale = 10n ** BigInt(digits), x = (share * scale + ONE / 2n) >> 40n;
  return (x / scale).toString() + "." + (x % scale).toString().padStart(digits, "0");
}
