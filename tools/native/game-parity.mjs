// game-parity.mjs: the "Play it yourself" game (app/game.mjs) runs each program as Go compiled from
// its Gno source (tools/native/zzgame.go). This checks it against the GnoVM: for every program a
// visitor can play (the fifteen programs of 1980 and the entries alive on chain), several visitor
// move sequences and game seeds, the program's moves from the Go binary and from a Gno test of the
// same loop (gno test) must be the same, move for move.
//
//   node tools/native/game-parity.mjs --native DIR --gno GNO --app URL --out ref/game-parity.json
// (DIR from native.mjs prepare; GNOROOT set; URL: the app, for the list of entries alive in each world)
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nativeStrat, compileArgs, SAMPLE } from "./native.mjs";
import { strategyFile, LEGEND_SLUGS } from "../../app/game.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const NATIVE = arg("native"), GNO = arg("gno", "gno"), APP = arg("app", "https://hk-gnome-tavern-eco.fly.dev"), OUT = arg("out", "ref/game-parity.json");
const RPC = arg("rpc", "https://rpc.apollo-validator.eu/gnoland-onyx/");
const WORK = "/tmp/game-parity";
fs.rmSync(WORK, { recursive: true, force: true });

async function qfile(p) {
  const r = await (await fetch(RPC + "abci_query?path=%22vm/qfile%22&data=0x" + Buffer.from(p).toString("hex"))).json();
  const v = r.result.response.ResponseBase.Data;
  if (!v) throw new Error(p + ": " + JSON.stringify(r.result.response.ResponseBase.Error));
  return Buffer.from(v, "base64").toString("utf8");
}
let live = await (await fetch(APP + "/api/eco/game/opponents")).json().catch(() => null);
if (!live || !live.opponents) live = await (await fetch(APP + "/api/eco/live")).json();
const entryIds = live.opponents ? live.opponents.filter((o) => !o.legend).map((o) => o.id)
  : [...new Set(["noisy", "clean"].flatMap((w) => live[w].programs.filter((p) => !p.legend && p.extinctGen < 0).slice(0, 3).map((p) => p.id)))];

// the visitor's sequences: always C, always D, alternating, and random ones; 20 rounds each
let rs = 7;
const rnd = () => { rs = (rs * 1103515245 + 12345) % 2147483648; return rs / 2147483648; };
const seqs = ["C".repeat(20), "D".repeat(20), "CD".repeat(10), "CCCCCDCCCCDDCCCCCCCD"];
for (let i = 0; i < 4; i++) seqs.push(Array.from({ length: 20 }, () => (rnd() < 0.7 ? "C" : "D")).join(""));
const seedOf = (g) => BigInt("0x" + crypto.createHash("sha256").update("game|" + g).digest("hex").slice(0, 16)).toString();

// programs: legends (k 0..14 in one binary) and each entry (k -1 in its own)
const progs = LEGEND_SLUGS.map((s, k) => ({ id: "1980/" + s, k, src: null }));
for (const id of entryIds) {
  const files = {};
  for (const f of (await qfile(id)).split("\n").map((s) => s.trim()).filter((f) => f.endsWith(".gno") && !f.endsWith("_test.gno"))) files[f] = await qfile(id + "/" + f);
  const src = strategyFile(files);
  if (!src) { console.error("skip " + id + ": no strategy file"); continue; }
  if (/\bmap\s*\[/.test(src) || /\bcap\s*\(/.test(src)) { console.error("skip " + id + ": map or cap (GnoVM only)"); continue; }
  progs.push({ id, k: -1, src });
}

// ---- native: the game binaries, as app/game.mjs builds them
function buildBin(key, goSrc) {
  const dir = path.join(WORK, "bin", key);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(HERE, "zzgame.go"), path.join(dir, "zzgame.go"));
  fs.writeFileSync(path.join(dir, "prog.go"), goSrc);
  for (const a of compileArgs(NATIVE, dir, ["zzgame.go", "prog.go"])) execFileSync(a[0], a.slice(1), { cwd: dir, stdio: ["ignore", "inherit", "inherit"] });
  return path.join(dir, "fc");
}
const legendBin = buildBin("legends", nativeStrat(SAMPLE));
const cases = [];
for (const [pi, p] of progs.entries()) {
  const bin = p.k >= 0 ? legendBin : buildBin("e" + pi, nativeStrat(p.src));
  for (const [si, s] of seqs.entries()) {
    const seed = seedOf("parity" + si + "|" + p.id);
    const o = JSON.parse(execFileSync(bin, [], { input: "play " + p.k + " " + seed + " " + s + "\n", encoding: "utf8" }).trim());
    cases.push({ pi, id: p.id, si, seed, human: s, native: o.moves });
  }
}

// ---- GnoVM: the same loop as a Gno test, one package per entry (each declares its own strategy type)
const ws = path.join(WORK, "ws");
const cp = (from, to) => { fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(from)) if (f.endsWith(".gno") || f === "gnomod.toml") fs.copyFileSync(path.join(from, f), path.join(to, f)); };
fs.mkdirSync(ws, { recursive: true });
fs.writeFileSync(path.join(ws, "gnowork.toml"), "");
for (const d of ["pd", "legends"]) cp(path.join(ROOT, "gno/p", ADMIN, d), path.join(ws, "p", ADMIN, d));
const groups = new Map();
for (const c of cases) { const g = progs[c.pi].k >= 0 ? "zzgl" : "zzg" + c.pi; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); }
const gnoOut = new Map();
for (const [g, cs] of groups) {
  const dir = path.join(ws, "p", ADMIN, g);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "gnomod.toml"), 'module = "gno.land/p/' + ADMIN + "/" + g + '"\ngno = "0.9"\n');
  const entry = progs[cs[0].pi].k < 0;
  if (entry) fs.writeFileSync(path.join(dir, "prog.gno"), nativeStrat(progs[cs[0].pi].src).replace(/^package main$/m, "package " + g));
  else fs.writeFileSync(path.join(dir, "prog.gno"), "package " + g + "\n");
  const calls = cs.map((c) => "\tzzRun(" + JSON.stringify(c.pi + "|" + c.si) + ", " + (entry ? "strategy{}" : "legends.Get(" + progs[c.pi].k + ")") + ", " + c.seed + ", " + JSON.stringify(c.human) + ")").join("\n");
  fs.writeFileSync(path.join(dir, "zz_test.gno"), `package ${g}

import (
	"testing"

	"gno.land/p/${ADMIN}/legends"
	"gno.land/p/${ADMIN}/pd"
)

var _ = legends.Count

func zzRun(key string, s pd.Strategy, seed uint64, human string) {
	p := s.NewPlayer(200, seed)
	mine := []pd.Move{}
	hs := []pd.Move{}
	out := ""
	for t := 0; t < len(human); t++ {
		m := p.Move(append([]pd.Move{}, mine...), append([]pd.Move{}, hs...))
		if m != pd.C {
			m = pd.D
		}
		mine = append(mine, m)
		if m == pd.C {
			out += "C"
		} else {
			out += "D"
		}
		if human[t] == 'C' {
			hs = append(hs, pd.C)
		} else {
			hs = append(hs, pd.D)
		}
	}
	println("@@" + key + "=" + out)
}

func TestGame(t *testing.T) {
${calls}
}
`);
  let o;
  try { o = execFileSync(GNO, ["test", "-v", "./p/" + ADMIN + "/" + g], { cwd: ws, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 }); }
  catch (e) { o = String(e.stdout || "") + String(e.stderr || ""); console.error(g + ": gno test failed: " + o.slice(-1500)); }
  for (const m of o.matchAll(/@@(\d+\|\d+)=([CD]*)/g)) gnoOut.set(m[1], m[2]);
}
let same = 0;
const rows = cases.map((c) => { const gv = gnoOut.get(c.pi + "|" + c.si) ?? null; const ok = gv === c.native; if (ok) same++; return { id: c.id, seq: c.si, human: c.human, native: c.native, gnovm: gv, same: ok }; });
const res = { checked: new Date().toISOString(), what: "the program's 20 moves against 8 visitor sequences, each with its own seed: the Go binary of the game (tools/native/zzgame.go) vs a Gno test of the same loop on GnoVM (gno test)", programs: progs.length, entries: progs.filter((p) => p.k < 0).map((p) => p.id), cases: rows.length, same, differ: rows.length - same, rows };
fs.writeFileSync(OUT, JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify({ programs: res.programs, cases: res.cases, same, differ: res.differ }));
for (const r of rows.filter((r) => !r.same).slice(0, 10)) console.log("DIFF", r.id, r.human, r.native, r.gnovm);
