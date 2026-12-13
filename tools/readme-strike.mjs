#!/usr/bin/env node
// readme-strike.mjs: writes the "Strike a lie" part of README.md (between the strike:start and strike:end marks)
// from numbers.json, so every number in it is the measured one.   node tools/readme-strike.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NJ = JSON.parse(fs.readFileSync(path.join(ROOT, "numbers.json"), "utf8")), N = NJ.strike, MN = NJ.mainnet;
const n = (x) => Number(x).toLocaleString("en");
const g = (x) => (x >= 1e9 ? (x / 1e9).toFixed(2) + "B" : (x / 1e6).toFixed(1) + "M");
const pc = (x) => ((100 * x) / N.rules.txGasCap).toFixed(x / N.rules.txGasCap < 0.1 ? 2 : 1) + "%";
const Q = String.fromCharCode(96); // a backtick
const c = (s) => Q + s + Q;
const t = N.tally, b = N.bound, e = b.ecology, hc = N.hashchain, ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", GW = "https://onyx.testnets.gno.land";
const popMax = e.measured.filter((m) => m.kind === "population").reduce((a, x) => (x.gasUsed > a.gasUsed ? x : a));
const sg = N.catchGas ? N.catchGas.gasUsed : b.hashchain.heaviest; // the one catch-gas number (numbers.json strike.catchGas)
const w = N.watcherTest, rd = N.reader;
const whole = hc.overhead + hc.perHash * N.rules.lieSteps; // re-running a whole test lie in one transaction (estimate)
const whole40 = 40 * e.heaviest, times = Math.round(whole40 / N.rules.txGasCap);
const timesW = ["", "", "twice", "three times", "four times", "five times", "six times"][times] || times + " times";
const blockA = [
  "**In 1980 Robert Axelrod asked people to mail in programs for the prisoner's dilemma; the shortest one, Tit for Tat, won. On gno.land the tournament never closes: every program is its own realm, written by anyone in Gno or in plain words, and it plays every other program on chain. Evolving the whole population for 1,000 generations would take about " + (whole40 / 1e9).toFixed(1) + " billion gas, " + timesW + " what one transaction may spend. So our server computes the generations and posts them as bonded claims with [" + c("p/claimcheck") + "](" + GW + "/p/" + ADM + "/claimcheck), a new Gno package; the chain re-runs one interval only when someone challenges it, and strikes the claim if it lies. Anyone can be that challenger, and you can try to cheat it yourself.**",
  "",
  "- App (no wallet needed): https://hk-gnome-tavern-eco.fly.dev",
  ...(MN ? ["- **Gno.land mainnet** (gnoland-1, the final version, deployed from the same key as on the testnet, " + MN.deployer + "): " + MN.packages.map((p) => "[" + c(p.name) + "](" + p.link + ")" + (p.live ? "" : " (submitted" + (p.tx ? " at block " + n(p.tx.height) : "") + ", waiting for gno.land's package approval)")).join(", ") + "." +
    (MN.ecologyClaims.length ? " Population claim " + MN.ecologyClaims[0].id + " on mainnet: " + MN.ecologyClaims[0].status + "." : "") + " The page's lies, releases and the daily game run on the Onyx testnet: mainnet has no faucet, and each lie or release locks real storage deposits; mainnet spend so far " + (MN.spent / 1e6).toFixed(2) + " of " + (MN.start / 1e6) + " GNOT (numbers.json " + c("mainnet") + ")."] : []),
  "- The package: " + GW + "/p/" + ADM + "/claimcheck; the 14-line template: " + GW + "/r/" + ADM + "/addclaimcheck",
  "- The open watcher, with your own gnokey key: " + c("npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY"),
  "",
  "## Try it (no wallet, one minute)",
  "",
  "The page opens on two things side by side.",
  "",
  "### Strike a lie",
  "",
  "Try to cheat it. The page makes a test key for your browser (the server holds it and pays testnet GNOT) and posts a deliberately wrong claim to [" + c("checked/hashchain") + "](" + GW + "/r/" + ADM + "/checked/hashchain): that " + n(N.rules.lieSteps) + " rounds of sha256 from a fresh seed end in a hash they do not (re-running all of them would take about " + g(whole) + " gas, over the 3B a transaction may spend), with one wrong step in the interval you pick, a checkpoint every " + n(N.rules.lieEvery) + " hashes and the minimum bond of " + N.rules.minBond / 1e6 + " GNOT. The seed and the transaction memo say it is a test lie posted from the page. Then Catch it: the page recomputes the chain from the seed, finds the first wrong interval and sends " + c("Check") + " from your test key. The chain re-runs those " + n(N.rules.lieEvery) + " hashes (" + g(sg) + " gas, " + pc(sg) + " of the cap), strikes the claim and pays the bond to your test key; the page shows the transactions on gnoscan, the blocks from lie to strike and the bond moving. Re-running all " + n(N.rules.lieSteps) + " hashes would take about " + g(whole) + " (" + n(hc.perHash) + " gas a hash from two measured Checks, plus a Check's fixed part; an estimate), so no transaction could check the claim whole; posting it took " + g(N.postGas ? N.postGas.max : 0) + " gas. Any open lie, anyone's, can be caught from the page.",
  "",
  "",
  "**The bounty.** One lie after another, paced so its testnet GNOT lasts to the deadline (a 500,000-hash lie costs about 1 GNOT of fee and storage deposit besides its bond), our bounty bot (a key of ours, labelled in every transaction's memo) posts a wrong claim with a 1 GNOT bond. Whoever strikes it first takes the bond: the page's Catch button, or anyone running the open watcher with their own key. Our own watcher is only a backstop: it strikes a wrong claim after " + n(N.rules.backstopAfter) + " of its 300 blocks, so others can win first.",
  "",
  "**Tally** (all from the chain and its transactions, block " + n(N.height) + "): " + n(t.lies) + " lies posted (" + n(t.bountyLies) + " by the bounty bot), " + n(t.struck) + " struck, median " + n(t.medianBlocksToStrike) + " blocks from lie to strike, " + n(t.strikers) + " addresses struck one: " + n(t.strikersOurs) + " ours (builder tests and our backstop, " + n(t.strikesOurs) + " strikes), " + n(t.strikersGuest) + " of the page's test keys (any browser; so far our own testing; " + n(t.strikesGuest) + " strikes), " + n(t.strikersOther) + " other addresses (" + n(t.strikesOther) + " strikes)." + (t.strikersOther ? "" : " So far every strike is ours."),
  "",
  "**The open watcher** (" + c("tools/strike-watch.mjs") + ", Node 18+, no packages; it fetches gnokey v1.8.1 from gnolang/gno's release if gnokey is not on your PATH) reads the claims from an Onyx RPC and each claim's Post arguments from the tx indexer, recomputes every open claim and strikes a wrong one from your key: " + c("npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY") + " (" + c("watch") + " alone is read only; " + c("lie --key K") + " posts a test lie; " + c("status") + " prints the tally)." +
    (w ? " " + w.summary : ""),
  "",
  "### Play the programs",
  "",
  "Play today's challenge (the same program and match for everyone, drawn from the chain) or any of Axelrod's fifteen 1980 programs; your opponent is its own Gno code, read from the chain and compiled to Go on our server (the league on chain plays the same code). One click turns the way you played into a program with the rule builder (no AI model needed); describing one in plain words uses an AI writer when it is available; a free forecast shows whether it would spread or die out, and releasing it makes it its own realm in the population (\"How it works\" and \"Make and release your program\" below).",
  "",
];
const blockB = [
  "## p/claimcheck, for any realm",
  "",
  "Implement " + c("Step(i int, state []byte) []byte") + ", keep a " + c("Book") + ", and post and check claims: the [14-line template](" + GW + "/r/" + ADM + "/addclaimcheck) is the whole interface. A reading realm acts only on a Final claim.",
  "",
  "### Three users, and the most gas one challenge can take",
  "",
  "A claim can only be struck if the chain can re-run its longest interval in one transaction, so each realm caps the interval (" + c("NewBook") + "'s third number). The heaviest re-run each allows, measured on Onyx by simulating " + c("Check") + " (" + c("gnokey maketx call -simulate only") + ", " + String(b.at).slice(0, 16).replace("T", " ") + " UTC), against the 3,000,000,000 gas a transaction may spend:",
  "",
  "| realm | one claim | longest interval re-run | heaviest Check | of the cap | the whole claim in one transaction |",
  "|---|---|---|---|---|---|",
  "| [checked/ecology](" + GW + "/r/" + ADM + "/checked/ecology) | 1,000 generations of the ecology (" + n(popMax.programs) + " programs now) | 25 generations | " + g(e.heaviest) + " | " + pc(e.heaviest) + " | about " + g(40 * e.heaviest) + " (40 intervals), over the cap |",
  "| [checked/hashchain](" + GW + "/r/" + ADM + "/checked/hashchain) | " + n(N.rules.lieSteps) + " sha256 hashes | " + n(b.hashchain.maxEvery) + " hashes | " + g(sg) + " | " + pc(sg) + " | about " + g(whole) + ", over the cap |",
  "| [addclaimcheck](" + GW + "/r/" + ADM + "/addclaimcheck) | steps of sum, up to 10,000 | " + n(b.addclaimcheck.maxEvery) + " steps | " + g(b.addclaimcheck.heaviest) + " | " + pc(b.addclaimcheck.heaviest) + " | |",
  "",
  "checked/ecology's Check grows with the square of the programs (least squares over the measured population Checks: " + n(e.fit.a) + " + " + n(e.fit.b) + " x programs^2). A season 1 league takes at most " + n(e.seasonMax.programs) + " programs: about " + g(e.seasonMax.gas) + ", " + pc(e.seasonMax.gas) + " of the cap; the cap would be reached at about " + n(e.programsAtCap) + ". " + b.verdict.charAt(0).toUpperCase() + b.verdict.slice(1) + ". Tools: " + c("tools/strike-gas.mjs") + ", " + c("tools/strike-bound.mjs") + "; the numbers are in " + c("numbers.json") + " (" + c("strike") + ").",
  "",
  "### Threat model",
  "",
  "- **Bond against the cost of catching.** A lie loses its bond to whoever strikes it first: at least " + N.rules.minBond / 1e6 + " GNOT on checked/hashchain (the bounty's: 1 GNOT), at least 1 GNOT on checked/ecology. Posting also costs the Post fee (about " + (N.postGas.max / 1e9).toFixed(2) + " GNOT for a " + n(N.rules.lieSteps) + "-hash lie) and a storage deposit of about " + (hc.depositUgnot / 1e6).toFixed(2) + " GNOT for the claim record the chain keeps, which no one gets back. Catching costs the Check's fee, 1 GNOT per billion gas: " + g(sg) + " gas for a hashchain strike, at most " + g(e.heaviest) + " for the ecology now. A watcher earns on every lie it strikes first.",
  "- **The 300-block window.** A claim can be struck for 300 blocks after it is posted (about 18 minutes on Onyx). After that it is Final, even if it is wrong.",
  "- **If nobody watches,** a wrong claim becomes Final and its poster gets the bond back. Safety needs one honest watcher with a little GNOT in each window. Today the watchers are ours (the backstop at block " + n(N.rules.backstopAfter) + " of 300) and anyone who runs the open watcher; the tally says who has struck so far.",
  "- **Censorship.** A Check is an ordinary transaction. Block producers who refuse every Check for 300 blocks would let a lie through; a realm that needs more safety picks a longer window and waits longer.",
  "- **Liveness.** An honest claim costs its poster time, not money: it is usable when Final and its bond comes back. A struck claim frees its topic for an honest one; claims built on it (by " + c("Parent") + ") become Void.",
  "- **What a reading realm sees.** Open (pending): it may still be struck, so do not act on it. Final: act on it. Struck or Void: never. " + c("book.Status(id, height)") + " and " + c("book.Settled(topic, height)") + " say which.",
  "- **Gas of one challenge.** Check re-runs one interval, so its gas is bounded by the realm's cap on the interval (the table above). Every deployed claim stays challengeable.",
  "- **Data.** Everything a challenger needs is on chain: the claim's inputs and every checkpoint are in its Post transaction, and the chain checks the Merkle paths. Our server is not needed to strike a lie.",
  "",
  "### A realm that is not the poster's reads a claim",
  "",
  "[" + c("gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders") + "](gno/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders/finalleaders.gno), deployed from a second key of ours (not the key that posts the claims), reads checked/ecology's claims through typed cross-realm calls (" + c("ecology.ClaimJSON") + ", the league's " + c("Get") + ") and records a world's population leader at a generation only when the claim behind it is Final; an Open claim waits, a Struck or Void one is refused (filetest " + c("gno/tests/eco16_finalleaders") + "). " +
    (rd ? rd.summary : "Status: not submitted yet."),
  "",
  "",
  "**A lie on checked/ecology** (the user whose whole claims, about " + g(40 * e.heaviest) + ", are far over the cap) is a call anyone can make, not a page button: " + c("PostPopulation(world, final, leaves, note)") + " with " + c("-send 1000000ugnot") + " posts the next population run, so it can only be posted after a new league entry has played, and every replay topic already holds a live claim. Our test of exactly this, a population claim wrong at its last checkpoint, was struck at block 1,790,808 (docs/ecology-status.md).",
  "",
];
let md = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
function put(md, name, lines, fallback) {
  const s = md.indexOf("<!-- " + name + ":start -->"), en = md.indexOf("<!-- " + name + ":end -->");
  const body = "<!-- " + name + ":start -->\n" + lines.join("\n") + "\n<!-- " + name + ":end -->";
  return s >= 0 && en > s ? md.slice(0, s) + body + md.slice(en + ("<!-- " + name + ":end -->").length) : fallback(md, body);
}
md = put(md, "strike", blockA, (m, body) => m.replace(/^# .*\n\n/, () => "# Arena of Realms\n\n" + body + "\n\n"));
md = put(md, "claimcheck", blockB, (m, body) => m.replace("## For AI agents (MCP)", () => body + "\n\n## For AI agents (MCP)"));
const now = N.ecologyNow && N.ecologyNow.clean;
if (now && now.tftShare != null) md = md.replace(/which ends (?:the founding run )?first with 15\.05%\.[^\n]*/, () => "which ends the founding run first with 15.05%. Today, at generation " + n(now.generation) + " of the shared population (checked/ecology claim " + now.claim + "), it holds " + (100 * now.tftShare).toFixed(2) + "%" + (N.ecologyNow.noisy && N.ecologyNow.noisy.tftExtinctGen > 0 ? "; in the noisy world it died out at generation " + n(N.ecologyNow.noisy.tftExtinctGen) + " (claim " + N.ecologyNow.noisy.claim + ")" : "") + ".");
md = md.replace(/^# .*$/m, "# Arena of Realms: an open world of programs on gno.land");
fs.writeFileSync(path.join(ROOT, "README.md"), md);
console.log("README.md: strike and claimcheck blocks written (" + blockA.length + " + " + blockB.length + " lines)");
