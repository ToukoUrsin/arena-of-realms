#!/usr/bin/env node
// tools/eco-snap.mjs: bake the app's last good chain reads into the image (ref/eco-state/snap.json).
// The server serves this copy, labelled "as of block N", when no RPC answers right after a boot
// (app/eco.mjs, snap). Run before a deploy:  node tools/eco-snap.mjs [https://hk-gnome-tavern-eco.fly.dev]
import fs from "node:fs";
const base = (process.argv[2] || "https://hk-gnome-tavern-eco.fly.dev").replace(/\/$/, "");
const r = await fetch(base + "/api/eco/snapshot", { signal: AbortSignal.timeout(30_000) });
if (!r.ok) throw new Error(base + "/api/eco/snapshot: HTTP " + r.status);
const s = await r.json();
const keys = Object.keys(s);
if (!keys.includes("eco-state") || !keys.includes("eco-hist")) throw new Error("the snapshot lacks eco-state or eco-hist: " + keys.join(", "));
const out = new URL("../ref/eco-state/snap.json", import.meta.url);
fs.writeFileSync(out, JSON.stringify(s));
console.log("wrote", out.pathname, keys.length, "reads,", fs.statSync(out).size, "bytes, heights", [...new Set(keys.map((k) => s[k].height))].join(","));
