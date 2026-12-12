#!/usr/bin/env node
// tools/humans-snap.mjs: bake the live daily-challenge board into the image (ref/eco-state/humans.json, kept out of git:
// it holds the names players typed). The app has no volume, so a deploy starts from a fresh disk; app/daily.mjs reads
// this file at boot. Run right before a deploy:  node tools/humans-snap.mjs [https://hk-gnome-tavern-eco.fly.dev]
import fs from "node:fs";
const base = (process.argv[2] || "https://hk-gnome-tavern-eco.fly.dev").replace(/\/$/, "");
const r = await fetch(base + "/api/eco/board/export", { signal: AbortSignal.timeout(30_000) });
if (r.status === 404) { console.error("the live app has no board export yet; nothing baked"); process.exit(0); }
if (!r.ok) throw new Error(base + "/api/eco/board/export: HTTP " + r.status);
const o = await r.json();
if (!Array.isArray(o.results) || !Array.isArray(o.days)) throw new Error("not a board export");
const out = new URL("../ref/eco-state/humans.json", import.meta.url);
fs.writeFileSync(out, JSON.stringify(o));
console.error("baked " + o.results.length + " games (" + o.results.filter((x) => x.name).length + " named) and " + o.days.length + " days into " + out.pathname);
