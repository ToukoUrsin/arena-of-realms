// native.mjs: the native forecast of tools/ecodry. The forecast's matches (the
// program against the 15 programs of 1980 and itself, over 8 clean and 4 noisy
// forecast seeds) run as compiled Go instead of in the GnoVM: about 0.2 s of
// processor time instead of about 7 s. The Go is the same Gno source: pd, the 15
// programs of 1980 and Gno's own math and math/rand standard library are copied
// file by file (.gno to .go, only the import paths of math and math/rand changed),
// and the program's realm file is compiled as it is, with its package renamed to
// main and the league imports and Enter dropped. tools/native/zzmain.go holds the
// leagues' seed, length and misread functions and the two match loops.
// tools/native/parity.mjs checks that the native and the GnoVM forecasts agree.
//
//   node tools/native/native.mjs prepare OUT   (in the Docker image: OUT=/opt/native)
//
// prepare builds the module once, keeps every compiled package it needs, and
// writes OUT/importcfg. A forecast then runs the Go compiler and linker directly
// on two files (compile, link: about 0.5 s of processor time on the Fly machine).
// Env: GO (the go command), GNOROOT (gno source tree with gnovm/stdlibs).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const MATH = "gno.land/zstd/math";

// the program's realm file as Go in package main: same line numbers, so errors map to the user's lines
export function nativeStrat(text) {
  let s = text.replace(/^package \w+$/m, "package main");
  // the league imports, in the wrapper's import block (before the user's lines)
  const a = s.indexOf("\nimport ("), b = s.indexOf("\n)\n", a);
  if (a >= 0 && b > a) s = s.slice(0, a) + s.slice(a, b).split("\n").map((l) => (/^\s*(\w+\s+)?"gno\.land\/r\//.test(l) ? "" : l)).join("\n") + s.slice(b);
  // Enter, the wrapper's last function (after the user's lines)
  const e = s.lastIndexOf("\nfunc Enter(cur realm)");
  if (e >= 0) { const c = s.lastIndexOf("\n\n", e); s = s.slice(0, c >= 0 ? c + 1 : e + 1); }
  return s;
}

// a .gno file of pd, legends or the math libraries as Go
function goOf(src) {
  return src.replace(/^(\s*(?:import\s+)?(?:\w+\s+)?)"math"$/gm, `$1"${MATH}"`).replace(/^(\s*(?:import\s+)?(?:\w+\s+)?)"math\/rand"$/gm, `$1"${MATH}/rand"`);
}
function convDir(from, to, skip = []) {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) {
    if (!f.endsWith(".gno") || f.endsWith("_test.gno") || skip.includes(f)) continue;
    fs.writeFileSync(path.join(to, f.replace(/\.gno$/, ".go")), goOf(fs.readFileSync(path.join(from, f), "utf8")));
  }
}

export function prepare(out) {
  const GO = process.env.GO || "go";
  const GNOROOT = process.env.GNOROOT;
  if (!GNOROOT || !fs.existsSync(path.join(GNOROOT, "gnovm/stdlibs/math"))) throw new Error("set GNOROOT to a gno source tree");
  out = path.resolve(out);
  const src = path.join(out, "src");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(src, { recursive: true });
  fs.writeFileSync(path.join(src, "go.mod"), "module gno.land\n\ngo 1.23\n");
  const std = path.join(GNOROOT, "gnovm/stdlibs/math");
  // Gno's math: every .gno file but native.gno (four bodyless functions the VM injects), and
  // native.go, the VM's own Go for those four (math.Float64bits and friends)
  convDir(std, path.join(src, "zstd/math"), ["native.gno"]);
  fs.copyFileSync(path.join(std, "native.go"), path.join(src, "zstd/math/native.go"));
  convDir(path.join(std, "rand"), path.join(src, "zstd/math/rand"));
  for (const p of ["pd", "legends"]) convDir(path.join(ROOT, "gno/p", ADMIN, p), path.join(src, "p", ADMIN, p));
  // a sample program (Tit for Tat) to build every package once
  const fc = path.join(src, "fc");
  fs.mkdirSync(fc, { recursive: true });
  fs.copyFileSync(path.join(HERE, "zzmain.go"), path.join(fc, "zzmain.go"));
  fs.writeFileSync(path.join(fc, "sample.go"), nativeStrat(SAMPLE));
  const env = { ...process.env, GOCACHE: path.join(out, "gocache"), GOPATH: path.join(out, "gopath"), CGO_ENABLED: "0", GOTOOLCHAIN: "local", GOFLAGS: "-mod=mod", GO111MODULE: "on" };
  const go = (args) => execFileSync(GO, args, { cwd: src, env, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  go(["vet", "./zstd/...", "./p/..."]);
  go(["build", "-o", path.join(out, "sample"), "./fc"]);
  const list = go(["list", "-export", "-deps", "-f", "{{if .Export}}{{.ImportPath}}={{.Export}}{{end}}", "./fc"]).trim().split("\n");
  fs.mkdirSync(path.join(out, "pkg"));
  const cfg = [];
  list.forEach((l, i) => {
    const [p, f] = l.split("=");
    if (p === "gno.land/fc") return;
    const dst = path.join(out, "pkg", i + ".a");
    fs.copyFileSync(f, dst);
    cfg.push("packagefile " + p + "=" + dst);
  });
  fs.writeFileSync(path.join(out, "importcfg"), cfg.join("\n") + "\n");
  const tooldir = go(["env", "GOTOOLDIR"]).trim(), version = go(["env", "GOVERSION"]).trim();
  for (const t of ["compile", "link"]) fs.copyFileSync(path.join(tooldir, t), path.join(out, t));
  fs.chmodSync(path.join(out, "compile"), 0o755); fs.chmodSync(path.join(out, "link"), 0o755);
  fs.writeFileSync(path.join(out, "native.json"), JSON.stringify({ go: version, built: new Date().toISOString() }) + "\n");
  fs.rmSync(path.join(out, "gocache"), { recursive: true, force: true });
  fs.rmSync(path.join(out, "gopath"), { recursive: true, force: true });
  // the per-forecast path, once: compile and link the sample with the kept packages, then play one seed
  const dir = path.join(out, "check");
  fs.mkdirSync(dir);
  fs.copyFileSync(path.join(fc, "zzmain.go"), path.join(dir, "zzmain.go"));
  fs.copyFileSync(path.join(fc, "sample.go"), path.join(dir, "sample.go"));
  for (const a of compileArgs(out, dir, ["zzmain.go", "sample.go"])) execFileSync(a[0], a.slice(1), { cwd: dir, stdio: ["ignore", "inherit", "inherit"] });
  const res = execFileSync(path.join(dir, "fc"), [], { input: "1 1 00 gno.land/r/x 16 120 000000000000000 16 120 000000000000000\n", encoding: "utf8" });
  if (!/^@@trial\n\{.*\n@@ntrial\n\{.*\n$/.test(res)) throw new Error("the sample forecast printed: " + res.slice(0, 300));
  fs.rmSync(dir, { recursive: true, force: true });
  return { go: version };
}

// the two commands that build one forecast's binary (dir/fc) from Go files in dir
export function compileArgs(nat, dir, files) {
  return [
    [path.join(nat, "compile"), "-p", "main", "-lang=go1.23", "-complete", "-importcfg", path.join(nat, "importcfg"), "-pack", "-o", path.join(dir, "main.a"), ...files.map((f) => path.join(dir, f))],
    [path.join(nat, "link"), "-importcfg", path.join(nat, "importcfg"), "-buildmode=exe", "-s", "-w", "-o", path.join(dir, "fc"), path.join(dir, "main.a")],
  ];
}

export const SAMPLE = `package sample

import (
	"gno.land/p/${ADMIN}/pd"
	"gno.land/r/${ADMIN}/ecoleague/v1"
)

const (
	C = pd.C
	D = pd.D
)

type strategy struct{}

func (strategy) Name() string { return "Sample" }

func (strategy) NewPlayer(turns int, seed uint64) pd.Player {
	return &player{r: pd.NewRand(seed)}
}

type player struct {
	r *pd.Rand
}

func (p *player) Move(mine, theirs []pd.Move) pd.Move {
	return p.move(mine, theirs, p.r)
}

func (p *player) move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	if len(theirs) == 0 || r.IntN(100) == 0 {
		return C
	}
	return theirs[len(theirs)-1]
}

func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), strategy{})
}
`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, out] = process.argv.slice(2);
  if (cmd !== "prepare" || !out) { console.error("usage: native.mjs prepare OUT"); process.exit(2); }
  console.log(JSON.stringify(prepare(out)));
}
