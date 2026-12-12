#!/usr/bin/env node
// parity.mjs: checks that tools/ecodry's native forecast (tools/native) gives exactly the
// GnoVM forecast. For each program it runs tools/ecodry twice on the same chain state, once
// with the matches compiled to Go and once with --gnovm (the GnoVM filetest), and compares
// every forecast seed's match results (8 clean seeds and 4 noisy ones: for each match the
// program's points, the opponent's points and the moves). A program both runs refuse must be
// refused at the same stage.
//
//   node tools/native/parity.mjs --state state.json --programs programs.json --out parity.json [--jobs 8]
//
// programs.json: [{"label", "name", "body", "from"}]. Env: as tools/ecodry, plus ECODRY_NATIVE.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const opt = {};
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) opt[a[i].slice(2)] = a[++i];
const progs = JSON.parse(fs.readFileSync(opt.programs, "utf8"));
const JOBS = Number(opt.jobs || 4);
const ADMIN = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";

function ecodry(p, k, extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "parity-"));
  fs.writeFileSync(path.join(dir, "body"), p.body);
  const args = ["--name", p.name, "--slug", "parity" + k, "--author", ADMIN, "--body-file", path.join(dir, "body"), "--state", opt.state, "--json", "--trials", ...extra];
  return new Promise((res) => execFile(path.join(ROOT, "tools/ecodry"), args, { maxBuffer: 64 << 20, env: process.env }, (e, out) => {
    fs.rmSync(dir, { recursive: true, force: true });
    try { res(JSON.parse(out.trim().split("\n").pop())); } catch { res({ ok: false, stage: "no output", error: String(out).slice(-300) }); }
  }));
}
const brief = (r) => ({ ok: r.ok, stage: r.stage, line: r.line, cpuMs: r.cpuMs, native: r.native, gas: r.gas && (r.gas.match || r.gas.filetest), error: r.ok ? undefined : String(r.error).slice(0, 160) });
const rows = new Array(progs.length);
let next = 0;
async function worker() {
  while (next < progs.length) {
    const k = next++, p = progs[k];
    const [n, g] = await Promise.all([ecodry(p, k, []), ecodry(p, k, ["--gnovm"])]);
    let same, what;
    if (n.ok && g.ok) {
      const a = JSON.stringify([n.trials, n.ntrials]), b = JSON.stringify([g.trials, g.ntrials]);
      same = a === b; what = same ? "every match of " + n.trials.length + " clean and " + (n.ntrials || []).length + " noisy seeds" : "trials differ";
      if (same && JSON.stringify(n.replay.runs) !== JSON.stringify(g.replay.runs)) { same = false; what = "replays differ"; }
    } else if (!n.ok && !g.ok) {
      // a crash: GnoVM names the user's line only for some panics, so the stage is compared, and both lines are kept
      same = n.stage === g.stage && (n.stage === "run" || (n.line ?? null) === (g.line ?? null));
      what = "both refused at " + n.stage + (n.stage === "run" ? " (line " + (n.line ?? "not named") + " native, " + (g.line ?? "not named") + " GnoVM)" : n.line ? " line " + n.line : "") + (n.stage === g.stage ? "" : " / GnoVM at " + g.stage);
    }
    else { same = false; what = "one ran, one refused"; }
    rows[k] = { label: p.label, from: p.from, name: p.name, same, what, native: brief(n), gnovm: brief(g) };
    console.error((same ? "same " : "DIFF ") + p.label + ": " + what + " (native " + n.cpuMs + " ms, gnovm " + g.cpuMs + " ms)");
  }
}
await Promise.all(Array.from({ length: JOBS }, worker));
const ok = rows.filter((r) => r.same).length;
const cpu = (k) => rows.filter((r) => r.native.ok && r.gnovm.ok && r.native.native && r.native.native.used).map((r) => r[k].cpuMs).sort((a, b) => a - b);
const med = (xs) => xs.length ? xs[Math.floor(xs.length / 2)] : null;
const st = JSON.parse(fs.readFileSync(opt.state, "utf8"));
const res = { checked: new Date().toISOString(), chain: { clean: { members: st.cells.members.length, done: st.cells.done }, noisy: st.noisy ? { members: st.noisy.cells.members.length, done: st.noisy.cells.done } : null },
  seeds: { clean: Number(process.env.ECODRY_SEEDS || 8), noisy: Number(process.env.ECODRY_NOISY_SEEDS || 4) }, programs: rows.length, same: ok, differ: rows.length - ok,
  cpuMsMedian: { native: med(cpu("native")), gnovm: med(cpu("gnovm")), note: "processor time of tools/ecodry's child processes for programs both runs played (native: type check, compile, link, matches, gas estimate; GnoVM: type check and the filetest), not counting the replay in JavaScript, on the machine this ran on with " + JOBS + " checks at a time" },
  rows };
fs.writeFileSync(opt.out, JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify({ programs: res.programs, same: res.same, differ: res.differ, cpuMsMedian: res.cpuMsMedian }));
