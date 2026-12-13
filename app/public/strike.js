// strike.js: the "Strike a lie" console (app/strike.mjs serves /api/strike*).
const $ = (id) => document.getElementById(id);
const sec = $("strike");
const qs = new URLSearchParams(location.search);
// a program page or a room opens as before: the strike console and the hero step aside (the game stays: "Play against it")
const deep = !!(qs.get("p") || qs.get("room"));
if (deep) { sec.hidden = true; $("intro-title").hidden = true; document.querySelector(".intro-lede").hidden = true; document.querySelector(".entry").classList.add("solo"); }
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const n = (x) => Number(x).toLocaleString("en");
const gnot = (u) => (u / 1e6).toLocaleString("en", { maximumFractionDigits: 3 }) + " GNOT";
const mgas = (g) => g >= 1e9 ? (g / 1e9).toLocaleString("en", { maximumFractionDigits: 2 }) + "B" : (g / 1e6).toLocaleString("en", { maximumFractionDigits: 1 }) + "M";
const pct = (g, cap) => (100 * g / cap).toLocaleString("en", { maximumFractionDigits: g / cap < 0.1 ? 2 : 1 }) + "%";
const short = (a) => a ? a.slice(0, 8) + "…" + a.slice(-4) : "";
const link = (href, text) => href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + "</a>" : esc(text);
const who = (kind, bounty) => kind === "ours" ? (bounty ? "our bounty bot" : "us (builder)") : kind === "guest" ? "a page test key" : "someone else";
let S = null, mine = null, busy = false;

async function api(path, body) {
  const r = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" } : { credentials: "same-origin" });
  const j = await r.json().catch(() => ({ error: "the server answered " + r.status }));
  if (!r.ok || j.error) throw new Error(j.error || "the server answered " + r.status);
  return j;
}

// where the wrong step goes
// where the wrong step goes: random, an interval the visitor types, or only the final hash
$("sc-where").addEventListener("change", () => { $("sc-iv").hidden = $("sc-where").value !== "pick"; if (!$("sc-iv").hidden) $("sc-iv").focus(); });
function fillWhere() { if (S && S.points) { $("sc-iv").max = String(S.points - 2); $("sc-iv").placeholder = "interval, 0 to " + (S.points - 2); } }

function full() { return S && S.gas && S.gas.hashchain ? S.gas.hashchain : null; }
// the gas of re-running a whole chain of steps hashes in one transaction: the fixed part of a Check plus the measured gas per hash
// the one number for a catch: numbers.json strike.catchGas (median on-chain strike of the current test lie)
const catchGas = () => (S && S.gas && S.gas.catchGas ? S.gas.catchGas.gasUsed : S && S.gas && S.gas.bound ? S.gas.bound.hashchain.heaviest : null);
const wholeGas = (steps) => { const g = full(); return g ? g.overhead + g.perHash * steps : null; };

function renderTally() {
  const t = S.tally;
  $("t-lies").textContent = n(t.lies);
  $("t-struck").textContent = n(t.struck);
  $("t-median").textContent = t.medianBlocksToStrike == null ? "–" : n(t.medianBlocksToStrike);
  $("t-addrs").textContent = n(t.strikers);
  const parts = [];
  if (t.strikersOurs) parts.push(n(t.strikersOurs) + " ours (builder tests, our backstop; " + n(t.strikesOurs) + " strikes)");
  if (t.strikersGuest) parts.push(n(t.strikersGuest) + " of the page's test keys (any browser; so far our own testing; " + n(t.strikesGuest) + " strikes)");
  parts.push(t.strikersOther ? n(t.strikersOther) + " other addresses (" + n(t.strikesOther) + " strikes)" : "none by any other address yet");
  const lb = t.liesBy || {}, by = (o, g, x) => [o ? n(o) + " ours" : "", g ? n(g) + " from the page's test keys (any browser; so far our own testing)" : "", x ? n(x) + " by other addresses" : "none by other addresses yet"].filter(Boolean).join(", ");
  const unread = t.strikersUnread ? " (" + n(t.strikersUnread) + " striking addresses not attributed yet: their transactions are still being read)" : "";
  $("sc-who").innerHTML = "Lies posted: " + by(lb.ours, lb.guest, lb.other) + ". Struck by: " + by(t.strikesOurs, t.strikesGuest, t.strikesOther) + unread + ". From the chain at block " + n(S.height) + (catchGas() ? "; a catch re-runs 1,000 hashes for " + mgas(catchGas()) + " gas" : "") + ".";
}

function renderLimits() {
  const t = S.tally, el = $("limits-text");
  if (!el.dataset.base) el.dataset.base = el.textContent;
  el.textContent = el.dataset.base + " " + (t.strikersOther ? n(t.strikesOther) + " of the " + n(t.struck) + " lies struck so far were struck by addresses that are not ours." : "Every lie struck so far (" + n(t.struck) + ") was struck by us: builder tests through the page and our backstop.");
}

function renderOpen() {
  const open = S.open.slice().sort((a, b) => a.posted - b.posted);
  const b = S.bountyKey, rules = S.bounty;
  $("sc-bounty").innerHTML = (rules ? "Bounty: our bot posts a wrong claim with a " + gnot(rules.bond) + " bond about every " + (rules.meanMinutes >= 90 ? (rules.meanMinutes / 60).toLocaleString("en", { maximumFractionDigits: 1 }) + " hours" : rules.meanMinutes + " minutes") + (b && b.nextAt && !open.some((c) => c.bounty) ? " (the next one at about " + esc(new Date(b.nextAt).toISOString().slice(11, 16)) + " UTC)" : "") + ", from " + link(S.gnoweb + "/u/" + (b ? b.address : ""), b ? short(b.address) : "its key") + ". " : "") +
    "Whoever strikes a wrong claim first takes its bond. Our own watcher strikes only after " + n(S.backstopAfter) + " of the " + n(S.window) + " blocks a claim stays open (about " + Math.round(S.backstopAfter * 3.6 / 60) + " of " + Math.round(S.window * 3.6 / 60) + " minutes at Onyx's 3.6 s a block), so anyone else can win first.";
  const t = $("sc-open");
  if (!open.length) { t.innerHTML = "<tbody><tr><td class=\"dead\">No claim is open right now." + (rules ? " The bounty's next lie comes at a random time; post your own above." : "") + "</td></tr></tbody>"; return; }
  t.innerHTML = "<thead><tr><th>Claim</th><th>Posted by</th><th class=\"n\">Bond</th><th class=\"n\">Blocks left</th><th>Recomputed here</th><th></th></tr></thead><tbody>" + open.map((c) => {
    const left = c.until - S.height, bs = c.posted + S.backstopAfter - S.height;
    return "<tr" + (mine && mine.id === c.id ? " class=\"acc\"" : "") + "><td>#" + c.id + " " + (c.post ? link(c.post.link, "tx") : "") + "</td><td>" + esc(who(c.posterKind, c.bounty)) + (mine && mine.id === c.id ? " (yours)" : "") +
      "</td><td class=\"n\">" + gnot(c.bond) + "</td><td class=\"n\">" + n(Math.max(0, left)) + (bs > 0 ? "<span class=\"who\">our backstop in " + n(bs) + "</span>" : "<span class=\"who\">our backstop may strike now</span>") +
      "</td><td>" + (c.right == null ? "reading…" : c.right ? "right: no strike possible" : "wrong from interval " + c.wrongFrom) + "</td><td>" +
      (c.right === false ? "<button type=\"button\" class=\"quiet sc-c\" data-id=\"" + c.id + "\"" + (busy ? " disabled" : "") + ">Catch it</button>" : "") + "</td></tr>";
  }).join("") + "</tbody>";
}

function renderAll() {
  const cs = S.claims;
  $("sc-all-sum").textContent = "Every claim in checked/hashchain (" + n(S.tally.claims) + "; the latest " + cs.length + ")";
  $("sc-all").innerHTML = "<thead><tr><th>Claim</th><th>Posted by</th><th>Status</th><th class=\"n\">Blocks to strike</th><th>Struck by</th><th class=\"n\">Strike gas</th></tr></thead><tbody>" + cs.map((c) =>
    "<tr><td>#" + c.id + " " + (c.post ? link(c.post.link, "post") : "") + "</td><td>" + esc(who(c.posterKind, c.bounty)) + "</td><td>" + esc(c.status) + (c.right === true ? " (right)" : c.status !== "struck" && c.right === false ? " (wrong from interval " + c.wrongFrom + ")" : "") +
    "</td><td class=\"n\">" + (c.blocksToStrike != null ? n(c.blocksToStrike) : "") + "</td><td>" + (c.challenger ? esc(who(c.challengerKind, false)) + " " + link(c.strike && c.strike.link, short(c.challenger)) : "") +
    "</td><td class=\"n\">" + (c.strike ? mgas(c.strike.gasUsed) : "") + "</td></tr>").join("") + "</tbody>";
}

function renderUsers() {
  const g = S.gas || {}, b = g.bound, hc = g.hashchain;
  if (b) { const whole = 40 * b.ecology.heaviest, x = Math.round(whole / b.txGasCap); $("hero-gas").textContent = "about " + (whole / 1e9).toLocaleString("en", { maximumFractionDigits: 1 }) + " billion gas"; $("hero-x").textContent = (["", "", "twice", "three times", "four times", "five times", "six times"][x] || x + " times"); }
  if (!b) { $("users").innerHTML = "<tbody><tr><td class=\"dead\">Not measured yet.</td></tr></tbody>"; return; }
  const cap = b.txGasCap, e = b.ecology, row = (realm, href, what, iv, gas, pc, full) => "<tr><td>" + link(href, realm) + "</td><td>" + what + "</td><td>" + iv + "</td><td class=\"n\">" + gas + "</td><td class=\"n\">" + pc + "</td><td>" + full + "</td></tr>";
  const gw = S.page.replace(/\/r\/.*$/, "");
  const popMax = e.measured.filter((m) => m.kind === "population").reduce((a, x) => (x.gasUsed > a.gasUsed ? x : a));
  $("users").innerHTML = "<thead><tr><th>Realm</th><th>One claim</th><th>Longest interval the chain re-runs</th><th class=\"n\">Heaviest Check</th><th class=\"n\">Of the 3B cap</th><th>The whole claim in one transaction</th></tr></thead><tbody>" +
    row("checked/ecology", gw + "/r/" + e.realm.replace(/^gno\.land\/r\//, ""), "1,000 generations, " + n(popMax.programs) + " programs", "25 generations", mgas(e.heaviest), pct(e.heaviest, cap),
      "about " + mgas(40 * e.heaviest) + ", over the cap") +
    row("checked/hashchain", S.page, n(S.steps) + " sha256 hashes", n(b.hashchain.maxEvery) + " hashes", mgas(catchGas()), pct(catchGas(), cap), hc ? "about " + mgas(wholeGas(S.steps)) + ", " + (wholeGas(S.steps) > cap ? "over the cap" : "under the cap") : "") +
    row("addclaimcheck", gw + "/r/" + b.addclaimcheck.realm.replace(/^gno\.land\/r\//, ""), "steps of sum, up to 10,000", n(b.addclaimcheck.maxEvery) + " steps", mgas(b.addclaimcheck.heaviest), pct(b.addclaimcheck.heaviest, cap), "") + "</tbody>";
  $("users-note").innerHTML = "At " + n(e.seasonMax.programs) + " programs, a full season 1 league, the ecology's heaviest Check would be about " + mgas(e.seasonMax.gas) + " (" + pct(e.seasonMax.gas, cap) + "); the hash chain's whole re-run is an estimate at " + (full() ? n(full().perHash) : "?") + " gas a hash, measured. Measured " + esc(String(b.at).slice(0, 16).replace("T", " ")) + " UTC. checked/ecology's Check grows with the square of the programs (fit over the measured population Checks: " + n(e.fit.a) + " + " + n(e.fit.b) + " × programs²); a season 1 league takes at most " + n(e.seasonMax.programs) +
    " programs, and the cap would be reached at about " + n(e.programsAtCap) + ". " + esc(b.verdict.replace(/^every/, "Every")) + ".";
  $("sc-eco").innerHTML = "A lie on checked/ecology, the user whose whole claims (about " + mgas(40 * e.heaviest) + " gas each) are far over the cap, is a call anyone can make rather than a button here: <code>PostPopulation(world, final, leaves, note)</code> with a 1 GNOT bond posts the next population run, so it can only be posted after a new league entry has played (every replay already has a live claim). Our own test of it, a population claim wrong in its last checkpoint, was struck on 11 December.";
  const h = hc && b.hashchain;
  $("tm-gas").textContent = "Check re-runs one interval, so its gas is bounded by the realm's cap on the interval: the heaviest measured is " + mgas(e.heaviest) + " for checked/ecology (" + pct(e.heaviest, cap) + " of the cap), " + mgas(catchGas()) + " for checked/hashchain and " + mgas(b.addclaimcheck.heaviest) + " for addclaimcheck. Every claim stays challengeable.";
  const sg = catchGas();
  const dep = g.hashchain && g.hashchain.depositUgnot;
  $("tm-bond").textContent = "A lie loses its bond to whoever strikes it first: at least " + gnot(S.minBond) + " on checked/hashchain (the bounty's lies: " + gnot(S.bounty ? S.bounty.bond : S.minBond) + "), at least 1 GNOT on checked/ecology. Posting also costs the poster the Post fee" + (g.postGas ? " (about " + gnot(Math.ceil(g.postGas.max / 1000)) + " for a " + n(S.steps) + "-hash lie, 1 GNOT per billion gas)" : "") + (dep ? " and a storage deposit of about " + gnot(dep) + " for the claim record the chain keeps, which no one gets back" : "") + ". Catching costs only the Check's fee" + (sg ? ", about " + gnot(Math.ceil(sg / 1000)) + " (" + mgas(sg) + " gas)" : "") + ", and earns the bond. A watcher earns on every lie it strikes first; a liar loses bond, fee and deposit.";
}

function renderReader() {
  const r = S.reader;
  if (!r || !r.live) { $("reader").hidden = true; return; }
  $("reader").hidden = false;
  $("reader-text").innerHTML = link(S.gnoweb + "/r/" + r.path.replace(/^gno\.land\/r\//, ""), r.path.replace(/^gno\.land\/r\//, "")) + " was deployed from a second key of ours, not the key that posts the claims. It reads checked/ecology's claims through typed cross-realm calls and records a world's population leader only when the claim behind it is Final; an Open claim waits, a Struck or Void one is refused. Anyone may call <code>Record(id)</code>. Records so far: " + n(r.count) + ".";
}

function renderMine() {
  const go = $("sc-go");
  const c = mine && S && S.open.find((x) => x.id === mine.id);
  go.disabled = busy || !c;
  $("sc-catch-note").textContent = c ? "Your lie, claim #" + c.id + ", is open for " + n(Math.max(0, Math.min(S.window, c.until - S.height))) + " more blocks; our backstop may strike it after block " + n(c.posted + S.backstopAfter) + "."
    : $("sc-catch-out").hidden ? "Post a lie first, or catch an open one from the list below." : "";
  $("sc-post").disabled = busy || (S && S.left && S.left.lies <= 0);
  if (S && S.left && S.left.lies <= 0 && !mine) $("sc-lie-out").hidden = false, $("sc-lie-out").textContent = "You have used today's test lies from this network. Catch an open one below, or run the open watcher with your own key.";
}

async function load() {
  let s;
  try { s = await api("/api/strike"); }
  catch (e) { $("sc-who").textContent = "Could not read the claims just now (" + e.message + "); trying again."; return; }
  // a server that has just started has not read the chain yet: keep what is shown and ask again shortly
  if (!s.height) { if (!S && !$("sc-who").textContent) $("sc-who").textContent = "Reading the claims from the chain…"; setTimeout(load, 3000); return; }
  try { S = s; S.gnoweb = S.page.replace(/\/r\/.*$/, ""); }
  catch (e) { $("sc-who").textContent = "Could not read the claims just now (" + e.message + "); trying again."; return; }
  fillWhere();
  $("sc-steps").textContent = n(S.steps);
  const wg = wholeGas(S.steps);
  if (wg) $("sc-full").textContent = "about " + mgas(wg) + " gas, more than the 3B gas";
  renderTally(); renderLimits(); renderOpen(); renderAll(); renderMine();
  try { renderUsers(); } catch (e) { $("users-note").textContent = "Could not show the measurements (" + e.message + ")."; }
  renderReader();
}

function lieText(r) {
  return "Claim <b>#" + r.id + "</b> is on chain at block " + n(r.height) + " (" + link(r.link, "tx") + "): " + n(r.steps) + " hashes, wrong from hash " + n(r.wrongStep) +
    " (interval " + r.interval + "), bond " + gnot(r.bond) + ", posted by your test key " + esc(short(r.address)) + ". Posting it used " + mgas(r.gasUsed) + " gas.";
}

$("sc-post").addEventListener("click", async () => {
  const out = $("sc-lie-out"), v = $("sc-where").value, iv = $("sc-iv").value.trim();
  if (v === "pick" && !(/^\d+$/.test(iv) && +iv <= (S ? S.points - 2 : 498))) { out.hidden = false; out.className = "sc-out bad"; out.textContent = "Type the interval for the wrong step: a whole number from 0 to " + (S ? S.points - 2 : 498) + " (interval i holds hashes " + "i×1,000+1 to (i+1)×1,000)."; $("sc-iv").focus(); return; }
  busy = true; renderMine(); out.hidden = false; out.className = "sc-out"; out.textContent = "Posting your lie: one transaction, usually one or two blocks…";
  try {
    const r = await api("/api/strike/lie", v === "final" ? { kind: "final" } : { kind: "step", interval: v === "pick" ? +iv : undefined });
    mine = { id: r.id, height: r.height };
    out.innerHTML = lieText(r);
    $("sc-catch-out").hidden = true;
  } catch (e) { out.className = "sc-out bad"; out.textContent = e.message; }
  busy = false;
  await load();
  if (mine) $("sc-go").focus();
});

const verdictOf = new Map(); // claim id -> "struck" once this page saw it struck (a later answer never replaces it)
async function catchIt(id) {
  if (busy) return;
  const out = $("sc-catch-out");
  busy = true; renderMine(); for (const b of document.querySelectorAll(".sc-c")) b.disabled = true; out.hidden = false; out.className = "sc-out"; out.textContent = "Recomputing claim #" + id + " from its seed and sending Check from your test key…";
  try {
    const r = await api("/api/strike/catch", { id });
    const g = full(), cap = r.txGasCap;
    const struck = r.result === "struck";
    if (!struck && verdictOf.get(id) === "struck") { busy = false; await load(); return; } // a late answer never replaces Struck
    if (struck) verdictOf.set(id, "struck");
    out.innerHTML = "<p class=\"sc-verdict\">" + (struck ? "Struck. The chain re-ran hashes " + n(r.hashes[0] + 1) + " to " + n(r.hashes[1]) + " of claim #" + r.id + ", where its wrong step is, and they do not end in the claimed checkpoint." : "The chain answered: " + esc(r.result) + ".") + "</p><dl class=\"sc-dl\">" +
      "<dt>Blocks from lie to strike</dt><dd>" + n(r.blocks) + " (posted at " + n(r.posted) + ", struck at " + n(r.height) + ")</dd>" +
      "<dt>What the chain re-ran</dt><dd>hashes " + n(r.hashes[0] + 1) + " to " + n(r.hashes[1]) + ", 1,000 of " + n(r.steps) + "</dd>" +
      "<dt>Gas of this challenge</dt><dd>" + mgas(r.gasUsed) + ", " + pct(r.gasUsed, cap) + " of the 3B a transaction may spend</dd>" +
      (g ? "<dt>Re-running all " + n(r.steps) + " hashes</dt><dd>about " + mgas(wholeGas(r.steps)) + ", " + (wholeGas(r.steps) > cap ? "over" : "under") + " the 3B cap: no single transaction could check it (estimate: " + n(g.perHash) + " gas a hash, measured)</dd>" : "") +
      "<dt>The bond</dt><dd>" + gnot(r.bond) + " from the claim to your test key " + esc(short(r.address)) + ": its balance went from " + gnot(r.before) + " to " + gnot(r.after) + " (after the Check's fee)</dd>" +
      "<dt>On chain</dt><dd>" + link(r.link, "the strike on gnoscan") + "</dd></dl>";
    if (mine && mine.id === id) mine = null;
  } catch (e) { if (verdictOf.get(id) !== "struck") { out.className = "sc-out bad"; out.textContent = e.message; } }
  busy = false;
  await load();
}
$("sc-go").addEventListener("click", () => mine && catchIt(mine.id));
$("sc-open").addEventListener("click", (e) => { const b = e.target.closest(".sc-c"); if (b && !busy && !b.disabled) catchIt(+b.dataset.id); });

load();
setInterval(() => { if (!document.hidden && !busy) load(); }, 10_000);

// Gno.land mainnet (GET /api/mainnet, read live from rpc.gno.land): the packages, live or waiting for gno.land's
// package approval, and the population claim there
async function loadMainnet() {
  let m;
  try { m = await api("/api/mainnet"); } catch { return; }
  const pk = (name) => m.packages.find((p) => p.name === name);
  const a = (name, text) => { const p = pk(name); return p ? link(p.link, text) + (p.live ? "" : ' <span class="st">(not enabled yet: gno.land reviews each package, then enables it about an hour later)</span>') : esc(text); };
  const ec = (m.ecologyClaims || []).filter((c) => /population/.test(c.topic));
  const claim = ec.length ? "; population claim #" + ec[0].id + " (" + n(ec[0].members) + " programs, generations " + n(ec[0].base) + " to " + n(ec[0].base + ec[0].steps) + ") is " + esc(ec[0].status) + (ec[0].status === "open" ? " until block " + n(ec[0].until) : "") : "";
  $("mainnet-line").innerHTML = "<b>On Gno.land mainnet</b> (gnoland-1" + (m.height ? ", block " + n(m.height) : "") + "), from the same key as on the testnet: " + a("claimcheck", "p/claimcheck") + ", " + a("checked/hashchain", "checked/hashchain") + ", " + a("addclaimcheck", "addclaimcheck") + ", " + a("ecoleague/v1", "the league") + " and " + a("checked/ecology", "the population as checked claims") + claim +
    ". The page's lies, releases and the daily game run on the Onyx testnet: mainnet has no faucet, and each lie or release locks real storage deposits.";
}
loadMainnet(); setInterval(() => { if (!document.hidden) loadMainnet(); }, 60_000);
