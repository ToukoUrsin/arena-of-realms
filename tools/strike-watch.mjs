#!/usr/bin/env node
// strike-watch.mjs: the open watcher for "Strike a lie". Anyone can run it with their own gnokey key and testnet
// GNOT; nothing comes from our server. It reads the claims of gno.land/r/<admin>/checked/hashchain (a user of
// p/claimcheck) from an Onyx RPC and the arguments each was posted with from the tx indexer, recomputes every
// open claim's hash chain from its seed, and strikes a wrong one: Check on its first wrong interval, from your key.
// The chain re-runs only that interval (1,000 hashes for a test lie), strikes the claim and pays its bond to you.
//
//   npx github:ToukoUrsin/arena-of-realms#ecology watch --key mykey     watch and strike, every 15 s, until Ctrl-C
//   ... watch                                                         read only: say which open claims are wrong
//   ... watch --key mykey --once                                      one pass
//   ... lie --key mykey [--interval 37 | --final] [--bond 100000]      post a test lie yourself (the seed says so)
//   ... status                                                        the tally: lies posted, struck, by whom
//   (from a clone: node tools/strike-watch.mjs watch --key mykey)
// Options: --rpc URL (default: three public Onyx nodes in turn), --indexer URL, --gnokey PATH (default: gnokey on
// your PATH), --home DIR (gnokey's home), --chainid onyx-1, --gas N (gas wanted per Check; default: simulate first).
// gnokey asks for the key's password itself; set GNOKEY_PASSWORD to pass it on stdin instead.
// Needs Node 18+ and gnokey (https://github.com/gnolang/gno/releases, v1.8.1: gnokey_<os>_<arch>), and a key with
// a little testnet GNOT (the Onyx faucet): a Check of 1,000 hashes costs about 0.1 GNOT in fees; a strike pays the bond.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as S from "./strike-core.mjs";

const argv = process.argv.slice(2), A = { _: [] };
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith("--")) { const k = argv[i].slice(2), v = argv[i + 1]; if (v != null && !v.startsWith("--")) { A[k] = v; i++; } else A[k] = true; }
  else A._.push(argv[i]);
}
const cmd = A._[0] || "watch";
if (A.help || A.h || !["watch", "lie", "status"].includes(cmd)) {
  console.log("usage: strike-watch [watch|lie|status] [--key NAME] [--once] [--interval N | --final] [--bond UGNOT] [--rpc URL] [--indexer URL] [--gnokey PATH] [--home DIR] [--gas N]");
  process.exit(A.help || A.h ? 0 : 2);
}
const R = S.reader({ rpcs: A.rpc ? [A.rpc] : S.RPCS, indexer: A.indexer || S.INDEXER });
const CHAIN = A.chainid || "onyx-1", PW = process.env.GNOKEY_PASSWORD;
let GNOKEY = A.gnokey || process.env.GNOKEY || "gnokey";
// gnokey: the one given, else the one on PATH, else gnokey v1.8.1 from gnolang/gno's GitHub release (linux and macOS,
// amd64 and arm64), downloaded once to ~/.cache/strike-watch
function haveGnokey() {
  try { execFileSync(GNOKEY, ["--help"], { stdio: "ignore" }); return true; } catch (e) { return e.code !== "ENOENT"; }
}
async function ensureGnokey() {
  if (haveGnokey()) return;
  const arch = { x64: "amd64", arm64: "arm64" }[process.arch], plat = { linux: "linux", darwin: "darwin" }[process.platform];
  if (!arch || !plat) { console.error("gnokey not found: install it (https://github.com/gnolang/gno/releases, v1.8.1) or give --gnokey PATH"); process.exit(2); }
  const f = path.join(os.homedir(), ".cache", "strike-watch", "gnokey-v1.8.1-" + plat + "-" + arch);
  if (!fs.existsSync(f)) {
    const url = "https://github.com/gnolang/gno/releases/download/v1.8.1/gnokey_" + plat + "_" + arch;
    console.log("gnokey is not on your PATH: downloading " + url);
    const r = await fetch(url);
    if (!r.ok) { console.error("could not download gnokey (" + r.status + "); install it yourself or give --gnokey PATH"); process.exit(2); }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()), { mode: 0o755 });
  }
  GNOKEY = f;
}
const t = () => new Date().toISOString().slice(11, 19);

function gnokey(args, signed = true) {
  const full = [...args, ...(A.home ? ["-home", A.home] : []), ...(signed && PW ? ["-insecure-password-stdin"] : []), ...(signed ? [A.key] : [])];
  try {
    return execFileSync(GNOKEY, full, { input: signed && PW ? PW + "\n" : undefined, stdio: [signed && PW ? "pipe" : "inherit", "pipe", "pipe"], encoding: "utf8", maxBuffer: 64 << 20 });
  } catch (e) {
    if (e.code === "ENOENT") { console.error("gnokey not found: install it (https://github.com/gnolang/gno/releases, v1.8.1) or give --gnokey PATH"); process.exit(2); }
    throw new Error(String(e.stdout || "") + String(e.stderr || "") || e.message);
  }
}
const parse = (out) => { const g = (re) => (re.exec(out) || [])[1]; return { height: +g(/HEIGHT:\s+(\d+)/) || 0, gasUsed: +g(/GAS USED:\s+(\d+)/) || 0, hash: g(/TX HASH:\s+(\S+)/) || "", result: g(/\("?([^")]*)"? (?:string|int)\)/) || "" }; };
// one call: simulated first for its gas (unless --gas), then sent with 20% more (the fee is 1 ugnot per 1,000 gas wanted)
function call(func, args, { send = 0, deposit = 1_000_000, max = 2_900_000_000 } = {}) {
  const base = ["maketx", "call", "-pkgpath", S.HASHCHAIN, "-func", func, ...args.flatMap((x) => ["-args", String(x)]), ...(send ? ["-send", send + "ugnot"] : []),
    "-max-deposit", deposit + "ugnot", "-chainid", CHAIN, "-remote", R.rpc || (A.rpc || S.RPCS[0])];
  let gas = +A.gas || 0;
  if (!gas) { const sim = parse(gnokey([...base, "-gas-wanted", String(max), "-gas-fee", Math.ceil(max / 1000) + "ugnot", "-simulate", "only"])); gas = Math.min(max, Math.ceil((sim.gasUsed || max / 1.2) * 1.2)); }
  return parse(gnokey([...base, "-gas-wanted", String(gas), "-gas-fee", Math.ceil(gas / 1000) + "ugnot", "-broadcast"]));
}

async function claims() {
  const n = await R.count(), out = [];
  for (let i = 0; i < n; i++) out.push(await R.claim(i));
  return out;
}

async function watchOnce(seen) {
  const all = await claims(), open = all.filter((c) => c.status === "open");
  const h = await R.height();
  if (!open.length) { console.log(t() + " block " + h + ": " + all.length + " claims, none open"); return; }
  const txs = await R.txs(Math.min(...open.map((c) => c.posted)));
  for (const c of open) {
    const post = S.postOf(c, txs);
    const tag = "#" + c.id + " (" + c.steps.toLocaleString("en") + " hashes, bond " + c.bond / 1e6 + " GNOT, open until block " + c.until + ", " + (c.until - h) + " blocks left)";
    if (!post) { console.log(t() + " " + tag + ": its post is not in the indexer yet; next pass"); continue; }
    const v = seen.get(c.id) || S.verdict(post);
    seen.set(c.id, v);
    if (v.interval < 0) { if (!v.said) console.log(t() + " " + tag + ": RIGHT, all " + c.points + " checkpoints match"); v.said = true; continue; }
    console.log(t() + " " + tag + ": WRONG from interval " + v.interval + " (hashes " + S.at(v.interval, c.steps, c.every) + " to " + S.at(v.interval + 1, c.steps, c.every) + ")");
    if (!A.key) { console.log("  (read only: give --key NAME to strike it and take the bond)"); continue; }
    if (v.tried) continue;
    v.tried = true;
    try {
      const r = call("Check", S.checkArgs(c.id, v.interval, v.honest, post.leaves));
      console.log("  Check sent: the chain says " + (r.result || "?") + "; block " + r.height + " (" + (r.height - c.posted) + " blocks after the lie), gas " + r.gasUsed.toLocaleString("en") + ", tx " + r.hash);
      if (r.result === "struck") console.log("  struck: the bond of " + c.bond / 1e6 + " GNOT is yours. " + S.GNOSCAN + "/transactions/details?txhash=" + encodeURIComponent(r.hash) + "&chainId=" + CHAIN);
    } catch (e) { console.log("  Check failed: " + String(e.message).split("\n").filter((l) => /Data|error|panic|insufficient/i.test(l)).slice(0, 3).join(" ") || String(e.message).slice(0, 300)); }
  }
}

if (A.key || cmd === "lie") await ensureGnokey();
if (cmd === "status") {
  const all = await claims(), txs = await R.txs(all.length ? all[0].posted : 0), h = await R.height();
  const lies = all.filter((c) => c.status === "struck" || (() => { const p = S.postOf(c, txs); return p && S.verdict(p).interval >= 0; })());
  const struck = all.filter((c) => c.status === "struck"), d = struck.map((c) => c.struckAt - c.posted).sort((a, b) => a - b);
  const by = {};
  for (const c of struck) {
    const tx = txs.find((t) => t.block_height === c.struckAt && (t.messages || []).some((m) => m.value?.func === "Check" && m.value?.caller === c.challenger)) || {};
    by[c.challenger] = by[c.challenger] || { strikes: 0, kind: S.kindOf(c.challenger, tx.hash ? tx.memo || "" : undefined) };
    by[c.challenger].strikes++;
  }
  console.log(JSON.stringify({ realm: S.HASHCHAIN, height: h, claims: all.length, lies: lies.length, struck: struck.length, open: all.filter((c) => c.status === "open").length,
    medianBlocksToStrike: d.length ? d[Math.floor((d.length - 1) / 2)] : null, strikers: by }, null, 2));
} else if (cmd === "lie") {
  if (!A.key) { console.error("lie sends a transaction: give --key NAME"); process.exit(2); }
  const who = gnokey(["list"], false).split("\n").find((l) => l.includes(" " + A.key + " ")) || "";
  const addr = (/addr: (g1[0-9a-z]+)/.exec(who) || [])[1] || A.key;
  const seed = "test lie posted with strike-watch by " + addr + " at " + new Date().toISOString();
  const L = S.lie(seed, { kind: A.final ? "final" : "step", interval: A.interval != null ? +A.interval : undefined });
  const bond = +(A.bond || S.MIN_BOND);
  console.log("posting a test lie: " + L.steps + " hashes, wrong from step " + L.wrongStep + " (interval " + L.interval + "), bond " + bond / 1e6 + " GNOT");
  const r = call("Post", L.args, { send: bond });
  console.log(JSON.stringify({ id: r.result, height: r.height, gasUsed: r.gasUsed, hash: r.hash, interval: L.interval, seed }));
} else {
  const seen = new Map();
  console.log("watching " + S.HASHCHAIN + (A.key ? " (strikes from key " + A.key + ")" : " (read only)"));
  for (;;) {
    try { await watchOnce(seen); } catch (e) { console.log(t() + " " + String(e.message || e).slice(0, 300)); }
    if (A.once) break;
    await new Promise((r) => setTimeout(r, 15_000));
  }
}
