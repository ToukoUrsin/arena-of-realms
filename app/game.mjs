// game.mjs: "Play it yourself" (/api/eco/game/*). A visitor plays the prisoner's dilemma, move by move,
// against a program of the population: one of the fifteen programs of 1980 or an entry from the chain.
// The program runs as the native forecast runs it (tools/native): its own Gno source, as the chain holds
// it, compiled as Go together with pd, the 1980 programs and Gno's math libraries, and tools/native/zzgame.go,
// which asks it for its move with the histories the league would give it. One binary per program, built once
// (about 0.5 s of processor time) and kept; each move is one short run of it, sandboxed like the dry run.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { nativeStrat, compileArgs, SAMPLE } from "../tools/native/native.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ZZGAME = path.join(HERE, "../tools/native/zzgame.go");
const PATH_RE = /^gno\.land\/r\/g1[02-9ac-hj-np-z]{38}(?:\/[a-z0-9_]+){1,4}$/;
const LEGEND_RE = /^1980\/([a-z]{2,30})$/;
export const LEGEND_SLUGS = ["tft", "tidemanchieruzzi", "nydegger", "grofman", "shubik", "steinrapoport", "grudger", "davis", "graaskamp", "downing", "feld", "joss", "tullock", "anonymous", "random"];
export const LEGEND_NAMES = ["Tit for Tat", "Tideman and Chieruzzi", "Nydegger", "Grofman", "Shubik", "Stein and Rapoport", "Grudger (Friedman)", "Davis", "Graaskamp", "Downing", "Feld", "Joss", "Tullock", "Anonymous", "Random"];
const MAX_ROUNDS = 40;

// the program's realm file: the .gno file that declares its strategy and Enter
export function strategyFile(files) {
  for (const [f, src] of Object.entries(files)) if (f.endsWith(".gno") && !f.endsWith("_test.gno") && /\ntype strategy struct/.test(src) && /\nfunc Enter\(cur realm\)/.test(src)) return src;
  return null;
}
// its name and the first comment line of its move function (the writer starts every body with one, in plain words)
export function describe(src) {
  const name = (/func \(strategy\) Name\(\) string \{\s*return "((?:[^"\\]|\\.)*)"/.exec(src) || [])[1];
  const m = /\nfunc \(\w+ \*?\w+\) move\([^)]*\) pd\.Move \{\n((?:[ \t]*\/\/[^\n]*\n)+)/.exec(src);
  const rule = m ? m[1].split("\n").map((l) => l.replace(/^\s*\/\/\s?/, "").trim()).filter(Boolean).join(" ") : "";
  return { name: name ? JSON.parse('"' + name + '"') : "", rule: rule.slice(0, 280) };
}

// h: { abci, bad, body, clientIp, live: () => the GET /api/eco/live answer }
export function gameApi(h) {
  const NATIVE = process.env.ECODRY_NATIVE || "";
  const ready = () => !!NATIVE && fs.existsSync(path.join(NATIVE, "importcfg"));
  const DIR = path.join(os.tmpdir(), "eco-game");
  const SANDBOX = fs.existsSync("/usr/bin/bwrap") && process.env.DRYRUN_NO_SANDBOX !== "1";
  const BAKED = new URL("../ref/eco-state/src/", import.meta.url).pathname;
  fs.mkdirSync(DIR, { recursive: true });

  function run(cmd, args, { cwd, input, timeoutMs = 4000, write = false }) {
    return new Promise((resolve) => {
      let c = cmd, a = args;
      if (SANDBOX) {
        c = "/usr/bin/bwrap";
        a = ["--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp", ...(NATIVE.startsWith("/tmp") ? ["--ro-bind", NATIVE, NATIVE] : []), write ? "--bind" : "--ro-bind", cwd, cwd,
          "--unshare-all", "--die-with-parent", "--new-session", "--chdir", cwd, cmd, ...args];
      }
      const p = spawn(c, a, { cwd, env: { PATH: "/usr/bin:/bin", GOMAXPROCS: "1", HOME: cwd, TMPDIR: cwd }, stdio: [input != null ? "pipe" : "ignore", "pipe", "pipe"] });
      if (input != null) p.stdin.end(input);
      let out = "", err = "", killed = false;
      p.stdout.on("data", (d) => { if (out.length < 200_000) out += d; });
      p.stderr.on("data", (d) => { if (err.length < 20_000) err += d; });
      const t = setTimeout(() => { killed = true; p.kill("SIGKILL"); }, timeoutMs);
      p.on("close", (code) => { clearTimeout(t); resolve({ code, out, err, killed }); });
      p.on("error", (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e.message), killed }); });
    });
  }

  // one build at a time (the machine has one shared processor)
  let buildChain = Promise.resolve();
  const bins = new Map(); // key -> Promise<binary path>
  function build(key, progGo) {
    if (bins.has(key)) return bins.get(key);
    const p = (buildChain = buildChain.catch(() => {}).then(async () => {
      const dir = path.join(DIR, key), bin = path.join(dir, "fc");
      if (fs.existsSync(bin)) return bin;
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(ZZGAME, path.join(dir, "zzgame.go"));
      fs.writeFileSync(path.join(dir, "prog.go"), progGo);
      for (const a of compileArgs(NATIVE, dir, ["zzgame.go", "prog.go"])) {
        const r = await run(a[0], a.slice(1), { cwd: dir, timeoutMs: 60_000, write: true });
        if (r.code !== 0) throw Object.assign(new Error("this program does not build as Go: " + (r.err || r.out).trim().split("\n")[0].replace(/^.*?prog\.go:/, "line ").slice(0, 200)), { code: 422 });
      }
      return bin;
    }));
    bins.set(key, p);
    p.catch(() => bins.delete(key));
    return p;
  }
  const legendsBin = () => build("legends", nativeStrat(SAMPLE));

  // an entry's source, from the copy baked into the image or from the chain (vm/qfile); realms never change
  const srcs = new Map();
  async function entrySource(p) {
    if (srcs.has(p)) return srcs.get(p);
    // a rule table's slot realm (app/tables.mjs): the program is its table's own code
    const ts = h.tableSource ? await h.tableSource(p) : null;
    if (ts) { srcs.set(p, ts); return ts; }
    const files = {};
    const baked = path.join(BAKED, p.replace(/^gno\.land\//, ""));
    if (fs.existsSync(baked)) for (const f of fs.readdirSync(baked)) if (f.endsWith(".gno")) files[f] = fs.readFileSync(path.join(baked, f), "utf8");
    if (!Object.keys(files).length) {
      const list = (await h.abci("vm/qfile", p)).split("\n").map((s) => s.trim()).filter((f) => /^[\w.-]+\.gno$/.test(f) && !f.endsWith("_test.gno"));
      for (const f of list) files[f] = await h.abci("vm/qfile", p + "/" + f);
    }
    const src = strategyFile(files);
    if (!src) throw Object.assign(new Error(p + " is not a league entry made from a move function"), { code: 422 });
    srcs.set(p, src);
    return src;
  }
  // the binary and the program number in it for a program id
  async function program(id) {
    const lm = LEGEND_RE.exec(id);
    if (lm) {
      const k = LEGEND_SLUGS.indexOf(lm[1]);
      if (k < 0) throw h.bad("no 1980 program " + id);
      return { bin: await legendsBin(), k, name: LEGEND_NAMES[k] };
    }
    if (!PATH_RE.test(id)) throw h.bad("an opponent is 1980/<name> or an entry's realm path");
    const src = await entrySource(id);
    // the native forecast runs these on GnoVM instead (tools/ecodry): Go and Gno differ there
    if (/\bmap\s*\[/.test(src) || /\bcap\s*\(/.test(src)) throw Object.assign(new Error("this program uses a map or cap(), which only the GnoVM runs exactly; pick another opponent"), { code: 422 });
    const key = "e" + crypto.createHash("sha256").update(src).digest("hex").slice(0, 24);
    return { bin: await build(key, nativeStrat(src)), k: -1, name: describe(src).name || id.split("/").pop(), src };
  }
  // the player's seed, from the game's random id: the same game id always gives the same program moves
  const seedOf = (g) => BigInt("0x" + crypto.createHash("sha256").update("game|" + g).digest("hex").slice(0, 16)).toString();
  async function exec(bin, line) {
    const r = await run(bin, [], { cwd: path.dirname(bin), input: line + "\n", timeoutMs: 4000 });
    let o = null;
    try { o = JSON.parse(r.out.trim().split("\n").pop()); } catch {}
    if (o && o.crash) throw Object.assign(new Error("the program crashed in round " + o.round + ": " + o.crash + ". On chain the league would bench it."), { code: 422 });
    if (r.killed) throw Object.assign(new Error("the program did not answer within 4 s"), { code: 503 });
    if (r.code !== 0 || !o) throw new Error("the game binary failed: " + (r.err || r.out).trim().slice(0, 200));
    return o;
  }

  // a visitor makes at most 900 game calls an hour (a game of 20 rounds is 21)
  const calls = new Map();
  function limit(req) {
    const ip = h.clientIp(req), now = Date.now(), c = calls.get(ip);
    if (!c || now - c.t > 3_600_000) { calls.set(ip, { t: now, n: 1 }); return; }
    if (++c.n > 900) throw Object.assign(new Error("that is a lot of moves from your network this hour; try again in " + Math.ceil((3_600_000 - (now - c.t)) / 60_000) + " min"), { code: 429 });
  }
  setInterval(() => { const now = Date.now(); for (const [k, c] of calls) if (now - c.t > 3_600_000) calls.delete(k); }, 600_000).unref();
  const moves = (s, what) => { if (typeof s !== "string" || !/^[CD]{1,40}$/.test(s)) throw h.bad(what + " is 1 to " + MAX_ROUNDS + " moves, each C or D"); return s; };
  const gameId = (g) => { if (typeof g !== "string" || !/^[0-9a-f]{8,32}$/.test(g)) throw h.bad("game is 8 to 32 hex digits"); return g; };

  // who can be played: the leader of each world and the entries alive in it, then the fifteen programs of 1980
  let oppC = null;
  async function opponents() {
    if (oppC && Date.now() - oppC.t < 60_000) return oppC.v;
    const lv = await h.live().catch(() => null);
    const out = [], seen = new Set();
    const add = (x) => { if (!seen.has(x.id)) { seen.add(x.id); out.push(x); } };
    const alive = (w) => (lv?.[w]?.programs || []).filter((p) => p.extinctGen < 0 && +p.share > 0);
    const nz = alive("noisy"), cl = alive("clean");
    const pc = (f) => (f * 100 >= 10 ? (f * 100).toFixed(1) : (f * 100).toFixed(2)) + "%";
    const gen = (w) => +(lv?.[w]?.gen) || null, g = (n) => Number(n).toLocaleString("en-US");
    // where a program stands in one world, with the generation it was read at: "holds 73.2% of the noisy world at generation 36,000"
    const standing = (w, id) => {
      const p = (lv?.[w]?.programs || []).find((x) => x.id === id), at = gen(w) ? " at generation " + g(gen(w)) : "";
      if (!p) return "is not in the " + w + " world";
      return p.extinctGen >= 0 ? "died out in the " + w + " world at generation " + g(p.extinctGen) : "holds " + pc(+p.share) + " of the " + w + " world" + at;
    };
    const both = (w, id, lead) => { const o = w === "noisy" ? "clean" : "noisy", s = standing(o, id); return (lead ? "leads the shared " + w + " population: it " : "") + standing(w, id) + "; " + (/^is not/.test(s) ? "it " + s : "in the " + o + " world it " + s.replace(/ (in|of) the (clean|noisy) world/, "")); };
    // note: short, for the selector (its world and generation are in the group's label); detail: both worlds, for the line under it
    for (const p of nz.filter((p) => !p.legend).slice(0, 3)) add({ id: p.id, name: p.name, legend: false, note: (p === nz[0] ? "leads the noisy world, " : "noisy world, ") + pc(+p.share), detail: both("noisy", p.id, p === nz[0]), world: "noisy", gen: gen("noisy"), share: +p.share });
    for (const p of cl.filter((p) => !p.legend).slice(0, 3)) add({ id: p.id, name: p.name, legend: false, note: "clean world, " + pc(+p.share), detail: both("clean", p.id, false), world: "clean", gen: gen("clean"), share: +p.share });
    LEGEND_SLUGS.forEach((s, k) => {
      const c = (lv?.clean?.programs || []).find((p) => p.id === "1980/" + s);
      add({ id: "1980/" + s, name: LEGEND_NAMES[k], legend: true, note: c ? (c.extinctGen >= 0 ? "extinct in the clean world" : "clean world, " + pc(+c.share)) : "", detail: "one of the fifteen programs of 1980; it " + both("clean", "1980/" + s, false), world: "clean", gen: gen("clean"), share: c ? +c.share : 0 });
    });
    // the default opponent: Tit for Tat, the winner of 1980 (the others stay in the list)
    const v = { ready: ready(), default: out.some((x) => x.id === "1980/tft") ? "1980/tft" : out[0]?.id || "1980/tft", opponents: out, gens: { clean: gen("clean"), noisy: gen("noisy") }, height: lv?.height || null };
    oppC = { t: Date.now(), v };
    return v;
  }
  // build the default opponents' binaries some time after a boot, so the first visitor does not wait for them
  if (ready() && process.env.ECO_GAME_WARM !== "off") setTimeout(async () => { try { await legendsBin(); const o = await opponents(); for (const x of o.opponents.filter((x) => !x.legend).slice(0, 2)) await program(x.id).catch(() => {}); } catch {} }, 20_000).unref?.();

  const handlers = {
    "GET /api/eco/game/opponents": async () => opponents(),
    // a program's name and the plain-words first line of its code (the program page and its card)
    "GET /api/eco/describe": async (req, res, url) => {
      const id = url.searchParams.get("id") || "";
      const lm = LEGEND_RE.exec(id);
      if (lm) return { id, name: LEGEND_NAMES[LEGEND_SLUGS.indexOf(lm[1])] || id, rule: "", legend: true };
      if (!PATH_RE.test(id)) throw h.bad("bad program id");
      return { id, ...describe(await entrySource(id)) };
    },
    // body: { opp, game, mine }: the program's moves for rounds 1..len(mine); its move in round t sees only mine[0..t-1]
    "POST /api/eco/game/move": async (req) => {
      limit(req);
      const b = await h.body(req);
      if (!ready()) throw Object.assign(new Error("this server has no native build of the programs"), { code: 503 });
      const g = gameId(b.game), mine = moves(b.mine, "mine");
      const p = await program(String(b.opp || ""));
      const o = await exec(p.bin, "play " + p.k + " " + seedOf(g + "|" + b.opp) + " " + mine);
      return { opp: b.opp, name: p.name, moves: o.moves };
    },
    // body: { game, mine, theirs }: in how many rounds each 1980 program would have made the visitor's move
    "POST /api/eco/game/like": async (req) => {
      limit(req);
      const b = await h.body(req);
      if (!ready()) throw Object.assign(new Error("this server has no native build of the programs"), { code: 503 });
      const g = gameId(b.game), mine = moves(b.mine, "mine"), theirs = moves(b.theirs, "theirs");
      if (mine.length !== theirs.length) throw h.bad("mine and theirs differ in length");
      const o = await exec(await legendsBin(), "like " + seedOf(g + "|like") + " " + mine + " " + theirs);
      return { rounds: mine.length, like: o.like.map((x) => ({ id: "1980/" + x.slug, name: LEGEND_NAMES[x.k], agree: x.agree })) };
    },
  };
  return {
    handlers,
    // for the program card (app/card.mjs): an entry's name and the plain-words first line of its code
    // an entry's strategy file (app/ours.mjs reads the builder test mark in it)
    source: entrySource,
    // the AI writer's probe check (app/server.mjs writeJob): for each probe, the program's next move after the opponent
    // played p.theirs (C/D string, maybe empty), the program having answered each of those moves itself, as in a match.
    // Run under two seeds: a move that differs between them (a random rule) is null, as is a probe that crashes.
    // null when this server has no native build or the program uses what only GnoVM runs exactly (map, cap).
    // seqs (optional): whole opponent move strings; out.plays holds the program's moves against each (null if seed-dependent).
    async probe(src, probes, seqs = []) {
      if (!ready() || /\bmap\s*\[/.test(src) || /\bcap\s*\(/.test(src)) return null;
      const key = "w" + crypto.createHash("sha256").update(src).digest("hex").slice(0, 24);
      try {
        const bin = await build(key, nativeStrat(src));
        const out = [];
        for (const p of probes) {
          const human = p.theirs + "C", t = p.theirs.length;
          try {
            const [a, b] = [await exec(bin, "play -1 1 " + human), await exec(bin, "play -1 2 " + human)];
            out.push(a.moves[t] === b.moves[t] ? a.moves[t] : null);
          } catch { out.push(null); }
        }
        out.plays = [];
        for (const s of seqs) {
          try {
            const [a, b] = [await exec(bin, "play -1 1 " + s), await exec(bin, "play -1 2 " + s)];
            const m = String(a.moves).slice(0, s.length), m2 = String(b.moves).slice(0, s.length);
            out.plays.push(m === m2 ? m : null);
          } catch { out.plays.push(null); }
        }
        return out;
      } finally { bins.delete(key); fs.rm(path.join(DIR, key), { recursive: true, force: true }, () => {}); }
    },
    // a program's moves against many opponent strings at once (app/tables.mjs learnTable): fn gets run(seqs, seed),
    // which returns the program's moves against each string; the binary is removed afterwards
    async withProgram(files, fn) {
      const src = typeof files === "string" ? files : strategyFile(files);
      if (!ready() || !src || /\bmap\s*\[/.test(src) || /\bcap\s*\(/.test(src)) return null;
      const key = "t" + crypto.createHash("sha256").update(src).digest("hex").slice(0, 24);
      try {
        const bin = await build(key, nativeStrat(src));
        return await fn(async (seqs, seed) => {
          const out = [];
          for (let i = 0; i < seqs.length; i += 40) out.push(...(await exec(bin, "many -1 " + seed + " " + seqs.slice(i, i + 40).map((s) => s || "-").join(","))).moves);
          return out;
        });
      } finally { bins.delete(key); fs.rm(path.join(DIR, key), { recursive: true, force: true }, () => {}); }
    },
    // the program's moves against mine in game g, as POST /api/eco/game/move plays them (app/daily.mjs scores games with it)
    async replay(opp, g, mine) {
      if (!ready()) throw Object.assign(new Error("this server has no native build of the programs"), { code: 503 });
      gameId(g); moves(mine, "mine");
      const p = await program(opp);
      const o = await exec(p.bin, "play " + p.k + " " + seedOf(g + "|" + opp) + " " + mine);
      return { name: p.name, moves: o.moves };
    },
    // whether this server can play a program (false for one that uses a map or cap(), or is not a program)
    async playable(id) {
      if (!ready()) throw Object.assign(new Error("this server has no native build of the programs"), { code: 503 });
      try { await program(id); return true; } catch (e) { if (e.code === 422 || e.code === 400) return false; throw e; }
    },
    describe: async (id) => (LEGEND_RE.test(id) ? { name: LEGEND_NAMES[LEGEND_SLUGS.indexOf(LEGEND_RE.exec(id)[1])] || id, rule: "" } : describe(await entrySource(id))),
  };
}
