#!/usr/bin/env node
// readme-strike.mjs: writes the "Strike a lie" part of README.md (between the strike:start and strike:end marks)
// from numbers.json, so every number in it is the measured one.   node tools/readme-strike.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const N = JSON.parse(fs.readFileSync(path.join(ROOT, "numbers.json"), "utf8")).strike;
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
const block = [
  "**One gno.land transaction may spend at most 3 billion gas. [" + c("p/claimcheck") + "](" + GW + "/p/" + ADM + "/claimcheck) lets a realm accept longer work as a bonded claim that the chain checks one interval at a time: the poster commits to a checkpoint every few steps (a Merkle root) and a bond; for 300 blocks anyone may challenge one interval; the chain re-runs only that interval, and if it does not end in the claimed checkpoint the claim is struck and the bond goes to the challenger.**",
  "",
  "- App, first screen \"Strike a lie\" (no wallet): https://hk-gnome-tavern-eco.fly.dev",
  "- The package: " + GW + "/p/" + ADM + "/claimcheck; the 14-line template: " + GW + "/r/" + ADM + "/addclaimcheck",
  "- The open watcher, with your own gnokey key: " + c("npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY"),
  "- Below the claims: the live world they run, a prisoner's dilemma ecology on chain (\"The live world these claims run\").",
  "",
  "## Strike a lie",
  "",
  "Try to cheat it. The page makes a test key for your browser (the server holds it and pays testnet GNOT) and posts a deliberately wrong claim to [" + c("checked/hashchain") + "](" + GW + "/r/" + ADM + "/checked/hashchain): that " + n(N.rules.lieSteps) + " rounds of sha256 from a fresh seed end in a hash they do not (re-running all of them would take about " + g(whole) + " gas, over the 3B a transaction may spend), with one wrong step in the interval you pick, a checkpoint every " + n(N.rules.lieEvery) + " hashes and the minimum bond of " + N.rules.minBond / 1e6 + " GNOT. The seed and the transaction memo say it is a test lie posted from the page. Then Catch it: the page recomputes the chain from the seed, finds the first wrong interval and sends " + c("Check") + " from your test key. The chain re-runs those " + n(N.rules.lieEvery) + " hashes (" + g(sg) + " gas, " + pc(sg) + " of the cap), strikes the claim and pays the bond to your test key; the page shows the transactions on gnoscan, the blocks from lie to strike and the bond moving. Re-running all " + n(N.rules.lieSteps) + " hashes would take about " + g(whole) + " (" + n(hc.perHash) + " gas a hash from two measured Checks, plus a Check's fixed part; an estimate), so no transaction could check the claim whole; posting it took " + g(N.postGas ? N.postGas.max : 0) + " gas. Any open lie, anyone's, can be caught from the page.",
  "",
  "**A lie on checked/ecology** (the user whose whole claims, about " + g(40 * e.heaviest) + ", are far over the cap) is a call anyone can make, not a page button: " + c("PostPopulation(world, final, leaves, note)") + " with " + c("-send 1000000ugnot") + " posts the next population run, so it can only be posted after a new league entry has played, and every replay topic already holds a live claim. Our test of exactly this, a population claim wrong at its last checkpoint, was struck at block 1,790,808 (docs/ecology-status.md).",
  "",
  "**The bounty.** At random times, about every two and a half hours (at most 9 a day, so its testnet GNOT lasts to the deadline: a 500,000-hash lie costs about 1 GNOT of fee and storage besides its bond), our bounty bot (a key of ours, labelled in every transaction's memo) posts a wrong claim with a 1 GNOT bond. Whoever strikes it first takes the bond: the page's Catch button, or anyone running the open watcher with their own key. Our own watcher is only a backstop: it strikes a wrong claim after 200 of its 300 blocks, so others can win first.",
  "",
  "**Tally** (all from the chain and its transactions, block " + n(N.height) + "): " + n(t.lies) + " lies posted (" + n(t.bountyLies) + " by the bounty bot), " + n(t.struck) + " struck, median " + n(t.medianBlocksToStrike) + " blocks from lie to strike, " + n(t.strikers) + " addresses struck one: " + n(t.strikersOurs) + " ours (builder tests and our backstop, " + n(t.strikesOurs) + " strikes), " + n(t.strikersGuest) + " of the page's test keys (any browser; so far our own testing; " + n(t.strikesGuest) + " strikes), " + n(t.strikersOther) + " other addresses (" + n(t.strikesOther) + " strikes)." + (t.strikersOther ? "" : " So far every strike is ours."),
  "",
  "**The open watcher** (" + c("tools/strike-watch.mjs") + ", Node 18+, no packages; it fetches gnokey v1.8.1 from gnolang/gno's release if gnokey is not on your PATH) reads the claims from an Onyx RPC and each claim's Post arguments from the tx indexer, recomputes every open claim and strikes a wrong one from your key: " + c("npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY") + " (" + c("watch") + " alone is read only; " + c("lie --key K") + " posts a test lie; " + c("status") + " prints the tally)." +
    (w ? " " + w.summary : ""),
  "",
  "## Three users, and the most gas one challenge can take",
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
  "## Threat model",
  "",
  "- **Bond against the cost of catching.** A lie loses its bond to whoever strikes it first: at least " + N.rules.minBond / 1e6 + " GNOT on checked/hashchain (the bounty's: 1 GNOT), at least 1 GNOT on checked/ecology. Catching costs the Check's fee, 1 GNOT per billion gas: " + g(sg) + " gas for a hashchain strike, at most " + g(e.heaviest) + " for the ecology now. A watcher earns on every lie it strikes first.",
  "- **The 300-block window.** A claim can be struck for 300 blocks after it is posted (about 18 minutes on Onyx). After that it is Final, even if it is wrong.",
  "- **If nobody watches,** a wrong claim becomes Final and its poster gets the bond back. Safety needs one honest watcher with a little GNOT in each window. Today the watchers are ours (the backstop at block 200 of 300) and anyone who runs the open watcher; the tally says who has struck so far.",
  "- **Censorship.** A Check is an ordinary transaction. Block producers who refuse every Check for 300 blocks would let a lie through; a realm that needs more safety picks a longer window and waits longer.",
  "- **Liveness.** An honest claim costs its poster time, not money: it is usable when Final and its bond comes back. A struck claim frees its topic for an honest one; claims built on it (by " + c("Parent") + ") become Void.",
  "- **What a reading realm sees.** Open (pending): it may still be struck, so do not act on it. Final: act on it. Struck or Void: never. " + c("book.Status(id, height)") + " and " + c("book.Settled(topic, height)") + " say which.",
  "- **Gas of one challenge.** Check re-runs one interval, so its gas is bounded by the realm's cap on the interval (the table above). Every deployed claim stays challengeable.",
  "- **Data.** Everything a challenger needs is on chain: the claim's inputs and every checkpoint are in its Post transaction, and the chain checks the Merkle paths. Our server is not needed to strike a lie.",
  "",
  "## A realm that is not the poster's reads a claim",
  "",
  "[" + c("gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders") + "](gno/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders/finalleaders.gno), deployed from a second key of ours (not the key that posts the claims), reads checked/ecology's claims through typed cross-realm calls (" + c("ecology.ClaimJSON") + ", the league's " + c("Get") + ") and records a world's population leader at a generation only when the claim behind it is Final; an Open claim waits, a Struck or Void one is refused (filetest " + c("gno/tests/eco16_finalleaders") + "). " +
    (rd ? rd.summary : "Status: not submitted yet."),
  "",
  "## The live world these claims run",
  "",
];
const md = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
const s = md.indexOf("<!-- strike:start -->"), en = md.indexOf("<!-- strike:end -->");
const body = "<!-- strike:start -->\n" + block.join("\n") + "\n<!-- strike:end -->";
const out = s >= 0 && en > s ? md.slice(0, s) + body + md.slice(en + "<!-- strike:end -->".length) : md.replace(/^# .*\n\n/, () => "# Arena of Realms: claims the chain checks (p/claimcheck)\n\n" + body + "\n\n");
fs.writeFileSync(path.join(ROOT, "README.md"), out);
console.log("README.md: strike block written (" + block.length + " lines)");
