#!/usr/bin/env node
// noisy-reentries: writes the builder's re-entries of the clean league's entries
// into the noisy league. Every entry of gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1 up to
// block 1,781,600 was the builder's own (two demos and the builder's test and
// test-agent entries; see docs/ecology-status.md). A realm can enter a league
// only from its own code, and those realms call only ecoleague/v1, so for the
// noisy world the builder deploys each one's code again, unchanged but for the
// package name and Enter, under gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/e/<slug>, where it
// enters gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league. The sources come from the chain
// (ref/noisy/v1-entries.json, vm/qfile).
//
//   node tools/noisy-reentries.mjs   (writes gno/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/e/*)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
const inp = JSON.parse(fs.readFileSync(path.join(ROOT, "ref/noisy/v1-entries.json"), "utf8"));
const out = [];
for (const id of inp.order) {
  const slug = id.split("/").pop();
  const file = Object.keys(inp.files).find((k) => k.startsWith(id + "/"));
  let s = inp.files[file];
  const pkg = "gno.land/r/" + ADM + "/noisy/e/" + slug;
  const must = (re, to) => { if (!re.test(s)) throw new Error(id + ": " + re); s = s.replace(re, to); };
  must(/^\/\/ Package (\w+) is /m, "// Package $1 is the builder's re-entry, in the noisy world, of " + id + ":\n// the same code, entering gno.land/r/" + ADM + "/noisy/league. It is ");
  must(new RegExp('"gno\\.land/r/' + ADM + '/ecoleague/v1"'), 'league "gno.land/r/' + ADM + '/noisy/league"');
  must(/\/\/ Enter puts this strategy[\s\S]*$/, "// Enter puts this strategy in the queue of the noisy league.\nfunc Enter(cur realm) int {\n\treturn league.Enter(cross(cur), strategy{})\n}\n");
  const dir = path.join(ROOT, "gno/r", ADM, "noisy/e", slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, slug + ".gno"), s);
  fs.writeFileSync(path.join(dir, "gnomod.toml"), 'module = "' + pkg + '"\ngno = "0.9"\n');
  out.push({ of: id, path: pkg });
}
console.log(JSON.stringify(out, null, 1));
