// league.mjs: the open-league estimate of a dry run.
//
// The dry run (tools/dryrun --league FILE) plays the league match between every member of the
// open league and the new program exactly as the league realm will: the second realm's Match,
// 200 moves seeded from the two package paths. What it cannot know is how long each match will
// count: 100 to 199 moves, drawn from the block where the program joins. estimate() draws those
// lengths many times and reports the range of places the program would take.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const SRC = path.join(os.tmpdir(), "league-src");
const PATH_RE = /^gno\.land\/r\/g1[0-9a-z]{38}\/[a-z][a-z0-9]{1,40}$/;

// realmDir copies a member's realm from the chain (vm/qfile) once; realms never change.
export async function realmDir(abci, p) {
  if (!PATH_RE.test(p)) throw new Error("bad realm path " + p);
  const d = path.join(SRC, p.replace(/^gno\.land\//, ""));
  if (fs.existsSync(path.join(d, ".ok"))) return d;
  const files = (await abci("vm/qfile", p)).split("\n").map((s) => s.trim()).filter((f) => /^[\w.-]+\.(gno|toml)$/.test(f));
  if (!files.some((f) => f.endsWith(".gno"))) throw new Error("no source for " + p);
  fs.mkdirSync(d, { recursive: true });
  for (const f of files) fs.writeFileSync(path.join(d, f), await abci("vm/qfile", p + "/" + f));
  if (!files.includes("gnomod.toml")) fs.writeFileSync(path.join(d, "gnomod.toml"), `module = "${p}"\ngno = "0.9"\n`);
  fs.writeFileSync(path.join(d, ".ok"), "");
  return d;
}

// spec writes the --league file for a dry run: every member of the league that is not set aside.
export async function spec(abci, league, dir) {
  const mem = league.field.filter((f) => !f.out);
  const realms = [];
  for (const f of mem) if (!f.id.startsWith("1980/")) realms.push({ path: f.id, dir: await realmDir(abci, f.id) });
  const file = path.join(dir, "league.json");
  fs.writeFileSync(file, JSON.stringify({ ids: mem.map((f) => f.id), realms }));
  return file;
}

const pay = (a, b) => (a === "C" ? (b === "C" ? 3 : 0) : b === "C" ? 5 : 1);
function prefix(ma, mb) {
  const s = [0];
  for (let t = 0; t < 200; t++) s.push(s[t] + pay(ma[t], mb[t]));
  return s;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// estimate: rows from the dry run ({id, mine, theirs} per member, and {self}), league from
// LeagueJSON. Returns the places over many draws of the match lengths, or null.
export function estimate(rows, league, draws = 2000) {
  if (!Array.isArray(rows) || !league) return null;
  const mem = league.field.filter((f) => !f.out), by = new Map(mem.map((f) => [f.id, f]));
  const pairs = rows.filter((r) => !r.self && by.has(r.id)).map((r) => ({ f: by.get(r.id), me: prefix(r.mine, r.theirs), them: prefix(r.theirs, r.mine) }));
  const self = rows.find((r) => r.self);
  if (!self || pairs.length !== mem.length) return null;
  const selfS = prefix(self.mine, self.theirs);
  const r = rng(pairs.length * 7919 + 17), L = () => 100 + Math.floor(r() * 100);
  const places = [], per = [];
  for (let k = 0; k < draws; k++) {
    let s = 0, m = 0, above = 0;
    const others = pairs.map((p) => { const n = L(); s += p.me[n]; m += n; return (p.f.score + p.them[n]) / (p.f.moves + n); });
    const n = L(); s += selfS[n]; m += n;
    const mine = s / m;
    for (const o of others) if (o > mine) above++;
    places.push(above + 1); per.push(mine * 200);
  }
  places.sort((a, b) => a - b); per.sort((a, b) => a - b);
  const q = (a, x) => a[Math.min(a.length - 1, Math.floor(x * a.length))];
  return { of: mem.length + 1, median: q(places, 0.5), low: q(places, 0.1), high: q(places, 0.9), best: places[0], worst: places.at(-1), per200: Math.round(q(per, 0.5) * 10) / 10, draws };
}
