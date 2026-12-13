// mainnet-numbers.mjs: the "mainnet" part of numbers.json (tools/numbers.mjs): every transaction we sent to Gno.land
// mainnet (gno/deploy-log.jsonl, chain gnoland-1) and, read from rpc.gno.land now, each package's state (enabled or not,
// storage and the deposit it locks), the claims on chain and the deployer's balance.
import fs from "node:fs"; import path from "node:path";
import { MAINNET, mainnetApi } from "../app/mainnet.mjs";
export async function mainnetNumbers(ROOT) {
  const log = fs.readFileSync(path.join(ROOT, "gno/deploy-log.jsonl"), "utf8").trim().split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((o) => o && o.chain === "gnoland-1");
  const txs = log.map((o) => ({ step: o.step.replace(/^mainnet:/, ""), ok: o.ok, height: o.height, hash: o.hash, gasUsed: o.gasUsed, fee: o.fee }));
  const now = await mainnetApi().read();
  const start = 50_000_000;
  return { chain: MAINNET.chain, rpc: MAINNET.rpc, gnoweb: MAINNET.gnoweb, deployer: MAINNET.deployer, height: now.height, balance: now.balance, spent: now.balance != null ? start - now.balance : null, start,
    packages: now.packages.map((p) => ({ name: p.name, path: p.path, link: p.link, live: p.live, storageBytes: p.storage ? p.storage.bytes : null, deposit: p.storage ? p.storage.deposit : null, tx: txs.find((t) => t.step === "addpkg " + p.path && t.ok) || null })),
    txs, fees: txs.reduce((s, t) => s + (t.fee || 0), 0), ecologyClaims: now.ecologyClaims || [], hashchainClaims: now.hashchainClaims || [] };
}
