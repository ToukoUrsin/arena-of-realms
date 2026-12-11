#!/usr/bin/env node
// mutate.mjs: mutation testing for the Gno packages. It makes every mutant the operators below give for the
// named functions of one file, runs the package's tests (gno test) on each, and counts the mutants the tests
// kill. A mutant that does not compile is not viable and is left out of the score (the type checker, not a
// test, rejects it); one that runs past --timeout counts as killed (an endless loop is caught too), and is
// marked so. Every mutant and its outcome go to --out as JSON.
//
//   node tools/mutate.mjs --file gno/p/<addr>/replicator/replicator.gno --pkg ./p/<addr>/replicator \
//     --funcs Equal,Step --workers 8 --timeout 180 --out docs/mutation/replicator.json
//
// Operators, applied one at a time at each place they fit (outside comments and string literals):
//   relational  <  <=  >  >=  ==  !=  each to its neighbour (< to <=, == to != ...)
//   arithmetic  + - * / %  (binary only) to - + / * *
//   assignment  += -= ++ --  to  -= += -- ++
//   bitwise     << >> to >> <<; ^ | & (binary) to & & |
//   logical     && || to || &&
//   constant    an integer literal n to n+1 (0 to 1, 1 to 0)
//   condition   if X { to if !(X) {
//   statement   a line that is a call or an assignment (=, +=, -=, ...) deleted
// Needs the gno binary (GNO, default /tmp/gb/gno) and GNOROOT; run it on drun, not on a small box.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith("--") ? [...a, [x.slice(2), all[i + 1]]] : a), []));
const FILE = args.file, PKG = args.pkg, FUNCS = new Set(String(args.funcs || "").split(",").filter(Boolean));
const WORKERS = +args.workers || os.cpus().length, TIMEOUT = (+args.timeout || 180) * 1000, GNO = process.env.GNO || "/tmp/gb/gno";
const LIST = "list" in args;
if (!FILE || !PKG) { console.error("usage: --file F --pkg ./pkg [--funcs a,b] [--workers N] [--timeout S] [--out F] [--list x]"); process.exit(2); }
const ROOT = process.cwd(), GNODIR = path.join(ROOT, "gno"), REL = path.relative(GNODIR, path.resolve(FILE));
const src = fs.readFileSync(FILE, "utf8"), lines = src.split("\n");

// which lines belong to the named functions' bodies (all functions when --funcs is empty)
const inScope = new Array(lines.length).fill(false), fnOf = new Array(lines.length).fill("");
for (let i = 0; i < lines.length; i++) {
  const m = /^func (?:\([^)]*\) )?(\w+)\(/.exec(lines[i]);
  if (!m || (FUNCS.size && !FUNCS.has(m[1]))) continue;
  // a one-line function (func f() T { return x }) is that line alone
  if (/\}\s*(\/\/.*)?$/.test(lines[i]) && lines[i].trimEnd().endsWith("}")) { inScope[i] = true; fnOf[i] = m[1]; continue; }
  let j = i + 1;
  for (; j < lines.length && lines[j] !== "}"; j++) { inScope[j] = true; fnOf[j] = m[1]; }
  i = j;
}
// the code part of a line: string and rune literals blanked, the comment cut
function code(l) {
  let out = "", q = "";
  for (let k = 0; k < l.length; k++) {
    const c = l[k];
    if (q) { out += " "; if (c === "\\" && q !== "`") { out += " "; k++; continue; } if (c === q) q = ""; continue; }
    if (c === "/" && l[k + 1] === "/") break;
    if (c === '"' || c === "'" || c === "`") { q = c; out += " "; continue; }
    out += c;
  }
  return out;
}
const OPS3 = ["<<=", ">>=", "&^="], OPS2 = ["<=", ">=", "==", "!=", "&&", "||", "<<", ">>", "+=", "-=", "*=", "/=", "%=", "|=", "&=", "^=", "++", "--", ":=", "&^"];
const SWAP = { "<": ["<="], "<=": ["<"], ">": [">="], ">=": [">"], "==": ["!="], "!=": ["=="], "+": ["-"], "-": ["+"], "*": ["/"], "/": ["*"], "%": ["*"],
  "+=": ["-="], "-=": ["+="], "++": ["--"], "--": ["++"], "<<": [">>"], ">>": ["<<"], "^": ["&"], "|": ["&"], "&": ["|"], "&&": ["||"], "||": ["&&"] };
const binary = (c, k) => { let p = k - 1; while (p >= 0 && c[p] === " ") p--; return p >= 0 && /[\w)\]]/.test(c[p]); };
const mutants = [];
const add = (line, kind, from, to, text) => { if (text !== lines[line]) mutants.push({ id: mutants.length + 1, line: line + 1, func: fnOf[line], kind, from, to, text }); };
for (let i = 0; i < lines.length; i++) {
  if (!inScope[i]) continue;
  const l = lines[i], c = code(l);
  if (!c.trim()) continue;
  for (let k = 0; k < c.length; ) {
    const op = OPS3.find((o) => c.startsWith(o, k)) || OPS2.find((o) => c.startsWith(o, k)) || (/[<>+\-*/%^|&]/.test(c[k]) ? c[k] : null);
    if (!op) {
      // integer literals (decimal or hex) that are not part of a name
      const m = /^(0x[0-9a-fA-F]+|\d+)(?![\w.])/.exec(c.slice(k));
      if (m && !(k > 0 && /[\w.]/.test(c[k - 1]))) {
        const n = BigInt(m[1]), to = n === 1n ? "0" : m[1].startsWith("0x") ? "0x" + (n + 1n).toString(16) : String(n + 1n);
        add(i, "constant", m[1], to, l.slice(0, k) + to + l.slice(k + m[1].length));
        k += m[1].length; continue;
      }
      k++; continue;
    }
    const unaryish = op.length === 1 && "+-*&^".includes(op) && !binary(c, k);
    // a * or & right after [] or in a type is not arithmetic: only binary uses are mutated
    if (SWAP[op] && !unaryish && !(op === "*" && /\[\]\s*$/.test(c.slice(0, k)))) for (const to of SWAP[op]) add(i, op.length > 1 && /=|\+\+|--/.test(op) && op !== "==" && op !== "!=" && op !== "<=" && op !== ">=" ? "assignment" : "operator", op, to, l.slice(0, k) + to + l.slice(k + op.length));
    k += op.length;
  }
  const cond = /^(\s*(?:\} else )?if )(.+) \{$/.exec(c);
  if (cond && !cond[2].includes(";")) add(i, "condition", "if", "if !", l.slice(0, cond[1].length) + "!(" + l.slice(cond[1].length, l.lastIndexOf(" {")) + ") {");
  const t = c.trim();
  if (/^[\w.\[\]()]+(\s*,\s*[\w.\[\]()]+)*(\s*(=|\+=|-=|\*=|\|=|<<=|>>=)\s*.+|\(.*\)|\+\+|--)$/.test(t) && !t.startsWith("return") && !/:=/.test(t)) add(i, "statement", l.trim().slice(0, 60), "(deleted)", l.replace(/\S.*$/, "_ = 0"));
}
if (LIST) { for (const m of mutants) console.log(m.id, m.line, m.func, m.kind, m.from, "->", m.to); console.log(mutants.length, "mutants"); process.exit(0); }

function run(dir) {
  return new Promise((ok) => {
    const t0 = Date.now();
    execFile(GNO, ["test", PKG], { cwd: dir, timeout: TIMEOUT, killSignal: "SIGKILL", maxBuffer: 64 << 20, env: process.env }, (err, stdout, stderr) => {
      const out = String(stdout) + String(stderr);
      ok({ ms: Date.now() - t0, code: err ? (err.killed ? "timeout" : err.code) : 0, out });
    });
  });
}
const invalid = (out) => /gnoTypeCheckError|gnoParseError|build errors?:? [1-9]|[1-9]\d* build errors|declared and not used|cannot use|undefined:|mismatched types|invalid operation|expected /.test(out) && !/--- FAIL/.test(out);
const work = [];
for (let w = 0; w < WORKERS; w++) { const d = fs.mkdtempSync(path.join(os.tmpdir(), "mut-")); fs.cpSync(GNODIR, d, { recursive: true }); work.push(d); }
const base = await run(work[0]);
if (base.code !== 0) { console.error("the tests fail without any mutant:\n" + base.out.slice(-3000)); process.exit(1); }
console.error(`${mutants.length} mutants of ${REL} (${FUNCS.size ? [...FUNCS].join(", ") : "every function"}); the tests take ${(base.ms / 1000).toFixed(1)} s; ${WORKERS} workers`);
let next = 0, doneN = 0;
const t0 = Date.now();
await Promise.all(work.map(async (d) => {
  const f = path.join(d, REL);
  for (;;) {
    const m = mutants[next++];
    if (!m) return;
    const ls = [...lines]; ls[m.line - 1] = m.text;
    fs.writeFileSync(f, ls.join("\n"));
    const r = await run(d);
    m.ms = r.ms;
    m.status = r.code === 0 ? "survived" : r.code === "timeout" ? "killed (timeout)" : invalid(r.out) ? "not viable" : "killed";
    if (m.status === "survived" || m.status === "not viable") m.note = r.out.split("\n").filter((x) => /error|FAIL/.test(x)).slice(0, 2).join(" | ").slice(0, 300);
    if (m.status === "killed") m.by = [...new Set([...r.out.matchAll(/--- FAIL: (\w+)/g)].map((x) => x[1]))].slice(0, 4);
    if (++doneN % 10 === 0) console.error(`${doneN}/${mutants.length} after ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}));
fs.writeFileSync(path.join(work[0], REL), src);
const viable = mutants.filter((m) => m.status !== "not viable"), killed = viable.filter((m) => m.status.startsWith("killed"));
const summary = { file: REL, funcs: [...FUNCS], pkg: PKG, gno: "v1.8.1", generated: mutants.length, notViable: mutants.length - viable.length, viable: viable.length, killed: killed.length,
  timeouts: killed.filter((m) => m.status === "killed (timeout)").length, survived: viable.length - killed.length, score: viable.length ? +(killed.length / viable.length).toFixed(4) : null,
  testSeconds: +(base.ms / 1000).toFixed(1), wallSeconds: Math.round((Date.now() - t0) / 1000), at: new Date().toISOString() };
console.log(JSON.stringify(summary));
for (const m of mutants.filter((x) => x.status === "survived")) console.log("SURVIVED", m.id, "line", m.line, m.func, m.kind, JSON.stringify(m.from), "->", JSON.stringify(m.to), "|", m.text.trim());
if (args.out) { fs.mkdirSync(path.dirname(args.out), { recursive: true }); fs.writeFileSync(args.out, JSON.stringify({ summary, mutants: mutants.map(({ text, ...m }) => ({ ...m, mutated: text.trim() })) }, null, 1) + "\n"); }
