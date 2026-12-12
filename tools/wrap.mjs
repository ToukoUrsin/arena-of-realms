// wrap.mjs: turns a strategy name and the body of one Go function into the
// strategy realm the Arena of Realms server deploys under a user's address.
//
//   import { wrap } from "./tools/wrap.mjs";
//   const { path, files, bodyLine } = wrap({ name: "Copycat", slug: "copycat",
//     author: "g1...", body: "if len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]" });
//   // files: { "copycat.gno": "...", "gnomod.toml": "..." }; deploy them at path
//   // (gnokey maketx addpkg -pkgpath path -pkgdir <dir with files>), wait until
//   // the package answers vm/qfile, call its Enter, then arena Challenge(path).
//
// The body is the body of
//   func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move
// with C and D in scope (pd.C, pd.D). Line bodyLine of <slug>.gno is the
// body's first line, for mapping compiler errors back to the editor.
// No dependencies; Node 18+.

export const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
export const PD_PATH = `gno.land/p/${ADMIN}/pd`;
export const ARENA_PATH = `gno.land/r/${ADMIN}/arena`;
export const SECOND_PATH = `gno.land/r/${ADMIN}/second`;
export const LEGENDS_PATH = `gno.land/p/${ADMIN}/legends`;
export const ECOLEAGUE_PATH = `gno.land/r/${ADMIN}/ecoleague/v1`;
// the noisy world's league: the same matches with 1% of moves misread, five games per pair
export const NOISY_PATH = `gno.land/r/${ADMIN}/noisy/league`;
// season 2's two leagues (gno/r/<admin>/season2): a field of 45 live entries, room for 1,000
export const S2_LEAGUE_PATH = `gno.land/r/${ADMIN}/season2/league`;
export const S2_NOISY_PATH = `gno.land/r/${ADMIN}/season2/noisy`;
// the season a strategy realm enters: ECO_SEASON on the server (1 until season 2's realms are enabled), read at each
// call (with ECO_SEASON=auto the server sets it to 1 or 2 at boot, after this module is loaded)
export const envSeason = () => (globalThis.process && globalThis.process.env && +globalThis.process.env.ECO_SEASON) || 1;
export const SEASON = envSeason();
export const leaguePaths = (season = envSeason()) => (+season === 2 ? { clean: S2_LEAGUE_PATH, noisy: S2_NOISY_PATH } : { clean: ECOLEAGUE_PATH, noisy: NOISY_PATH });
export const MAX_BODY = 6000;

const KEYWORDS = new Set(("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var " +
  "realm cross crossing pd arena ecoleague noisy main init move enter").split(" "));
const ADDR_RE = /^g1[02-9ac-hj-np-z]{38}$/;
const SLUG_RE = /^[a-z][a-z0-9]{1,29}$/;

export class WrapError extends Error {
  constructor(field, message) { super(message); this.field = field; }
}

// normalizeBody accepts a pasted whole function: it drops a leading
// "func name(...) ... {" line and the last "}" that closes it.
// A pasted whole function whose parameters are not mine, theirs, r: name them, so the
// user is not told "undefined: op" about code that looks right.
// A whole pasted file: drop the package and import lines before "func move".
const HEADER = /^(?:\s*(?:\/\/[^\n]*|package\b[^\n]*|import\s*\([^)]*\)|import\b[^\n]*))+\s*/;
function stripHeader(s) {
  const h = HEADER.exec(s);
  if (!h || !/\b(package|import)\b/.test(h[0])) return s;
  const f = /^func\b/m.exec(s.slice(h[0].length));
  return f ? s.slice(h[0].length + f.index) : null;
}
export function paramMismatch(body) {
  if (typeof body !== "string") return null;
  const h = HEADER.exec(body.replace(/\r\n?/g, "\n"));
  if (h) {
    const paths = [...h[0].matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((p) => !/\/(pd|arena)$/.test(p));
    if (paths.length) return `imports are not allowed (${paths.join(", ")}): pd and arena are already imported; for randomness use r.Float64() or r.IntN(n), the generator the arena passes in`;
  }
  body = stripHeader(body.replace(/\r\n?/g, "\n"));
  if (body === null) return "paste only the move function or its body; pd and arena are already imported, and the arena adds the package line";
  const m = /^\s*func\b[^(\n]*\(([^)\n]*)\)/.exec(body);
  if (!m) return null;
  const names = m[1].split(",").map((p) => p.trim().split(/\s+/)[0]).filter(Boolean);
  const want = ["mine", "theirs", "r"];
  if (names.length === 3 && names.every((n, i) => n === want[i] || n === "_")) return null;
  return `your function's parameters are ${names.join(", ") || "empty"}; the arena calls move(mine, theirs []pd.Move, r *pd.Rand): rename them in your code, or paste only the body`;
}
export function normalizeBody(body) {
  if (typeof body !== "string") return body;
  const s = stripHeader(body.replace(/\r\n?/g, "\n"));
  if (s === null) return body;
  const m = /^\s*func\b[^\n]*\{[ \t]*\n/.exec(s);
  if (!m) return body;
  const rest = s.slice(m[0].length).replace(/\s+$/, "");
  if (!rest.endsWith("}")) return body;
  return rest.slice(0, -1).replace(/\s+$/, "");
}

// slugify proposes a package name from a strategy name.
export function slugify(name) {
  let s = String(name).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
  if (!/^[a-z]/.test(s)) s = "s" + s;
  s = s.slice(0, 30);
  if (s.length < 2 || KEYWORDS.has(s)) s = (s + "strategy").slice(0, 30);
  return s;
}

// checkBody makes sure the body stays inside the function: braces, parens and
// brackets balance and never close past the function's own brace, ignoring
// those inside strings, runes and comments.
export function checkBody(body) {
  if (typeof body !== "string" || body.trim() === "") throw new WrapError("body", "the function body is empty");
  if (Buffer.byteLength(body, "utf8") > MAX_BODY) throw new WrapError("body", `the function body is over ${MAX_BODY} bytes`);
  if (/[\u0000\u202a-\u202e\u2066-\u2069]/.test(body)) throw new WrapError("body", "the body contains a NUL or a bidirectional control character");
  // pd.Move is a number underneath, so "return 7" compiles; a move must be C or D.
  // Only move's own returns: blank out the bodies of function literals (helpers may return numbers).
  const own = (() => {
    let s = body;
    for (let at = s.search(/\bfunc\s*\(/); at >= 0; at = s.slice(at + 4).search(/\bfunc\s*\(/) < 0 ? -1 : at + 4 + s.slice(at + 4).search(/\bfunc\s*\(/)) {
      const open = s.indexOf("{", at);
      if (open < 0) break;
      let d = 0, k = open;
      for (; k < s.length; k++) { if (s[k] === "{") d++; else if (s[k] === "}" && --d === 0) break; }
      s = s.slice(0, open + 1) + s.slice(open + 1, k).replace(/[^\n]/g, " ") + s.slice(k);
    }
    return s;
  })();
  const numRet = own.split("\n").findIndex((l) => /\breturn\s+(?:[-+(]*\d|pd\.Move\s*\()/.test(l.replace(/\/\/.*$/, "")));
  if (numRet >= 0) throw new WrapError("body", `line ${numRet + 1}: return C or D; a move is cooperate (C) or defect (D), not a number`);
  const stack = [];
  const open = { "{": "}", "(": ")", "[": "]" };
  let line = 1;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\n") { line++; continue; }
    if (c === "/" && body[i + 1] === "/") { while (i < body.length && body[i] !== "\n") i++; i--; continue; }
    if (c === "/" && body[i + 1] === "*") {
      const end = body.indexOf("*/", i + 2);
      if (end < 0) throw new WrapError("body", `line ${line}: unterminated /* comment`);
      line += (body.slice(i, end).match(/\n/g) || []).length; i = end + 1; continue;
    }
    if (c === "`") {
      const end = body.indexOf("`", i + 1);
      if (end < 0) throw new WrapError("body", `line ${line}: unterminated raw string`);
      line += (body.slice(i, end).match(/\n/g) || []).length; i = end; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < body.length && body[j] !== c) { if (body[j] === "\\") j++; if (body[j] === "\n") break; j++; }
      if (j >= body.length || body[j] !== c) throw new WrapError("body", `line ${line}: unterminated ${c === '"' ? "string" : "rune"} literal`);
      i = j; continue;
    }
    if (open[c]) stack.push([open[c], line]);
    else if (c === "}" || c === ")" || c === "]") {
      const top = stack.pop();
      if (!top) throw new WrapError("body", `line ${line}: '${c}' closes past the end of the function`);
      if (top[0] !== c) throw new WrapError("body", `line ${line}: '${c}' does not match the bracket opened on line ${top[1]}`);
    }
  }
  if (stack.length) throw new WrapError("body", `line ${stack[stack.length - 1][1]}: bracket never closed`);
}

function checkName(name) {
  if (typeof name !== "string") throw new WrapError("name", "name must be a string");
  const n = name.trim();
  if (n.length < 1 || [...n].length > 48) throw new WrapError("name", "name must be 1 to 48 characters");
  if (/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(n)) throw new WrapError("name", "name contains a control character");
  if (n.isWellFormed && !n.isWellFormed()) throw new WrapError("name", "name is not valid Unicode");
  return n;
}

// wrap returns the package path and files of the strategy realm. With eco: true
// its Enter enters the ecology's league (ecoleague/v1) and the noisy world's
// league (noisy/league) instead of the arena and the open field; with season: 2,
// season 2's two leagues (season2/league, season2/noisy). The strategy code is
// the same.
export function wrap({ name, slug, author, body, eco = false, note = "", season = envSeason() }) {
  const lp = leaguePaths(season);
  const n = checkName(name);
  const s = slug == null || slug === "" ? slugify(n) : String(slug);
  if (!SLUG_RE.test(s) || KEYWORDS.has(s)) throw new WrapError("slug", "slug must be 2-30 lowercase letters and digits, starting with a letter, and not a Go keyword");
  if (!ADDR_RE.test(String(author))) throw new WrapError("author", "author must be a g1 address");
  checkBody(body);
  const path = `gno.land/r/${author}/${s}`;
  // A body that calls defections or cooperations gets a player that keeps
  // running counts; any other body gets the plain player, which costs less.
  const counts = /\b(defections|cooperations)\s*\(/.test(body.replace(/\/\/.*$/gm, ""));
  const head = [
    `// Package ${s} is ${JSON.stringify(n)}, a strategy for the Arena of Realms`,
    `// (Axelrod's 1980 Prisoner's Dilemma tournament, replayed on gno.land),`,
    `// written as one function.`,
    // note: one more comment line, from the server (the builder test mark, app/ours.mjs)
    ...(note ? [String(note).startsWith("// ") && !/[\r\n]/.test(note) ? String(note) : (() => { throw new WrapError("note", "note must be one comment line"); })()] : []),
    `package ${s}`,
    ``,
    `import (`,
    `\t"${PD_PATH}"`,
    ...(eco ? [+season === 2 ? `\tecoleague "${lp.clean}"` : `\t"${lp.clean}"`, `\tnoisy "${lp.noisy}"`] : [`\t"${ARENA_PATH}"`, `\t"${SECOND_PATH}"`]),
    `)`,
    ``,
    `// C and D are the two moves: cooperate and defect.`,
    `const (`,
    `\tC = pd.C`,
    `\tD = pd.D`,
    `)`,
    ``,
    `type strategy struct{}`,
    ``,
    `func (strategy) Name() string { return ${JSON.stringify(n)} }`,
    ``,
    `func (strategy) NewPlayer(turns int, seed uint64) pd.Player {`,
    `\treturn &player{r: pd.NewRand(seed)}`,
    `}`,
    ``,
    ...(counts ? [
      `// player plays one match. It keeps running counts of both histories, so`,
      `// defections and cooperations cost the same on move 200 as on move 1.`,
      `type player struct {`,
      `\tr                   *pd.Rand`,
      `\tmine, theirs        []pd.Move`,
      `\tseen, mineD, theirD int`,
      `}`,
      ``,
      `func (p *player) Move(mine, theirs []pd.Move) pd.Move {`,
      `\tfor ; p.seen < len(theirs); p.seen++ {`,
      `\t\tif mine[p.seen] == D {`,
      `\t\t\tp.mineD++`,
      `\t\t}`,
      `\t\tif theirs[p.seen] == D {`,
      `\t\t\tp.theirD++`,
      `\t\t}`,
      `\t}`,
      `\tp.mine, p.theirs = mine, theirs`,
      `\treturn checked(p.move(mine, theirs, p.r))`,
      `}`,
      ``,
      `// move returns the next move. mine and theirs are this match's moves so far,`,
      `// oldest first (read-only); r is this player's own seeded generator.`,
      `// defections(h) and cooperations(h) count the moves in mine or theirs.`,
      `func (p *player) move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {`,
      `\tdefections, cooperations := p.defections, p.cooperations`,
      `\t_, _ = defections, cooperations`,
    ] : [
      `// player plays one match.`,
      `type player struct {`,
      `\tr *pd.Rand`,
      `}`,
      ``,
      `func (p *player) Move(mine, theirs []pd.Move) pd.Move {`,
      `\treturn checked(p.move(mine, theirs, p.r))`,
      `}`,
      ``,
      `// move returns the next move. mine and theirs are this match's moves so far,`,
      `// oldest first (read-only); r is this player's own seeded generator.`,
      `func (p *player) move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {`,
    ]),
  ];
  const bodyLine = head.length + 1;
  const src = head.join("\n") + "\n" + body.replace(/\r\n?/g, "\n").replace(/\s+$/, "") + "\n}\n\n" + [
    ...(counts ? [
      `func (p *player) defections(h []pd.Move) int   { return p.count(h, D) }`,
      `func (p *player) cooperations(h []pd.Move) int { return p.count(h, C) }`,
      ``,
      `func (p *player) count(h []pd.Move, m pd.Move) int {`,
      `\tn := len(h)`,
      `\tif n > 0 && n == p.seen && &h[0] == &p.theirs[0] {`,
      `\t\tif m == D {`,
      `\t\t\treturn p.theirD`,
      `\t\t}`,
      `\t\treturn n - p.theirD`,
      `\t}`,
      `\tif n > 0 && n == p.seen && &h[0] == &p.mine[0] {`,
      `\t\tif m == D {`,
      `\t\t\treturn p.mineD`,
      `\t\t}`,
      `\t\treturn n - p.mineD`,
      `\t}`,
      `\treturn pd.Count(h, m) // a part of a history: count it`,
      `}`,
      ``,
    ] : []),
    `// checked stops the program if move returns anything but C or D, so a computed`,
    `// value never counts silently as a defection.`,
    `func checked(m pd.Move) pd.Move {`,
    `\tif m != C && m != D {`,
    `\t\tpanic("a move must be C or D")`,
    `\t}`,
    `\treturn m`,
    `}`,
    ``,
    ...(eco ? [
      ...(+season === 2 ? [`// Enter puts this strategy in the queues of season 2's two leagues, the clean`, `// one and the noisy world's. Anyone then calls each league's Play: it draws this`]
        : [`// Enter puts this strategy in the queue of the ecology's league and of the`, `// noisy world's league. Anyone then calls each league's Play: it draws this`]),
      `// program's seed, plays its matches, and each world's ecology lets it in at`,
      `// a 1% share. It returns the program's place in the clean league.`,
      `func Enter(cur realm) int {`,
      `\tnoisy.Enter(cross(cur), strategy{})`,
      `\treturn ecoleague.Enter(cross(cur), strategy{})`,
      `}`,
    ] : [
      `// Enter registers this strategy with the arena and with the open league. Then`,
      `// call the arena's Challenge with this package's path to play the 1980`,
      `// legends; after that it joins the open league and plays every program there.`,
      `func Enter(cur realm) int {`,
      `\ts := strategy{}`,
      `\tsecond.Enter(cross(cur), s)`,
      `\treturn arena.Enter(cross(cur), s)`,
      `}`,
    ]),
  ].join("\n") + "\n";
  return {
    path,
    slug: s,
    bodyLine,
    files: {
      [`${s}.gno`]: src,
      "gnomod.toml": `module = "${path}"\ngno = "0.9"\n`,
    },
  };
}
