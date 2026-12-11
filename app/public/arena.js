const MOCK = new URLSearchParams(location.search).has("mock");
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const short = (a) => a ? a.slice(0, 7) + "…" + a.slice(-4) : "";
async function api(p, opts) {
  if (MOCK && !opts) {
    const m = { "/api/board": "mock/board.json", "/api/matrix": "mock/matrix.json", "/api/config": null }[p.split("?")[0]] || (p.startsWith("/api/entrant") ? "mock/entrant.json" : null);
    if (m) return (await fetch(m)).json();
    if (p === "/api/config") return { gnoweb: "https://onyx.testnets.gno.land", pkg: "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena", repo: "", chain: "onyx-1" };
  }
  let r;
  try { r = await fetch(p, opts); }
  catch (e) {
    // A dropped connection: retry a read once; for a button, say what happened and what to do.
    if (!opts) { await new Promise((ok) => setTimeout(ok, 1200)); try { r = await fetch(p); } catch {} }
    if (!r) throw new Error("The connection to the server dropped before it answered (" + (e.message || "network error") + "). Check the connection and press the button again.");
  }
  const j = await r.json().catch(() => ({ error: "the server answered " + r.status }));
  if (!r.ok) throw new Error(j.error || "request failed");
  return j;
}
let CFG = {}, BOARD = null, QUOTA_LEFT = null;
const realmURL = (p) => (CFG.gnoweb || "") + "/" + p.replace(/^gno\.land\//, "");

// ---------- templates ----------
const TEMPLATES = [
  ["Tit for Tat", "// Cooperate first, then copy the opponent's last move.\nif len(theirs) == 0 {\n\treturn C\n}\nreturn theirs[len(theirs)-1]"],
  ["Tit for Two Tats", "// Forgive one defection; retaliate only after two in a row.\nn := len(theirs)\nif n >= 2 && theirs[n-1] == D && theirs[n-2] == D {\n\treturn D\n}\nreturn C"],
  ["Win-Stay Lose-Shift", "// Repeat the last move if both played the same, else switch.\nn := len(mine)\nif n == 0 {\n\treturn C\n}\nif mine[n-1] == theirs[n-1] {\n\treturn C\n}\nreturn D"],
  ["Generous Tit for Tat", "// Like Tit for Tat, but forgive a defection one time in ten.\nn := len(theirs)\nif n == 0 || theirs[n-1] == C {\n\treturn C\n}\nreturn pd.Choose(r, 0.1)"],
  ["Grudger", "// Cooperate until the opponent defects once, then defect forever.\nif defections(theirs) > 0 {\n\treturn D\n}\nreturn C"],
  ["Always Defect", "// Never cooperate.\nreturn D"],
];
const code = $("code"), gutter = $("gutter"), nameIn = $("name");
function lines() { const n = code.value.split("\n").length; gutter.textContent = Array.from({ length: Math.max(n, 12) }, (_, i) => i + 1).join("\n"); }
function clearStatus(...ids) { for (const id of ids) { const el = $(id); if (el) el.hidden = true; } }
function saveCode() { try { localStorage.setItem("arena:code", code.value); localStorage.setItem("arena:name", nameIn.value); } catch {} }
// The name that came with code the page put in the editor (a template, the sample, the AI writer):
// once the code is mostly replaced by hand, that name no longer describes it, so it is cleared.
let AUTO = null;
function setAuto(name, body) { AUTO = { name, keep: new Set(body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//"))) }; code.scrollTop = 0; gutter.scrollTop = 0; }
function dropStaleName() {
  if (!AUTO || !nameIn.value || nameIn.value !== AUTO.name || !AUTO.keep.size) return;
  const now = new Set(code.value.split("\n").map((l) => l.trim()));
  let kept = 0; for (const l of AUTO.keep) if (now.has(l)) kept++;
  if (kept / AUTO.keep.size < 0.5) { nameIn.value = ""; AUTO = null; }
}
code.addEventListener("input", () => { dropStaleName(); lines(); saveCode(); clearStatus("dryout", "error", "askout", "wprogress"); nameIn.placeholder = "My strategy"; for (const b of $("templates").children) b.setAttribute("aria-pressed", "false"); });
nameIn.addEventListener("input", saveCode);
code.addEventListener("scroll", () => { gutter.scrollTop = code.scrollTop; });
code.addEventListener("keydown", (e) => {
  if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); document.execCommand("insertText", false, "\t"); }
});
function useTemplate(i) {
  const [n, body] = TEMPLATES[i];
  code.value = body; nameIn.value = n === "Tit for Tat" ? "" : n; nameIn.placeholder = n; setAuto(nameIn.value, body); lines(); saveCode();
  clearStatus("dryout", "error", "askout", "progress");
  for (const [j, b] of [...$("templates").children].entries()) b.setAttribute("aria-pressed", String(j === i));
}
TEMPLATES.forEach(([n], i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.addEventListener("click", () => useTemplate(i)); $("templates").append(b); });
const saved = (() => { try { return localStorage.getItem("arena:code"); } catch { return null; } })();
if (saved && saved.trim()) { code.value = saved; nameIn.value = localStorage.getItem("arena:name") || ""; lines(); const k = TEMPLATES.findIndex(([, b]) => b === saved); nameIn.placeholder = k >= 0 ? TEMPLATES[k][0] : "My strategy"; if (k >= 0) for (const [j, b] of [...$("templates").children].entries()) b.setAttribute("aria-pressed", String(j === k)); }
else useTemplate(0);
let BUSY = false, SHOWN = null;
function note(msg) { const el = $("moves-note"); if (!el) return; el.textContent = msg; el.hidden = false; el.scrollIntoView({ block: "center" }); }
const SAMPLE = TEMPLATES[1][1].replace(/^\/\/.*\n/, "");
$("coupon-code").textContent = SAMPLE;
$("mail").addEventListener("click", () => {
  if (BUSY) return;
  const prev = { code: code.value, name: nameIn.value };
  code.value = SAMPLE; nameIn.value = "Tit for Two Tats (the sample program)"; setAuto(nameIn.value, SAMPLE); lines(); saveCode();
  if (prev.code.trim() && prev.code !== SAMPLE) { const n = $("moves-note"); n.innerHTML = 'The sample program replaced the code in the editor. <button type="button" class="linkbtn" id="restore">Put my code back</button>'; n.hidden = false; $("restore").onclick = () => { code.value = prev.code; nameIn.value = prev.name; lines(); saveCode(); n.hidden = true; }; }
  for (const [j, b] of [...$("templates").children].entries()) b.setAttribute("aria-pressed", String(j === 1));
  $("enter").scrollIntoView({ behavior: "smooth", block: "start" });
  $("form").requestSubmit();
});
function renderCoupon(b) {
  const sent = (b.challengers || []).filter((c) => c.name === "Tit for Two Tats (the sample program)").sort((x, y) => y.challengeHeight - x.challengeHeight || y.height - x.height);
  const el = $("coupon-status");
  if (!sent.length) { el.textContent = "Nobody has mailed it in on this chain yet."; return; }
  const last = sent[0], best = Math.min(...sent.map((c) => c.place));
  el.innerHTML = `Mailed in ${sent.length === 1 ? "once" : sent.length + " times"} on chain so far. The latest, block ${fmt(last.challengeHeight || last.height)}, placed <b>${ord(last.place)} of 16</b>${sent.length > 1 ? `; best ${ord(best)}` : ""}. <a href="#entry=${encodeURIComponent(last.path)}" data-show="${esc(last.path)}">See its moves</a>.`;
}

// ---------- standings ----------
const BY = { 1: "Anatol Rapoport", 2: "T. Nicolaus Tideman and Paula Chieruzzi", 3: "Rudy Nydegger", 4: "Bernard Grofman", 5: "Martin Shubik", 6: "William Stein and Amnon Rapoport", 7: "James W. Friedman", 8: "Morton Davis", 9: "Jim Graaskamp", 10: "Leslie Downing", 11: "Scott Feld", 12: "Johann Joss", 13: "Gordon Tullock", 14: "name withheld", 15: "the control, added by Axelrod" };
// Entries made by the builder while building (a block height set on the server) are marked as tests.
const isTest = (c) => !!(CFG.builderUntil && (c.challengeHeight || c.height) && (c.challengeHeight || c.height) <= CFG.builderUntil);
function renderStandings(b, mine) {
  const legends = [...b.legends].sort((x, y) => x.chainPlace - y.chainPlace);
  const all = [...legends.map((l) => l.avg), ...(b.challengers || []).map((c) => c.avg)];
  const lo = Math.floor(Math.min(...all) / 50) * 50, hi = Math.ceil(Math.max(...all) / 50) * 50 || 600;
  const pct = (v) => (100 * (v - lo) / (hi - lo)).toFixed(2);
  const bar = (v) => `<td class="bar"><i style="left:${pct(v)}%"></i></td>`;
  const ticks = []; for (let t = lo; t <= hi; t += 50) ticks.push(`<span style="left:${pct(t)}%">${t}</span>`);
  let h = `<thead><tr><th class="num">On chain</th><th>Program</th><th class="num">Axelrod 1980</th><th class="num">Average per match</th><th class="bar"><div class="axis">${ticks.join("")}</div></th><th class="realm">Realm</th></tr></thead><tbody>`;
  for (const l of legends) {
    const d = l.paperPlace - l.chainPlace;
    h += `<tr><td class="num place">${l.chainPlace}</td><td><span class="name">${esc(l.name)}</span><span class="who">${esc(BY[l.paperPlace] || "")}</span></td><td class="num">${ord(l.paperPlace)}<span class="moved ${d > 0 ? "up" : d < 0 ? "down" : ""}">${d > 0 ? "+" + d : d < 0 ? "−" + -d : "="}</span></td><td class="num">${fmt(l.avg, 1)}</td>${bar(l.avg)}<td class="realm"><a class="addr" href="${realmURL(l.path)}" title="${esc(l.path)}">${short(l.author)}</a></td></tr>`;
  }
  const ch = [...(b.challengers || [])].sort((x, y) => (x.place ?? 99) - (y.place ?? 99) || y.avg - x.avg);
  let rank = 0;
  if (ch.length) {
    h += `<tr class="split"><td colspan="6">Challengers (${ch.length}), ranked among themselves; the 1980 column is where each would have placed as the sixteenth entry${CFG.builderUntil ? `. Entries up to block ${fmt(CFG.builderUntil)} are the builder's own tests (made by hand and by test agents while building), marked "test"` : ""}</td></tr>`;
    const copies = new Map();
    for (const c of ch) copies.set(c.name, (copies.get(c.name) || 0) + 1);
    const shownNames = new Set();
    for (const c of ch.filter((c) => (mine && c.path === mine) || (!shownNames.has(c.name) && shownNames.add(c.name))).slice(0, 40)) {
      const you = mine && c.path === mine;
      const nCopies = copies.get(c.name) || 1;
      const fail = CFG.failed?.[c.path];
      h += `<tr class="challenger${you ? " you" : ""}"><td class="num place">${c.place ? ++rank : ""}</td><td><span class="name">${esc(c.name)}${you ? " (yours)" : ""}</span><span class="who">${isTest(c) ? '<b class="test">test</b> ' : ""}${nCopies > 1 && !you ? `entered ${nCopies} times, best shown; ` : ""}by <span class="addr">${short(c.author)}</span>, block ${fmt(c.height)}${fail ? ` · <a href="${fail.explorer}">its Challenge was refused by the Gno VM</a>` : ""}</span></td><td class="num">${c.place ? ord(c.place) + " of 16" : fail ? "refused" : "…"}</td><td class="num">${fmt(c.avg, 1)}</td>${bar(c.avg)}<td class="realm"><a class="addr" href="${realmURL(c.path)}" title="${esc(c.path)}">source</a> · <a href="#entry=${encodeURIComponent(c.path)}" data-show="${esc(c.path)}">moves</a></td></tr>`;
    }
  }
  $("standings").innerHTML = '<caption class="sr">Standings</caption>' + h + "</tbody>";
  const tft = b.legends.find((l) => l.paperPlace === 1);
  $("standings-cap").textContent = `The fifteen 1980 programs, ranked by their average score per 200-move match over ${fmt(b.classic?.played || 0)} matches played on chain between blocks ${fmt(b.classic?.startHeight || 0)} and ${fmt(b.classic?.doneHeight || 0)} (${b.reps || 5} repetitions of ${b.turns || 200} moves, self-play included), next to the place Axelrod published.${tft ? ` Tit for Tat, the 1980 winner, places ${ord(tft.chainPlace)} here.` : ""}`;
  $("live").innerHTML = `live on gno.land testnet Onyx, block ${fmt(b.height)} · ${b.legends.length} legends, ${(b.challengers || []).length} challenger entries of ${new Set((b.challengers || []).map((c) => c.name)).size} programs`;
}

// ---------- crosstable ----------
function renderCross(m) {
  const n = m.names.length, cell = 34, left = 190, top = 30, R = cell * 0.46;
  const W = left + n * cell + 8, H = top + n * cell + 6;
  const svg = $("cross");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
  let s = "";
  for (let j = 0; j < n; j++) s += `<text x="${left + j * cell + cell / 2}" y="${top - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="#554d42">${j + 1}</text>`;
  for (let i = 0; i < n; i++) {
    const y = top + i * cell + cell / 2;
    s += `<text x="${left - 12}" y="${y + 4}" text-anchor="end" font-size="12" fill="#1d1b17"><tspan font-weight="600" fill="#554d42">${i + 1}</tspan>  ${esc(m.names[i])}</text>`;
    if (i % 2 === 0) s += `<rect x="${left}" y="${top + i * cell}" width="${n * cell}" height="${cell}" fill="#ebe3d1" opacity="0.55"/>`;
    for (let j = 0; j < n; j++) {
      const v = m.avg[i][j], o = m.avg[j][i];
      const r = Math.max(1.2, R * Math.sqrt(Math.max(v, 0) / 1000));
      const col = v >= 540 && o >= 540 ? "#1f5f8b" : v - o >= 50 ? "#c8402a" : "#554d42";
      s += `<circle cx="${left + j * cell + cell / 2}" cy="${y}" r="${r.toFixed(2)}" fill="${col}"><title>${esc(m.names[i])} against ${esc(m.names[j])}: ${fmt(v, 1)} to ${fmt(o, 1)} per match</title></circle>`;
    }
  }
  svg.innerHTML = '<title id="cross-title">Average score of each row program against each column program</title>' + s;
}

// ---------- moves ----------
function strip(moves, theirs, len = 200) {
  const c = document.createElement("canvas"), w = 200, cellW = 3, rowH = 9, gap = 4;
  c.width = w * cellW; c.height = rowH * 2 + gap; c.className = "strip";
  c.setAttribute("role", "img");
  const g = c.getContext("2d");
  const draw = (s, y) => { for (let k = 0; k < s.length && k < w; k++) { g.fillStyle = s[k] === "C" ? "#1f5f8b" : "#c8402a"; g.fillRect(k * cellW, y, cellW - 0.6, rowH); } };
  draw(moves, 0); draw(theirs, rowH + gap);
  // moves after the match's unknown end were played but do not count: fade them and mark the end
  if (len < w) { g.fillStyle = "rgba(244,239,228,0.78)"; g.fillRect(len * cellW, 0, (w - len) * cellW, c.height); g.fillStyle = "#1d1b17"; g.fillRect(len * cellW - 1, 0, 2, c.height); }
  const cm = moves.slice(0, len), ct = theirs.slice(0, len);
  c.setAttribute("aria-label", `${len < w ? `the ${len} moves that counted` : "first 200 moves"}: ${(cm.match(/C/g) || []).length} cooperations against ${(ct.match(/C/g) || []).length}`);
  return c;
}
async function showEntrant(p, headline, keepHash = false) {
  let e;
  for (let k = 0; ; k++) {
    e = await api("/api/entrant?path=" + encodeURIComponent(p) + (k ? "&t=" + Date.now() : ""));
    if (!e || (!e.name && !e.path)) throw new Error(`No entry at ${p} on chain; the link may be mistyped.`);
    if (e.place || k >= 4) break;
    if (false) throw new Error(`No entry at ${p} on chain; the link may be mistyped.`);
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (!e.place) { const f = CFG.failed?.[p]; throw new Error(f ? `${e.name || "This entry"} has no place: its Challenge was refused by the Gno VM at block ${fmt(f.height)} (${f.error}).` : "the chain has not placed this entry yet; reload in a few seconds"); }
  SHOWN = e.path;
  if (headline === true) headline = `${e.name} would have placed ${ord(e.place)} of 16 in 1980.`;
  const box = $("moves"); box.innerHTML = "";
  const opps = e.opponents.filter((o) => !o.self);
  for (const o of opps) {
    const nm = document.createElement("div"); nm.className = "opp"; nm.innerHTML = `${esc(o.name)}<small>top: ${esc(e.name)}, bottom: ${esc(o.name)}</small>`;
    const sc = document.createElement("div"); sc.className = "sc"; sc.innerHTML = `<b>${fmt(o.mine, 1)}</b> to ${fmt(o.theirs, 1)}`;
    box.append(nm, strip(o.moves || "", o.theirMoves || ""), sc);
    const rule = document.createElement("div"); rule.className = "row-rule"; box.append(rule);
  }
  const won = opps.filter((o) => o.mine > o.theirs).length;
  $("moves-cap").innerHTML = `${headline ? "<span class=\"verdict\">" + esc(headline) + "</span> " : ""}<b>${esc(e.name)}</b> (${ord(e.place)} as the sixteenth entry, ${fmt(e.avg, 1)} per match) against each 1980 program: the first of five 200-move repetitions, one cell per move, <span style="color:var(--coop)">blue</span> to cooperate and <span style="color:var(--defect)">red</span> to defect; right, the average score per match over all five (${won} of ${opps.length} outscored). <a href="${realmURL(e.path)}">Its realm</a> · <a href="#entry=${encodeURIComponent(e.path)}">link to this result</a>.`;
  if (!keepHash && location.hash !== "#entry=" + encodeURIComponent(e.path)) history.pushState(null, "", "#entry=" + encodeURIComponent(e.path));
  $("fig-moves").hidden = false;
  return e;
}
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("[data-show]");
  if (!a) return;
  ev.preventDefault();
  showEntrant(a.dataset.show, true).then(() => $("fig-moves").scrollIntoView({ behavior: "smooth", block: "start" })).catch((e) => note(e.message));
});

// ---------- entering ----------
const LABELS = { check: "Type-check and dry run off chain", fund: "Fund your guest address", deploy: "Deploy your strategy as a realm", live: "Wait for Onyx to enable the new package", enter: "Your realm calls arena.Enter", play: "Play 80 matches on chain", league: "Play every program of the open league" };
// A wallet returns the hash in hex; GnoScan names transactions by the base64 form.
function txLink(h) {
  const b64 = /^[0-9a-f]{64}$/i.test(h) ? btoa(h.match(/../g).map((x) => String.fromCharCode(parseInt(x, 16))).join("")) : h;
  return `<a href="https://gnoscan.io/transactions/details?txhash=${encodeURIComponent(b64)}&chainId=${encodeURIComponent(CFG?.chain || "onyx-1")}" target="_blank" rel="noopener">tx ${esc(h.slice(0, 12))}…</a>`;
}
function renderJob(j, ol = $("progress")) {
  ol.hidden = false;
  ol.innerHTML = j.steps.map((s) => {
    const secs = Math.round(((s.t1 || Date.now()) - s.t0) / 1000);
    let sub = "";
    if (s.tx?.hash) sub = [s.tx.height && `block ${fmt(s.tx.height)}`, s.tx.gasUsed && `gas ${fmt(s.tx.gasUsed)}`, txLink(s.tx.hash)].filter(Boolean).join(" · ");
    if (s.key === "deploy" && s.path) sub += `<br>${esc(s.path)}`;
    if ((s.key === "fund" || s.key === "connect") && s.address) sub = "address " + esc(s.address);
    if (s.key.startsWith("write") && s.how) sub = `${esc(s.model)} · ${s.lines} lines · “${esc(s.how)}”`;
    if (s.key === "play" && j.result?.place) sub = (sub ? sub + "<br>" : "") + `<b>placed ${ord(j.result.place)} of 16</b> as the sixteenth entry of 1980, ${fmt(j.result.avg, 1)} per match. Next it plays every program of the <a href="#round">open league</a>.`;
    if (s.key === "league" && s.place) sub = (sub ? sub + "<br>" : "") + `<b>placed ${ord(s.place)} of ${s.of}</b> in the open league${s.per200 != null ? `, ${fmt(s.per200, 1)} points per 200 moves` : ""}. Every program entered after it plays it too.`;
    if (s.key.startsWith("check") && s.dry?.place) sub = `off-chain dry run: ${ord(s.dry.place)} as the sixteenth entry, ${fmt(s.dry.avg, 1)} per match`;
    if (s.error) sub = esc(s.error);
    return `<li class="${s.status}"><span class="lbl">${esc(s.label || LABELS[s.key] || s.key)}</span><span class="t">${s.status === "running" || s.status === "ok" ? secs + " s" : ""}</span>${sub ? `<span class="sub">${sub}</span>` : ""}</li>`;
  }).join("");
}
// Polls a run until it ends; a reload picks the same run up again (the server keeps it).
async function followJob(job, path) {
  try {
    for (;;) {
      const j = await api("/api/job?id=" + job);
      renderJob(j);
      if (j.done) {
        if (j.error) throw new Error(j.error);
        await refresh();
        loadRound().then(loadWall); // the new program's league place, its matches on the wall and in the pickers
        await showEntrant(path, true);
        $("fig-moves").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  } finally { localStorage.removeItem("arena:job"); }
}
$("share").addEventListener("click", async () => {
  const b = $("share"), url = location.origin + location.pathname + location.hash;
  try { await navigator.clipboard.writeText(url); b.textContent = "Link copied"; } catch { prompt("Copy this link:", url); }
  setTimeout(() => { b.textContent = "Copy the link to this result"; }, 2000);
});
$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if (BUSY) return;
  BUSY = true;
  const go = $("go"), err = $("error");
  clearStatus("error", "dryout", "askout", "progress");
  go.disabled = true; $("mail").disabled = true; $("dry").disabled = true; go.textContent = "Playing…";
  try {
    const { job, path } = await api("/api/enter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameIn.value || "My strategy", body: code.value }) });
    localStorage.setItem("arena:mine", path);
    localStorage.setItem("arena:job", JSON.stringify({ job, path, t: Date.now() }));
    await followJob(job, path);
  } catch (e) {
    err.textContent = e.message; err.hidden = false;
    err.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } finally {
    BUSY = false;
    go.disabled = false; $("mail").disabled = false; $("dry").disabled = false; go.textContent = go.dataset.label || "Deploy and play";
  }
});

// Sign with Adena: the same steps from the visitor's own wallet. The server only wraps
// and dry-runs the code under the wallet's address; the wallet signs every transaction.
const ALABELS = { connect: "Connect Adena on Onyx", check: "Type-check and dry run off chain, under your address", deploy: "Deploy your strategy as a realm (sign in Adena)", live: "Wait for Onyx to enable the new package", play: "arena.Enter and 80 matches on chain (sign in Adena)" };
$("adena-btn").addEventListener("click", async () => {
  if (BUSY) return;
  const err = $("error");
  clearStatus("error", "dryout", "askout");
  const w = window.adena;
  if (!w || typeof w.AddEstablish !== "function") {
    const near = $("dryout"); near.className = "dryout bad"; near.hidden = false;
    near.innerHTML = 'No Adena wallet in this browser. Install it from <a href="https://adena.app" target="_blank" rel="noopener">adena.app</a>, turn on Testnet Mode and pick Onyx, get testnet GNOT from the <a href="https://faucet.gno.land" target="_blank" rel="noopener">faucet</a>, then try again.' + (QUOTA_LEFT === 0 ? ' The free no-wallet entries are used up for today; dry runs still work.' : ' Or use Deploy and play, which needs no wallet.');
    return;
  }
  BUSY = true;
  const btn = $("adena-btn"), others = ["go", "mail", "dry"];
  btn.disabled = true; for (const o of others) $(o).disabled = true; btn.textContent = "Waiting for Adena…";
  const job = { steps: [] };
  const step = (key, patch) => { let s = job.steps.find((x) => x.key === key); if (!s) { s = { key, label: ALABELS[key], status: "running", t0: Date.now() }; job.steps.push(s); } Object.assign(s, patch); if (patch.status && patch.status !== "running") s.t1 = Date.now(); renderJob(job); };
  let cur = "connect";
  const sign = async (messages, memo) => {
    const r = await w.DoContract({ messages, memo, networkInfo: { chainId: CFG.chain, rpcUrl: CFG.rpc } });
    if (!r || r.status !== "success" || r.code !== 0) throw new Error("Adena: " + (r?.message || r?.type || "the transaction was not signed") + (r?.data?.deliverTx?.log ? " (" + r.data.deliverTx.log.split("\n")[0].slice(0, 300) + ")" : ""));
    const d = r.data || {};
    return { hash: d.hash, height: Number(d.height) || undefined, gasUsed: Number(d.deliverTx?.gas_used ?? d.deliverTx?.gasUsed) || undefined };
  };
  try {
    step("connect", {});
    const est = await w.AddEstablish("Arena of Realms");
    if (est && est.status === "failure" && est.type !== "ALREADY_CONNECTED") throw new Error("Adena: " + (est.message || "the connection was refused"));
    const acc = await w.GetAccount();
    const me = acc?.data?.address;
    if (!me) throw new Error("Adena did not share an account" + (acc?.message ? ": " + acc.message : ""));
    if (acc.data.chainId !== CFG.chain) {
      const sw = await w.SwitchNetwork(CFG.chain);
      if (!sw || sw.status !== "success") throw new Error(`Adena is on ${acc.data.chainId}, and switching to Onyx (${CFG.chain}) failed${sw?.message ? ": " + sw.message : ""}. Turn on Testnet Mode in Adena's network menu, pick Onyx, and try again.`);
    }
    step("connect", { status: "ok", address: me });
    cur = "check"; step("check", {});
    const wr = await api("/api/wrap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameIn.value || "My strategy", body: code.value, author: me }) });
    if (!wr.ok) throw new Error(wr.error + (wr.line ? ` (line ${wr.line})` : ""));
    step("check", { status: "ok", dry: wr.dry });
    cur = "deploy"; step("deploy", { path: wr.path });
    const t1 = await sign([{ type: "/vm.m_addpkg", value: { creator: me, send: "", max_deposit: "1000000ugnot", package: { name: wr.slug, path: wr.path, files: wr.files } } }], "Arena of Realms: deploy " + wr.name);
    step("deploy", { status: "ok", tx: t1 });
    cur = "live"; step("live", {});
    for (let i = 0; ; i++) {
      if ((await api("/api/live?path=" + encodeURIComponent(wr.path))).live) break;
      if (i > 300) throw new Error("Onyx has not enabled the package after 10 minutes; it may still be in the approvers' queue. Try Enter later from gnoweb.");
      await new Promise((r) => setTimeout(r, 2000));
    }
    step("live", { status: "ok" });
    cur = "play"; step("play", {});
    const enter = { type: "/vm.m_call", value: { caller: me, send: "", pkg_path: wr.path, func: "Enter", args: [], max_deposit: "" } };
    const play = { type: "/vm.m_call", value: { caller: me, send: "", pkg_path: CFG.pkg, func: "Challenge", args: [wr.path], max_deposit: "" } };
    let t2;
    if ((wr.dry?.gas?.chainEstimate || 0) < 2.6e9) t2 = await sign([enter, play], "Arena of Realms: enter and play " + wr.name);
    else { await sign([enter], "Arena of Realms: enter " + wr.name); t2 = await sign([play], "Arena of Realms: play " + wr.name); }
    step("play", { status: "ok", tx: t2 });
    localStorage.setItem("arena:mine", wr.path);
    await refresh();
    loadRound().then(loadWall);
    await showEntrant(wr.path, true);
    $("fig-moves").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    step(cur, { status: "failed", error: e.message });
    err.textContent = e.message; err.hidden = false;
    err.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } finally {
    BUSY = false;
    btn.disabled = false; for (const o of others) $(o).disabled = false; btn.textContent = btn.dataset.label || "Sign with Adena";
  }
});


$("ask").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const b = $("write"), out = $("askout"), ol = $("wprogress"), idea = $("idea").value.trim();
  if (b.disabled) return;
  out.hidden = true; out.className = "dryout"; clearStatus("dryout", "error");
  if (idea.length < 3) { out.hidden = false; out.className = "dryout bad"; out.textContent = "Describe the strategy in a few words first."; $("idea").focus(); return; }
  b.disabled = true; b.textContent = "Writing…"; ol.innerHTML = "";
  try {
    const { job } = await api("/api/write", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea }) });
    let j;
    for (;;) {
      j = await api("/api/job?id=" + job);
      renderJob(j, ol);
      if (j.done) break;
      await new Promise((r) => setTimeout(r, 700));
    }
    if (j.error) throw new Error(j.error);
    const res = j.result;
    code.value = res.body; nameIn.value = res.name; setAuto(res.name, res.body); lines(); saveCode();
    for (const t of $("templates").children) t.setAttribute("aria-pressed", "false");
    code.classList.remove("fresh"); void code.offsetWidth; code.classList.add("fresh");
    out.hidden = false;
    const tries = res.attempts > 1 ? ` on its ${ord(res.attempts)} try, after the dry run rejected the code before` : "";
    if (res.failed) {
      out.className = "dryout bad";
      out.textContent = /Gno VM refused/.test(res.failed) ? `${res.model} wrote “${res.name}” as asked, and the Gno virtual machine refused it in the dry run (the same VM the chain runs; Score Forger got the same refusal in a real transaction at block 1,677,700): ${res.failed}\nNo check in the arena did this; the code is in the editor below.` : `${res.model} wrote “${res.name}”${tries}, but the arena stopped it: ${res.failed}\nThe code is in the editor below; you can fix it by hand.`;
    } else {
      out.innerHTML = `<b>${esc(res.model)}</b> wrote <b>${esc(res.name)}</b> from your words${tries}.${res.earlier?.length ? ` The dry run said of the earlier code: “${esc(res.earlier.at(-1))}”. What the model changed: “${esc(res.how)}”` : ""} In one seeded run off chain it would place <b>${ord(res.dry.place)} of 16</b> with ${fmt(res.dry.avg, 1)} per match (on chain the seed comes from your realm's path, so the score can move a little). The code is in the editor below: read it, change it if you like, then deploy and play.`;
      if (res.differs && !/^(none|n\/a|nothing|no|-|—)?\.?$/i.test(res.differs.trim())) { out.className = "dryout warn"; out.innerHTML = `<b>Not exactly what you asked.</b> ${esc(res.differs)}<br>` + out.innerHTML; }
    }
  } catch (e) { out.hidden = false; out.className = "dryout bad"; out.textContent = e.message; }
  finally { b.disabled = false; b.textContent = "Write it"; }
});

// The dry run's result against each 1980 program, best first, so you can see why it placed where it did.
function oppTable(opps) {
  if (!Array.isArray(opps)) return "";
  opps = opps.filter((o) => o.paperPlace); // the 15 programs of 1980, not the match against itself
  if (!opps.length) return "";
  const rows = [...opps].sort((x, y) => (y.mine - y.theirs) - (x.mine - x.theirs)).map((o) => {
    const d = o.mine - o.theirs, cls = d > 0.5 ? "won" : d < -0.5 ? "lost" : "tied";
    return `<li class="${cls}"><span>${esc(o.name)}</span><b>${fmt(o.mine, 1)}</b> to ${fmt(o.theirs, 1)}</li>`;
  }).join("");
  const won = opps.filter((o) => o.mine - o.theirs > 0.5).length, lost = opps.filter((o) => o.mine - o.theirs < -0.5).length;
  return `<details class="opps"><summary>Against each 1980 program: outscored ${won}, tied ${opps.length - won - lost}, outscored by ${lost} (average per 200-move match, yours first)</summary><ol>${rows}</ol></details>`;
}
let DRYING = false;
$("dry").addEventListener("click", async () => {
  const b = $("dry"), out = $("dryout");
  if (b.disabled || BUSY || DRYING) return;
  if (!code.value.trim()) { out.hidden = false; out.className = "dryout bad"; out.textContent = "The function body is empty: write a strategy, pick one of the known strategies above, or describe one in plain words."; code.focus(); return; }
  DRYING = true;
  clearStatus("error", "askout", "progress");
  b.disabled = true; b.textContent = "Running…"; out.hidden = false; out.className = "dryout";
  const others = ["go", "mail", "adena-btn"].map($).filter(Boolean), was = others.map((x) => x.disabled);
  others.forEach((x) => { x.disabled = true; });
  out.textContent = "Type-checking and playing the 15 legends and the open league off chain, with the arena's own code…";
  const t0 = Date.now(), tick = setInterval(() => { if (!out.hidden && b.disabled) out.textContent = `Type-checking and playing the 15 legends and the open league off chain, with the arena's own code… ${Math.round((Date.now() - t0) / 1000)} s (a short strategy takes about 10 s; an endless loop is stopped within about a minute)`; }, 1000);
  try {
    const r = await api("/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nameIn.value || "My strategy", body: code.value }) });
    if (r.ok || r.stage === "gas") {
      const L = r.league, nPl = new Set((BOARD?.challengers || []).map((c) => c.name)).size, nFirst = new Set((BOARD?.challengers || []).filter((c) => c.place === 1).map((c) => c.name)).size;
      const lg = L ? ` In the open league as it stands now, against all ${L.of - 1} programs in it, it would place about <b>${ord(L.median)} of ${L.of}</b>${L.low === L.high ? "" : ` (${ord(L.low)} to ${ord(L.high)} in 8 of 10 draws of the unknown match lengths)`}, ${fmt(L.per200, 1)} points per 200 moves.` : "";
      out.innerHTML = `Off chain, in one seeded run, <b>${esc(nameIn.value || "this program")}</b> would place <b>${ord(r.place)} of 16</b> against the 1980 field, ${fmt(r.avg, 1)} per match.${lg} The on-chain Challenge would use about ${fmt(r.gas.chainEstimate / 1e9, 2)} billion gas of the 3 billion a transaction may use${r.gas.fits ? "" : ", so it cannot be played on chain"}. This was only a test: nothing went on chain. On chain the seed comes from your realm's path, so a program that uses chance can place differently.${r.place === 1 && nPl ? ` Beating the 1980 field is common (${nFirst} of the ${nPl} programs entered so far placed 1st of 16); the open league is the harder test.` : ""}` + oppTable(r.opponents);
    }
    else { out.className = "dryout bad"; out.textContent = (r.line && !/line \d/i.test(r.error || "") ? "Line " + r.line + ": " : "") + r.error; }
  } catch (e) { out.className = "dryout bad"; out.textContent = e.message; }
  finally { DRYING = false; clearInterval(tick); b.disabled = false; b.textContent = "Dry run only (free)"; others.forEach((x, i) => { x.disabled = was[i]; }); }
});

// ---------- thirty runs ----------
function renderSeeds(s) {
  const row = (label, runs) => `<div class="seedrow"><div class="seedname">${esc(label)}</div><div class="seedcells">${runs.map((r, i) =>
    `<span class="seedc p${Math.min(r.place, 3)}" title="Run ${i + 1}: ${ord(r.place)}, ${fmt(r.avg, 1)} per match">${r.place}</span>`).join("")}</div></div>`;
  const st = s.stats;
  $("seeds").innerHTML = row("Tit for Two Tats (the sample program)", s.tf2t) + row("Tit for Tat", s.tft) +
    `<p class="seedsum">The sample program placed 1st in <b>${s.tf2t.filter((r) => r.place === 1).length} of ${s.tf2t.length}</b> runs and 1st or 2nd in <b>${s.tf2t.filter((r) => r.place <= 2).length}</b>, never worse than ${ord(st.tf2tWorst)}. It averaged <b>${fmt(st.tf2tMean, 1)}</b> per match against ${fmt(st.tftMean, 1)} for Tit for Tat: <b>+${fmt(st.diff, 1)}</b> (95% interval ${fmt(st.ci[0], 1)} to ${fmt(st.ci[1], 1)}).</p>`;
}

// ---------- recheck ----------
$("recheck").addEventListener("click", async () => {
  const mine = localStorage.getItem("arena:mine");
  const placed = (q) => q && BOARD?.challengers?.some((c) => c.path === q && c.place);
  const p = placed(SHOWN) ? SHOWN : placed(mine) ? mine : latest()?.path;
  const out = $("recheck-out");
  out.textContent = "running Simulate(" + p + ") as a free query…";
  try { const r = await api("/api/recheck?path=" + encodeURIComponent(p)); out.textContent = `${r.simulate} (${fmt(r.ms)} ms, no transaction)`; }
  catch (e) { out.textContent = e.message; }
});

// ---------- boot ----------
const latest = () => [...(BOARD?.challengers || [])].sort((x, y) => (y.challengeHeight || y.height) - (x.challengeHeight || x.height))[0];
async function refresh() {
  BOARD = await api("/api/board");
  renderStandings(BOARD, localStorage.getItem("arena:mine"));
  renderCoupon(BOARD);
  $("recheck").hidden = !(BOARD.challengers || []).length;
  api("/api/quota").then((q) => { QUOTA_LEFT = q.open ? (q.perVisitor ? q.mineLeft : q.left) : 0; const el = $("quota"); el.hidden = false; el.textContent = !q.open ? "Free no-wallet entries are paused right now; dry runs and Sign with Adena still work." : q.perVisitor ? `You have ${q.mineLeft} of ${q.perVisitor} free no-wallet entries left today (UTC; ${q.left} of ${q.daily} left for all visitors). Dry runs and Sign with Adena have no daily limit.` : `${q.left} of ${q.daily} free no-wallet entries left today (UTC); dry runs and Sign with Adena have no daily limit.`; }).catch(() => {});
}
(async () => {
  try {
    CFG = await api("/api/config");
    await refresh();
    const links = [`<a href="${realmURL(CFG.pkg)}">The arena realm on gnoweb</a>`];
    if (CFG.repo) links.push(`<a href="${CFG.repo}">source code and tests on GitHub</a>`);
    $("links").innerHTML = links.join(", ") + ".";
    $("foot").innerHTML = `Arena of Realms, by Touko Ursin, for the Gnome Tavern hackathon. Chain ${esc(CFG.chain || "onyx-1")}, arena <span class="addr">${esc(CFG.pkg || "")}</span>. MIT licence.`;
    renderCross(await api("/api/matrix"));
    api("/api/seeds").then(renderSeeds).catch(() => { $("fig-seeds").hidden = true; });
    loadRound().then(loadWall);
    const pending = (() => { try { return JSON.parse(localStorage.getItem("arena:job") || "null"); } catch { return null; } })();
    if (pending && Date.now() - pending.t < 30 * 60_000) {
      BUSY = true; $("go").disabled = true; $("mail").disabled = true; $("dry").disabled = true; $("go").textContent = "Playing…";
      $("enter").scrollIntoView({ block: "start" });
      followJob(pending.job, pending.path).catch((e) => { const err = $("error"); err.textContent = e.message; err.hidden = false; })
        .finally(() => { BUSY = false; $("go").disabled = false; $("mail").disabled = false; $("dry").disabled = false; $("go").textContent = $("go").dataset.label || "Deploy and play"; });
      return;
    }
    const mine = localStorage.getItem("arena:mine");
    const linked = /^#entry=(.+)$/.exec(location.hash);
    // by default Figure 2 shows your own entry, else the latest entry that is not one of the builder's tests, else the latest mailed sample program
    const sample = (BOARD.challengers || []).filter((c) => c.place && c.name === "Tit for Two Tats (the sample program)").sort((x, y) => (y.challengeHeight || y.height) - (x.challengeHeight || x.height))[0];
    const real = (BOARD.challengers || []).filter((c) => c.place && !isTest(c)).sort((x, y) => (y.challengeHeight || y.height) - (x.challengeHeight || x.height))[0];
    const fallback = (mine && BOARD.challengers?.some((c) => c.path === mine)) ? mine : real?.path || sample?.path || latest()?.path;
    const pick = linked ? decodeURIComponent(linked[1]) : fallback;
    if (pick) await showEntrant(pick, true, !linked).then(() => { if (linked) $("fig-moves").scrollIntoView({ block: "start" }); }).catch(async (e) => {
      if (!linked) return;
      note(`The link points to ${pick}, which is not an entry on chain (${e.message}). Figure 2 shows another entry instead.`);
      if (fallback && fallback !== pick) await showEntrant(fallback, true, true).catch(() => {});
    });
  } catch (e) {
    $("live").textContent = "could not read the chain: " + e.message;
  }
})();

// ---------- the open league ----------
let FIELD = [], ROUND = null;
const fieldName = (id) => (FIELD.find((f) => f.id === id) || {}).name || id;
async function loadRound() {
  let r;
  try { r = await api("/api/round"); } catch (e) { $("round-status").textContent = "Could not read the open league: " + e.message; return; }
  FIELD = r.field || []; ROUND = r.league;
  $("round-realm").href = realmURL(r.pkg);
  const mine = localStorage.getItem("arena:mine");
  const entrants = FIELD.filter((f) => !f.legend);
  const L = ROUND || { field: [], programs: 0, matches: 0 };
  const live = L.field.filter((f) => !f.out), n = live.length;
  let st = `${n} programs in the open league, ${fmt(L.matches)} matches played on chain. `;
  if (L.joining) st += `${L.joining.name} is joining now: ${L.joining.left} ${L.joining.left === 1 ? "match" : "matches"} left.`;
  else if (r.pending) st += `${r.pending} new ${r.pending === 1 ? "program waits" : "programs wait"} to join; ${r.playing ? "the chain is playing them now" : "they join within minutes"}.`;
  else st += "A new program joins after its arena challenge, at the next call to the league's Play (this site sends one within two minutes), and plays everyone in it.";
  $("round-status").textContent = st;
  // A reason to come back: every program that joins plays yours, so your place moves while you are away.
  try {
    const seen = JSON.parse(localStorage.getItem("arena:seen") || "null"), me = mine && live.find((f) => f.id === mine);
    const waits = mine && !me && FIELD.some((f) => f.id === mine && f.ready);
    let msg = "";
    if (me && seen && seen.id === mine && seen.of && seen.of < n) msg = `Since your last visit ${n - seen.of} ${n - seen.of === 1 ? "program has" : "programs have"} joined the league and played yours: ${me.name} now places ${ord(me.place)} of ${n} (${ord(seen.place)} of ${seen.of} before).`;
    else if (me && !(seen && seen.id === mine)) msg = `${me.name} has played every program of the open league on chain and places ${ord(me.place)} of ${n}. Every program entered after it plays it too, so its place can move.`;
    else if (waits) msg = `Your program joins the open league within a few minutes and plays every program in it. Come back to see where it placed.`;
    if (msg) { const el = $("since"); el.innerHTML = esc(msg) + (me ? ` <a href="#vs=${encodeURIComponent(mine)}" data-vs="${esc(mine)}">Replay its matches</a>.` : ""); el.hidden = false; }
    if (me) localStorage.setItem("arena:seen", JSON.stringify({ id: mine, of: n, place: me.place }));
  } catch {}
  if (!n) { $("fig-round").hidden = true; }
  else {
    $("fig-round").hidden = false;
    let h = '<caption class="sr">Open league standings</caption><thead><tr><th class="num">Place</th><th>Program</th><th class="num">Per 200 moves</th><th class="realm">Match</th></tr></thead><tbody>';
    for (const m of L.field) {
      const you = mine && m.id === mine;
      const bc = m.author && BOARD?.challengers?.find((c) => c.path === m.id);
      const who = m.author ? `${bc && isTest(bc) ? '<b class="test">test</b> ' : ""}by <span class="addr">${short(m.author)}</span>` : "a program of 1980";
      h += `<tr class="${m.author ? "challenger" : ""}${you ? " you" : ""}"><td class="num place">${m.out ? "out" : m.place}</td><td><span class="name">${esc(m.name)}${you ? " (yours)" : ""}</span><span class="who">${who}</span></td><td class="num">${m.moves ? fmt((m.score * 200) / m.moves, 1) : "—"}</td><td class="realm">${m.author ? `<a href="${realmURL(m.id)}">source</a> · ` : ""}<a href="#vs=${encodeURIComponent(m.id)}" data-vs="${esc(m.id)}">play it</a></td></tr>`;
    }
    $("round-table").innerHTML = h + "</tbody>";
    $("round-cap").innerHTML = `The open league now: ${n} programs, ${fmt(L.matches)} matches, each ending at an unknown move between ${L.minLen || 100} and ${L.maxLen || 199} drawn from the block where the newer program of the pair joined. Places go by points per counted move, shown per 200 moves; each program also plays itself once. <a href="${realmURL(r.pkg)}">The league on gnoweb</a>.`;
  }
  const dupN = new Map(); for (const f of FIELD) dupN.set(f.name + f.author, (dupN.get(f.name + f.author) || 0) + 1);
  const opts = FIELD.filter((f) => f.ready).map((f) => `<option value="${esc(f.id)}">${esc(f.name)}${f.legend ? " (1980)" : " · " + short(f.author)}${!f.legend && dupN.get(f.name + f.author) > 1 ? " · …" + esc(f.id.slice(-4)) : ""}</option>`).join("");
  $("h2h-a").innerHTML = opts; $("h2h-b").innerHTML = opts;
  const vs = /^#vs=([^,]+)(?:,(.+))?$/.exec(location.hash);
  const ready = new Set(FIELD.filter((f) => f.ready).map((f) => f.id));
  const latestEntry = [...entrants].filter((f) => f.ready).sort((x, y) => y.height - x.height)[0];
  const a = vs && ready.has(decodeURIComponent(vs[1])) ? decodeURIComponent(vs[1]) : mine && ready.has(mine) ? mine : latestEntry ? latestEntry.id : "1980/tft";
  const b = vs && vs[2] && ready.has(decodeURIComponent(vs[2])) ? decodeURIComponent(vs[2]) : rival(a);
  $("h2h-a").value = a; $("h2h-b").value = b;
  if (vs) {
    const bad = [vs[1], vs[2]].filter(Boolean).map(decodeURIComponent).filter((id) => !ready.has(id));
    await playH2H(); $("fig-h2h").scrollIntoView({ block: "start" });
    if (bad.length) $("h2h-cap").textContent = `The link named ${bad.join(" and ")}, which is not a program of the league (mistyped, or not yet played in), so this is ${$("h2h-a").selectedOptions[0]?.textContent} against ${$("h2h-b").selectedOptions[0]?.textContent} instead.`;
  }
}
// ---------- the wall: every match of the league, all at once ----------
let WALL = null, wallT = 0, wallRaf = 0;
const WALL_COLS = () => (innerWidth < 700 ? 1 : 3);
function wallGeom() {
  const c = $("wall-c"), w = c.parentElement.clientWidth, cols = WALL_COLS(), gap = 14;
  const colW = (w - gap * (cols - 1)) / cols, rowH = 9, rows = Math.ceil(WALL.matches.length / cols);
  return { c, w, cols, gap, colW, rowH, rows, h: rows * rowH };
}
function drawWall(upto) {
  if (!WALL) return;
  const g = wallGeom(), dpr = devicePixelRatio || 1, c = g.c;
  if (c.width !== Math.round(g.w * dpr) || c.height !== Math.round(g.h * dpr)) { c.width = Math.round(g.w * dpr); c.height = Math.round(g.h * dpr); c.style.height = g.h + "px"; }
  const x = c.getContext("2d"), cs = getComputedStyle(document.documentElement);
  const col = { C: cs.getPropertyValue("--coop").trim() || "#2b5d9a", D: cs.getPropertyValue("--defect").trim() || "#c0392b" };
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, g.w, g.h);
  const cw = g.colW / 200;
  WALL.matches.forEach((m, i) => {
    const cx = (i % g.cols) * (g.colW + g.gap), cy = Math.floor(i / g.cols) * g.rowH;
    for (const [row, mv] of [[0, m.am], [1, m.bm]]) {
      let run = "", start = 0;
      const n = Math.min(upto, mv.length);
      for (let k = 0; k <= n; k++) {
        const ch = k < n ? mv[k] : "";
        if (ch !== run) { if (run) { x.fillStyle = col[run]; x.fillRect(cx + start * cw, cy + row * 3.5, (k - start) * cw, 3); } run = ch; start = k; }
      }
    }
    const end = m.len || 200;
    if (end < Math.min(upto, 200)) { x.fillStyle = "rgba(244,239,228,0.8)"; x.fillRect(cx + end * cw, cy, (Math.min(upto, 200) - end) * cw, 7); }
  });
}
function playWall() {
  cancelAnimationFrame(wallRaf);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { drawWall(200); return; }
  const t0 = performance.now(), dur = 4000;
  const tick = (t) => { const k = Math.min(200, Math.ceil(((t - t0) / dur) * 200)); drawWall(k); if (k < 200) wallRaf = requestAnimationFrame(tick); };
  wallRaf = requestAnimationFrame(tick);
}
async function loadWall() {
  try { WALL = await api("/api/wall"); } catch { return; }
  if (!WALL || !WALL.matches?.length) return;
  $("fig-wall").hidden = false;
  const moves = WALL.matches.reduce((s, m) => s + (m.len || 200), 0);
  $("wall-cap").innerHTML = `All ${fmt(WALL.matches.length)} matches of the open league, played at once: ${fmt(moves)} counted moves for each side. Each strip is one match, the first program on top, ${'<span style="color:var(--coop)">blue</span>'} to cooperate and ${'<span style="color:var(--defect)">red</span>'} to defect, best-placed programs first; the faded end of a strip is the moves after that match\'s unknown end, played but not counted. Each one was replayed in the league realm's free read-only query (${"<code>Match</code>"})${WALL.agrees ? ", and every program's points add up to its score in Figure 5" : ""}. Point at a strip to see who played; click it to replay that match below.`;
  drawWall(0);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); playWall(); $("wall-replay").hidden = false; } }, { threshold: 0.35 });
  io.observe($("wall-c"));
}
function wallHit(ev) {
  if (!WALL) return null;
  const g = wallGeom(), r = g.c.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
  const col = Math.floor(px / (g.colW + g.gap)), row = Math.floor(py / g.rowH);
  if (col < 0 || col >= g.cols || px - col * (g.colW + g.gap) > g.colW) return null;
  return WALL.matches[row * g.cols + col] || null;
}
$("wall-c").addEventListener("mousemove", (ev) => {
  const m = wallHit(ev), tip = $("wall-tip");
  if (!m) { tip.hidden = true; return; }
  tip.hidden = false; tip.textContent = `${fieldName(m.a)} ${m.as} · ${fieldName(m.b)} ${m.bs}`;
  const r = $("wall").getBoundingClientRect(); tip.style.left = Math.min(ev.clientX - r.left + 12, r.width - 260) + "px"; tip.style.top = (ev.clientY - r.top + 14) + "px";
});
$("wall-c").addEventListener("mouseleave", () => { $("wall-tip").hidden = true; });
$("wall-c").addEventListener("click", (ev) => {
  const m = wallHit(ev); if (!m) return;
  $("h2h-a").value = m.a; $("h2h-b").value = m.b;
  playH2H().then(() => $("fig-h2h").scrollIntoView({ behavior: "smooth", block: "start" }));
});
$("wall-replay").addEventListener("click", playWall);
addEventListener("resize", () => { if (WALL) drawWall(200); });

// the opponent a "play it" link picks: the league's leader, or the runner-up when it is the leader
function rival(id) {
  const ranked = ROUND && ROUND.field ? [...ROUND.field].filter((f) => f.place).sort((x, y) => x.place - y.place).map((f) => f.id) : [];
  return ranked.find((x) => x !== id) || (id === "1980/steinrapoport" ? "1980/tft" : "1980/steinrapoport");
}
async function playH2H() {
  const a = $("h2h-a").value, b = $("h2h-b").value, out = $("h2h-out"), go = $("h2h-go");
  go.disabled = true; go.textContent = "Playing…";
  try {
    const m = await api(`/api/match?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
    out.innerHTML = ""; out.hidden = false;
    const nm = document.createElement("div"); nm.className = "opp"; nm.innerHTML = `${esc(m.aName)} v ${esc(m.bName)}<small>top: ${esc(m.aName)}, bottom: ${esc(m.bName)}</small>`;
    const sc = document.createElement("div"); sc.className = "sc"; sc.innerHTML = `<b>${m.aScore}</b> to ${m.bScore}`;
    out.append(nm, strip(m.aMoves, m.bMoves, m.len || 200), sc);
    const winner = m.aScore === m.bScore ? "a draw" : (m.aScore > m.bScore ? m.aName : m.bName) + " wins";
    $("h2h-cap").innerHTML = `<span class="verdict">${esc(m.aName)} ${m.aScore}, ${esc(m.bName)} ${m.bScore}: ${esc(winner)}.</span> ${m.league ? `This match ended after move ${m.len}, a length drawn from block ${fmt(m.height)} that neither program could see, and the faded moves after it were played but do not count.` : "One 200-move match: at least one of the two has not joined the league yet."} One cell per move, <span style="color:var(--coop)">blue</span> to cooperate and <span style="color:var(--defect)">red</span> to defect, ${m.league ? "replayed exactly as the chain played it in the league" : "with a seed from the two programs' paths"}. Played by the chain in a free read-only query (<code>Match</code>), no transaction and no account. Send the link to a friend and their program plays yours.`;
    { const h = "#vs=" + encodeURIComponent(a) + "," + encodeURIComponent(b); if (location.hash !== h) history.pushState(null, "", h); }
    $("h2h-share").hidden = false;
  } catch (e) { out.hidden = false; out.textContent = e.message; }
  finally { go.disabled = false; go.textContent = "Play the match (free)"; }
}
$("h2h").addEventListener("submit", (ev) => { ev.preventDefault(); playH2H(); });
$("h2h-share").addEventListener("click", async () => {
  const b = $("h2h-share"), url = location.origin + location.pathname + location.hash;
  try { await navigator.clipboard.writeText(url); b.textContent = "Link copied"; } catch { prompt("Copy this link:", url); }
  setTimeout(() => { b.textContent = "Copy the link to this match"; }, 2000);
});
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("[data-vs]");
  if (!a) return;
  ev.preventDefault();
  const mine = localStorage.getItem("arena:mine");
  $("h2h-a").value = a.dataset.vs;
  const other = mine && mine !== a.dataset.vs && FIELD.some((f) => f.id === mine && f.ready) ? mine : rival(a.dataset.vs);
  $("h2h-b").value = other;
  playH2H().then(() => $("fig-h2h").scrollIntoView({ behavior: "smooth", block: "start" }));
});

// Back and Forward walk through the results and matches this visit opened.
addEventListener("popstate", () => {
  const e = /^#entry=(.+)$/.exec(location.hash), v = /^#vs=([^,]+),(.+)$/.exec(location.hash);
  if (e) showEntrant(decodeURIComponent(e[1]), true, true).then(() => $("fig-moves").scrollIntoView({ block: "start" })).catch((x) => note(`The link points to ${decodeURIComponent(e[1])}, which is not an entry on chain (${x.message}). Figure 2 still shows the entry before it.`));
  else if (v) { $("h2h-a").value = decodeURIComponent(v[1]); $("h2h-b").value = decodeURIComponent(v[2]); playH2H().then(() => $("fig-h2h").scrollIntoView({ block: "start" })); }
});
// With Adena in this browser, signing from your own wallet is the main button.
function adenaFirst() {
  if (!window.adena || typeof window.adena.AddEstablish !== "function") return;
  const a = $("adena-btn"), g = $("go");
  if (!a.classList.contains("ghost")) return;
  a.classList.remove("ghost"); g.classList.add("ghost"); g.textContent = g.dataset.label = "Deploy without a wallet";
  a.textContent = a.dataset.label = "Sign with Adena and play"; g.parentElement.insertBefore(a, g);
}
addEventListener("load", () => { adenaFirst(); setTimeout(adenaFirst, 800); });
