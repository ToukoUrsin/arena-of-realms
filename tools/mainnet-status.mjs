// mainnet-status.mjs: writes the round's mainnet-status.md from numbers.json (mainnet) and ref/mainnet/chain-state.json
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const M = JSON.parse(fs.readFileSync(path.join(ROOT, "numbers.json"), "utf8")).mainnet;
const ST = fs.existsSync(path.join(ROOT, "ref/mainnet/chain-state.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "ref/mainnet/chain-state.json"), "utf8")).done : {};
const g = (u) => (u / 1e6).toFixed(3);
const L = ["# Mainnet status (Gno.land, gnoland-1)", "", "Read from rpc.gno.land at block " + (M.height || "?") + " (numbers.json `mainnet`). Deployer " + M.deployer + " (key tavern, the same key as on Onyx). GNOT left: **" + g(M.balance) + "** of " + g(M.start) + " (spent " + g(M.spent) + ": fees " + g(M.fees) + ", the rest storage deposits and bonds out).", "",
  "| package | gnoweb | state | submitted (block, tx) | deposit locked |", "|---|---|---|---|---|",
  ...M.packages.map((p) => "| " + p.path + " | " + p.link + " | " + (p.live ? "enabled" : p.tx ? "waiting for gno.land's package approval" : "not submitted yet") + " | " + (p.tx ? p.tx.height + ", " + p.tx.hash : "") + " | " + (p.deposit != null ? g(p.deposit) + " GNOT (" + p.storageBytes + " bytes)" : "") + " |"),
  "", "## Transactions", "", "| step | block | tx | gas | fee (GNOT) | ok |", "|---|---|---|---|---|---|",
  ...M.txs.map((t) => "| " + t.step + " | " + t.height + " | " + t.hash + " | " + t.gasUsed + " | " + g(t.fee || 0) + " | " + t.ok + " |"),
  "", "## Claims on mainnet", "", ...(M.ecologyClaims.length ? M.ecologyClaims.map((c) => "- checked/ecology claim " + c.id + " (" + c.topic + ", " + c.members + " programs, generations " + c.base + " to " + (c.base + c.steps) + "): " + c.status + ", posted at block " + c.posted + ", open until " + c.until) : ["- none yet"]),
  ...(M.hashchainClaims.length ? M.hashchainClaims.map((c) => "- checked/hashchain claim " + c.id + ": " + c.status + (c.struckAt ? ", struck at block " + c.struckAt + " by " + c.challenger : "")) : []),
  "", "## Steps of tools/mainnet-chain.mjs (ref/mainnet/chain-state.json)", "", "```", JSON.stringify(ST, null, 1), "```", "",
  "What runs only on Onyx, and why: releases of visitors' programs, the daily game's board, the page's test lies and the bounty. Mainnet has no faucet, and each lie or release locks real storage deposits from the 50 GNOT the organizer sent; the mainnet build has one world (clean) because the noisy league and the old arena/second realms would cost 18 GNOT of deposits."];
fs.writeFileSync("/bulk2/runs/hackathons-pipeline/events/dorahacks-gnome-tavern/upgrade/round12/mainnet-status.md", L.join("\n") + "\n");
console.log("mainnet-status.md written");
