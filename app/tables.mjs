// Rule tables: a program entered as data, not code, through a slot realm Onyx enabled ahead of time
// (gno/tables/ruletable1, deployed as gno.land/r/<table key>/ruletable1..N). They exist for the times when Onyx's code
// approvers are slow or stopped, so a new strategy realm cannot run. A table is a small finite-state machine: the
// program starts in state 0; each state holds the chance of cooperating in it (permille) and the next state after
// each pair of last moves (mine, theirs): CC, CD, DC, DD. Written as one string, 9 characters a state:
// Tit for Tat is "10000101,00000101".
//
// A table enters only when it is the program: either the program's code is a table's own code (tableBody below:
// the same lines the slot realm runs, with the table written in), or the program is deterministic and the table
// was learned from it and then made exactly the program's moves against every test sequence (learnTable).

export const MAX_STATES = 10;

// slotSource: a file of gno/tables/ruletable1 as slot n deploys it: package ruletable<n> for season 1, or for season 2
// s2table<n> entering season 2's two leagues (clean, noisy: their paths) instead of season 1's.
// gno/tables/s2table1 is this function's output for season 2, slot 1 (tools/tables-test.mjs checks; its filetest is
// gno/tests/s2_table_enter).
export function slotSource(src, n, { season = 1, admin, clean, noisy } = {}) {
  let s = src;
  if (+season === 2) {
    s = s.split('"gno.land/r/' + admin + '/ecoleague/v1"').join('"' + clean + '"').split('"gno.land/r/' + admin + '/noisy/league"').join('"' + noisy + '"')
      .replace(/ecoleague\/v1 and the noisy(\s*(?:\/\/ )?)world's noisy\/league/g, "season 2's two leagues, season2/league and$1season2/noisy")
      .replace(/the clean league ecoleague\/v1 and the noisy world's league/g, "season 2's clean league season2/league and its noisy world's league season2/noisy");
  }
  return s.replace(/\bruletable1\b/g, (+season === 2 ? "s2table" : "ruletable") + n);
}
// the slots as last read from the chain (app/eco.mjs readSlots): path -> { live, name, owner, replaces, table, entered }
export const slotInfo = new Map();
export const TABLE_RE = /^\d{4}[0-9]{4}(,\d{4}[0-9]{4})*$/;

// the slot realm's steps (next, then choose) inlined, line for line (gno/tables/ruletable1/ruletable1.gno;
// tools/tables-test.mjs checks). The realm's player keeps its state between moves instead of replaying the match,
// which makes the same moves (the realm's TestPlayerMatchesReplay) at a fraction of the gas.
export const INTERP = [
  "s := 0",
  "for i := 0; i < len(theirs) && i < len(mine); i++ {",
  "\tk := 0",
  "\tif mine[i] == D {",
  "\t\tk += 2",
  "\t}",
  "\tif theirs[i] == D {",
  "\t\tk++",
  "\t}",
  "\ts = int(t[9*s+4+k] - '0')",
  "}",
  "c := int(t[9*s]-'0')*1000 + int(t[9*s+1]-'0')*100 + int(t[9*s+2]-'0')*10 + int(t[9*s+3]-'0')",
  "if c >= 1000 {",
  "\treturn C",
  "}",
  "if c <= 0 {",
  "\treturn D",
  "}",
  "return pd.Choose(r, float64(c)/1000)",
];

export function checkTable(t) {
  if (typeof t !== "string" || !TABLE_RE.test(t)) return "a table is 9 characters a state, a comma between states";
  const n = (t.length + 1) / 9;
  if (n > MAX_STATES) return "at most " + MAX_STATES + " states";
  for (let s = 0; s < n; s++) {
    if (+t.slice(9 * s, 9 * s + 4) > 1000) return "state " + s + ": the chance of C is at most 1000 permille";
    for (let k = 4; k < 8; k++) if (+t[9 * s + k] >= n) return "state " + s + ": a next state must be one of the table's states";
  }
  return "";
}
const states = (t) => (t.length + 1) / 9;
const pOf = (t, s) => +t.slice(9 * s, 9 * s + 4);
const nextOf = (t, s, k) => +t[9 * s + 4 + k];
const pct = (p) => (p / 10).toFixed(p % 10 ? 1 : 0) + "%";

// the table in plain words, one sentence a state
export function readTable(t) {
  const n = states(t), out = [];
  const act = (p) => (p >= 1000 ? "cooperate" : p <= 0 ? "defect" : "cooperate " + pct(p) + " of the time, at random");
  for (let s = 0; s < n; s++) {
    const nx = [0, 1, 2, 3].map((k) => nextOf(t, s, k));
    const name = (x) => (x === s ? "stay" : "go to state " + x);
    let after;
    if (nx[0] === nx[2] && nx[1] === nx[3]) after = nx[0] === nx[1] ? (nx[0] === s ? "it stays there whatever happens" : "then it goes to state " + nx[0]) : "after the opponent cooperates " + name(nx[0]) + ", after the opponent defects " + name(nx[1]);
    else after = "after (mine, theirs) CC " + name(nx[0]) + ", CD " + name(nx[1]) + ", DC " + name(nx[2]) + ", DD " + name(nx[3]);
    out.push((s === 0 ? "State 0 (the first move): " : "State " + s + ": ") + act(pOf(t, s)) + "; " + after + ".");
  }
  return out;
}

// the program's code for a table: the slot realm's own lines with the table written in
export function tableBody(t, title) {
  const lines = readTable(t);
  return [
    "// " + (title || "A rule table") + ", as a rule table: a small finite-state machine.",
    ...lines.map((l) => "// " + l),
    "// The table: 9 characters a state, the chance of C in permille and the next state after CC, CD, DC, DD.",
    "t := " + JSON.stringify(t),
    ...INTERP,
  ].join("\n");
}
// the table in a program's code, if the code is exactly a table's code (comments aside)
export function tableFromBody(body) {
  const code = String(body).replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim() && !/^\s*\/\//.test(l));
  const m = /^t := "([0-9,]+)"$/.exec(code[0] || "");
  if (!m || checkTable(m[1])) return null;
  const want = INTERP;
  if (code.length !== want.length + 1) return null;
  for (let i = 0; i < want.length; i++) if (code[i + 1].trim() !== want[i].trim()) return null;
  return m[1];
}

// the table's moves against the opponent's moves, for a table whose every chance is 0 or 1000
export function playTable(t, theirs) {
  let s = 0, out = "";
  for (let i = 0; i < theirs.length; i++) {
    const p = pOf(t, s);
    if (p > 0 && p < 1000) return null;
    const m = p >= 1000 ? "C" : "D";
    out += m;
    s = nextOf(t, s, (m === "D" ? 2 : 0) + (theirs[i] === "D" ? 1 : 0));
  }
  return out;
}

// named rules as tables, exact
export const CLASSICS = {
  tft: { name: "Tit for Tat", table: "10000101,00000101" },
  gtft: { name: "Generous Tit for Tat", table: "10000101,01000101" },
  pavlov: { name: "Pavlov (win-stay, lose-shift)", table: "10000110,00000110" },
  grim: { name: "Grim Trigger", table: "10000101,00001111" },
  tf2t: { name: "Tit for Two Tats", table: "10000101,10000202,00000202" },
  allc: { name: "Always Cooperate", table: "10000000" },
  alld: { name: "Always Defect", table: "00000000" },
};
// the play-inferred rule of the game (app/public/app.js inferRule): first move, after C, after D, as chances of C
export function ruleTable(first, afterC, afterD) {
  const q = (x) => String(Math.max(0, Math.min(1000, Math.round(x * 1000)))).padStart(4, "0");
  return q(first) + "1212," + q(afterC) + "1212," + q(afterD) + "1212";
}

// the code the game page makes from a play-inferred rule (app/public/app.js bodyOfRule): the first move, then the
// answer to the opponent's last move, each C, D or pd.Choose(r, p). The table draws pd.Choose(r, p) exactly where
// that code does, so the two make the same moves under every seed.
export function ruleBodyTable(body) {
  const code = String(body).replace(/\r/g, "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).join(" ");
  const mv = "(C|D|pd\\.Choose\\(r, (?:0?\\.\\d+|1(?:\\.0+)?|0)\\))";
  const re = new RegExp("^if len\\(theirs\\) == 0 \\{ return (C|D) \\} if theirs\\[len\\(theirs\\)-1\\] == C \\{ return " + mv + " \\} return " + mv + "$");
  const m = re.exec(code);
  if (!m) return null;
  const p = (s) => (s === "C" ? 1 : s === "D" ? 0 : +/\(r, ([\d.]+)\)/.exec(s)[1]);
  const t = ruleTable(p(m[1]), p(m[2]), p(m[3]));
  return checkTable(t) ? null : t;
}

// A deterministic program as a table, learned from its moves. run(seqs, seed) returns the program's moves against
// each opponent string (moves[t] sees the opponent's first t moves). Histories are told apart by the program's
// moves after every continuation of up to DEPTH moves; the result must then make exactly the program's moves
// against every check sequence under two seeds, or it is refused.
const DEPTH = 3;
function prng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
export function checkSeqs(seed = 1, n = 60) {
  const r = prng(seed), out = ["C".repeat(199), "D".repeat(199), "CD".repeat(99) + "C", "DC".repeat(99) + "D", "CCD".repeat(66) + "C", "DDC".repeat(66) + "C", "C".repeat(20) + "D".repeat(179), "D".repeat(10) + "C".repeat(189)];
  for (let i = 0; i < n; i++) { const pd = [0.1, 0.3, 0.5, 0.7, 0.9][i % 5]; let s = ""; for (let j = 0; j < 199; j++) s += r() < pd ? "D" : "C"; out.push(s); }
  return out;
}
export async function learnTable(run) {
  const leaves = [];
  for (let i = 0; i < 1 << DEPTH; i++) leaves.push([...Array(DEPTH)].map((_, j) => ((i >> j) & 1 ? "D" : "C")).join(""));
  const sigs = new Map();
  async function sign(hs) {
    const want = hs.filter((h) => !sigs.has(h));
    if (!want.length) return;
    const seqs = want.flatMap((h) => leaves.map((l) => h + l + "C"));
    const [a, b] = await Promise.all([run(seqs, 1), run(seqs, 2)]);
    for (let i = 0; i < seqs.length; i++) if (a[i] !== b[i]) return Promise.reject(Object.assign(new Error("random"), { why: "random" }));
    want.forEach((h, i) => sigs.set(h, leaves.map((l, j) => a[i * leaves.length + j].slice(h.length)).join("|")));
  }
  const reps = [""];
  try {
    await sign([""]);
    const next = [];
    for (let s = 0; s < reps.length; s++) {
      await sign([reps[s] + "C", reps[s] + "D"]);
      const nx = [];
      for (const x of ["C", "D"]) {
        const sg = sigs.get(reps[s] + x);
        let k = reps.findIndex((r) => sigs.get(r) === sg);
        if (k < 0) { if (reps.length >= MAX_STATES) return { ok: false, why: "it needs more than " + MAX_STATES + " states" }; reps.push(reps[s] + x); k = reps.length - 1; }
        nx.push(k);
      }
      next.push(nx);
    }
    const t = reps.map((r, s) => (sigs.get(r)[0] === "C" ? "1000" : "0000") + next[s][0] + next[s][1] + next[s][0] + next[s][1]).join(",");
    const seqs = checkSeqs();
    const [a, b] = await Promise.all([run(seqs, 1), run(seqs, 2)]);
    for (let i = 0; i < seqs.length; i++) {
      if (a[i] !== b[i]) return { ok: false, why: "it is random" };
      if (playTable(t, seqs[i]) !== a[i]) return { ok: false, why: "no table of up to " + MAX_STATES + " states made its moves" };
    }
    return { ok: true, table: t, checked: seqs.length, moves: seqs.length * 199 };
  } catch (e) {
    if (e && e.why === "random") return { ok: false, why: "it is random" };
    throw e;
  }
}
