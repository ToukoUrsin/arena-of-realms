// rules.js: a rule builder that needs no AI. A rule is a small record (first move; what counts as a provocation:
// the opponent's last 1 to 3 moves all defections; how long to retaliate; how often to defect while retaliating and
// otherwise; defect on move 200), turned into Gno from one template, so the code always does what the sentence says.
// infer() fits such a rule to a game the visitor played.
export const DEFAULT = { first: "C", k: 1, n: 1, onD: 100, onC: 0, last: false };
export const FOREVER = 0; // n: retaliate for the rest of the match (only with k = 1: defections(theirs) is a running count)

export function norm(s) {
  const o = { ...DEFAULT, ...s };
  o.first = o.first === "D" ? "D" : "C";
  o.k = [1, 2, 3].includes(+o.k) ? +o.k : 1;
  o.n = [FOREVER, 1, 2, 3, 5].includes(+o.n) ? +o.n : 1;
  if (o.n === FOREVER) o.k = 1;
  const pct = (x) => Math.max(0, Math.min(100, Math.round(+x / 10) * 10 || 0));
  o.onD = pct(o.onD); o.onC = pct(o.onC); o.last = !!o.last;
  return o;
}
const special = (s) => {
  const key = [s.first, s.k, s.n, s.onD, s.onC, s.last ? 1 : 0].join(",");
  return ({ "C,1,1,100,0,0": "Tit for Tat", "C,1,0,100,0,0": "Grudger", "C,2,1,100,0,0": "Tit for Two Tats", "C,1,1,90,0,0": "Generous Tit for Tat",
    "C,1,1,0,0,0": "Always Cooperate", "D,1,1,100,100,0": "Always Defect" })[key] || null;
};
const how = (p, what) => (p === 100 ? "defect" : p === 0 ? "cooperate" : "defect " + p + "% of the time at random");

export function sentence(s0) {
  const s = norm(s0);
  if (s.onD === 0 && s.onC === 0) return (s.first === "C" ? "Always cooperate" : "Defect on the first move, then always cooperate") + (s.last ? ", except defect on move 200." : ".");
  if (s.onD === 100 && s.onC === 100) return (s.first === "D" ? "Always defect." : "Cooperate on the first move, then always defect.");
  const prov = s.k === 1 ? "the opponent defects" : "the opponent defects " + s.k + " times in a row";
  const len = s.n === FOREVER ? "for the rest of the match" : s.n === 1 ? "on the next move" : "for the next " + s.n + " moves";
  return (s.first === "C" ? "Cooperate" : "Defect") + " on the first move. When " + prov + ", " + how(s.onD) + " " + len + ". Otherwise " + how(s.onC) + "." + (s.last ? " Defect on move 200." : "");
}

export function name(s0) {
  const s = norm(s0), sp = special(s);
  if (sp) return "My " + sp;
  if (s.onD === 0 && s.onC === 0) return "My Cooperator";
  if (s.onD === 100 && s.onC === 100) return "My Defector";
  const words = [s.first === "C" ? "Nice" : "Wary"];
  if (s.k > 1) words.push(s.k + "-Strike");
  if (s.onD < 100 && s.onD > 0) words.push(s.onD + "%");
  words.push(s.onD === 0 ? "Forgiver" : s.n === FOREVER ? "Grudger" : s.n > 1 ? s.n + "-Move Avenger" : "Retaliator");
  if (s.onC > 0) words.push(s.onC === 100 ? "Bully" : "Prober");
  if (s.last) words.push("Closer");
  return words.join(" ").slice(0, 40).trim();
}

const mv = (p) => (p === 100 ? "D" : p === 0 ? "C" : "pd.Choose(r, " + ((100 - p) / 100).toFixed(1) + ")");

export function gno(s0) {
  const s = norm(s0);
  const L = ["// " + sentence(s) + " (rule builder)", "n := len(theirs)", "if n == 0 {", "\treturn " + s.first, "}"];
  if (s.last) L.push("// move 200 is the last move of a 200-move match; league matches end earlier, at a move no program knows", "if n == 199 {", "\treturn D", "}");
  if (s.onD === s.onC) { L.push("return " + mv(s.onC)); return L.join("\n"); }
  if (s.n === FOREVER) L.push("if defections(theirs) > 0 {", "\treturn " + mv(s.onD), "}");
  else if (s.n === 1) {
    const cond = Array.from({ length: s.k }, (_, i) => "theirs[n-" + (i + 1) + "] == D").join(" && ");
    L.push("if n >= " + s.k + " && " + cond + " {", "\treturn " + mv(s.onD), "}");
  } else {
    const cond = Array.from({ length: s.k }, (_, i) => "theirs[t" + (i ? "-" + i : "") + "] == D").join(" && ");
    L.push("// retaliate when one of the opponent's last " + s.n + " moves ended " + (s.k === 1 ? "a defection" : s.k + " defections in a row"),
      "for j := 1; j <= " + s.n + " && j <= n; j++ {", "\tt := n - j", "\tif t >= " + (s.k - 1) + " && " + cond + " {", "\t\treturn " + mv(s.onD), "\t}", "}");
  }
  L.push("return " + mv(s.onC));
  return L.join("\n");
}

// would the rule retaliate on move t (0-based), given the opponent's moves before it
function punishes(s, theirs, t) {
  if (s.n === FOREVER) return theirs.slice(0, t).includes("D");
  for (let j = 1; j <= s.n && j <= t; j++) { const u = t - j; if (u >= s.k - 1 && theirs.slice(u - s.k + 1, u + 1).every((x) => x === "D")) return true; }
  return false;
}

// the rule that fits a game best: first move as played; provocation, length and the two rates fitted to the moves
export function infer(mine, theirs) {
  const notes = [], n = mine.length;
  if (!n) return { spec: norm(DEFAULT), notes };
  if (!mine.includes("C")) return { spec: norm({ first: "D", onD: 100, onC: 100 }), notes };
  if (!mine.includes("D")) return theirs.includes("D") ? { spec: norm({ first: "C", onD: 0, onC: 0 }), notes } : { spec: norm(DEFAULT), notes: ["You always cooperated and so did the opponent, so whether you would hit back is a guess: the rule hits back once (Tit for Tat). Change it below if you would not."] };
  const cands = [];
  for (const k of [1, 2, 3]) for (const nn of [1, 2, 3, 5, FOREVER]) { if (nn === FOREVER && k > 1) continue; cands.push({ k, n: nn, cost: (k - 1) + (nn === 1 ? 0 : nn === FOREVER ? 1 : nn - 1) }); }
  const rate = (o) => { const q = o.D / o.n; return q >= 0.8 ? 100 : q <= 0.2 ? 0 : Math.round(q * 10) * 10; };
  // each candidate gets its own two rates; it scores the moves it expects to match (a 70% rate matches a D with 0.7),
  // less one move for each step of complexity, so a longer rule must explain more than it costs
  let best = null;
  for (const c of cands) {
    const P = { D: 0, n: 0 }, Q = { D: 0, n: 0 }, pun = [];
    for (let t = 1; t < n; t++) { const p = punishes(c, theirs, t); pun.push(p); const o = p ? P : Q; o.n++; if (mine[t] === "D") o.D++; }
    c.onD = P.n ? rate(P) : 100; c.onC = Q.n ? rate(Q) : 0; c.P = P.n; c.Q = Q.n;
    let e = 1;
    for (let t = 1; t < n; t++) { const d = (pun[t - 1] ? c.onD : c.onC) / 100; e += mine[t] === "D" ? d : 1 - d; }
    c.expect = e; c.score = e - c.cost;
    if (!best || c.score > best.score + 1e-9) best = c;
  }
  const onD = best.onD, onC = best.onC;
  if (!best.P) notes.push("The opponent never gave the rule a reason to hit back, so how it hits back is a guess: change it below if you would play otherwise.");
  if (!best.Q) notes.push("Every move after the first was a reply to a defection, so the rule cooperates otherwise on a guess.");
  notes.push("On average this rule plays the same move as you on " + Math.round((100 * best.expect) / n) + "% of your moves.");
  return { spec: norm({ first: mine[0], k: best.k, n: best.n, onD, onC }), notes };
}
