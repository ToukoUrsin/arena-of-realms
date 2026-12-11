// claims-parity.mjs: tools/claims.mjs against the realm.
//   node tools/claims-parity.mjs            the fixture: gno/tests/eco15_claimsfixture prints a league's
//                                           cells and checked/ecology's Prepare output (replays of two
//                                           entries, population claims 0-2); this recomputes every final
//                                           state and leaf from the cells and compares them byte for byte.
//   node tools/claims-parity.mjs --live     Onyx: for every entry of both worlds, the JS replay's final
//                                           shares, peaks, peak generations and extinction generations
//                                           against ecology/v2's and noisy/replay's runs (ReplayJSON).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import * as C from "./claims.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
let bad = 0;
const ok = (cond, what) => { if (!cond) { bad++; console.log("DIFF", what); } return cond; };

if (!process.argv.includes("--live")) {
  const f = fs.readFileSync(path.join(ROOT, "gno/tests/eco15_claimsfixture/filetests/eco15_claimsfixture_filetest.gno"), "utf8");
  const out = Object.fromEntries(f.slice(f.indexOf("// Output:")).split("\n").slice(1).filter(Boolean).map((l) => { const [k, ...v] = l.slice(3).split(" "); return [k, v]; }));
  const L = C.league(JSON.parse(out.cells.join(" ")));
  let n = 0;
  for (const l of [15, 16]) {
    const r = C.replay(L, l), [fin, lv] = out["replay" + l];
    ok(C.hex(r.final) === fin, "replay " + l + " final"); ok(C.csv(r.leaves) === lv, "replay " + l + " leaves"); n++;
  }
  let p = null;
  for (let s = 0; s < 3; s++) {
    p = C.population(L, p);
    const [fin, lv] = out["population" + s];
    ok(C.hex(p.final) === fin, "population " + s + " final"); ok(C.csv(p.leaves) === lv, "population " + s + " leaves"); n++;
  }
  console.log(bad ? "FAIL" : "ok", n, "claims (2 replays, 3 population runs): final states and", 21 * 2 + 41 * 3, "leaves equal to the realm's Prepare");
} else {
  const RPC = process.env.GNO_RPC || "https://rpc.apollo-validator.eu/gnoland-onyx/";
  const q = (pkg, expr) => {
    const s = execFileSync(process.env.GNOKEY || "gnokey", ["query", "vm/qeval", "-data", pkg + "." + expr, "-remote", RPC], { maxBuffer: 64 << 20 }).toString();
    const m = /data: \("((?:[^"\\]|\\.)*)" string\)/s.exec(s);
    return JSON.parse(JSON.parse('"' + m[1] + '"'));
  };
  for (const [world, lg, rp] of [["clean", "ecoleague/v1", "ecology/v2"], ["noisy", "noisy/league", "noisy/replay"]]) {
    const L = C.league(q("gno.land/r/" + ADM + "/" + lg, "CellsJSON()"));
    let n = 0;
    for (let l = C.LEGENDS; l < L.done; l++) {
      if (L.benched(l)) continue;
      const id = L.members[l].id;
      let v2;
      try { v2 = q("gno.land/r/" + ADM + "/" + rp, "ReplayJSON(" + JSON.stringify(id) + ")"); } catch { console.log(world, id, "no run in", rp); continue; }
      if (!v2.done) { console.log(world, id, "run not finished in", rp); continue; }
      const st = C.decode(C.replay(L, l).final);
      v2.programs.forEach((p, k) => {
        // the JSON's shares are 9-decimal numbers: compared as the same decimals
        ok(Number(C.fixed(st.sh[k], 9)) === p.share && Number(C.fixed(st.pk[k], 9)) === p.peak && st.pg[k] === p.peakGen && st.bl[k] === p.extinctGen,
          world + " " + id + " program " + k + ": " + [C.fixed(st.sh[k], 9), C.fixed(st.pk[k], 9), st.pg[k], st.bl[k]] + " vs " + [p.share, p.peak, p.peakGen, p.extinctGen]);
      });
      n++;
    }
    console.log(world + ":", n, "entries; every program's share, peak, peak generation and extinction generation", bad ? "(see DIFF lines)" : "equal to " + rp + "'s run on Onyx");
  }
  console.log(bad ? "FAIL" : "ok");
}
process.exit(bad ? 1 : 0);
