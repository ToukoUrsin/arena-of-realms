// strike-numbers.mjs: the "Strike a lie" part of numbers.json (tools/numbers.mjs): the measured gas of single-interval
// re-runs (ref/strike/gas.json, tools/strike-gas.mjs; ref/strike/bound.json, tools/strike-bound.mjs) and the tally of
// checked/hashchain read from the chain and the tx indexer now.
import fs from "node:fs";
import path from "node:path";
import * as S from "./strike-core.mjs";

const OURS = new Set(["g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c", "g147d0z668v6fdul728uj3zxv5ct6yvxuna84xfd", "g1t4apr8y052jnpdhzwzla0ewt08kkecvp6drxrj", "g1tsk0tprfgca6zxfza9efem3ycdtmjxc53wg67n", "g1f2gxsgygzpazj43yzjjkvvlemy4czdk2aj5ks7", "g1qnmntc3ld8az3ndq0snvszmg62f5gktflfdf5y"]);
export async function strikeNumbers(ROOT, extraOurs = []) {
  for (const a of extraOurs) OURS.add(a);
  const read = (f) => (fs.existsSync(path.join(ROOT, f)) ? JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")) : null);
  const R = S.reader(), n = await R.count(), height = await R.height(), claims = [];
  for (let i = 0; i < n; i++) claims.push(await R.claim(i));
  const txs = await R.txs(claims.length ? claims[0].posted : 0);
  const memoOf = (pred) => (txs.find((t) => (t.messages || []).some((m) => pred(m.value || {}, t))) || {});
  const kind = (addr, memo = "") => (OURS.has(addr) || /\(Arena of Realms, ours\)/.test(memo) ? "ours" : /guest key held by hk-gnome-tavern-eco/.test(memo) ? "guest" : "other");
  const struck = claims.filter((c) => c.status === "struck");
  const strikeTx = (c) => memoOf((v, t) => v.func === "Check" && t.block_height === c.struckAt && v.caller === c.challenger && +v.args?.[0] === c.id);
  const lies = claims.filter((c) => { if (c.status === "struck") return true; const p = S.postOf(c, txs); return p && S.verdict(p).interval >= 0; });
  const d = struck.map((c) => c.struckAt - c.posted).sort((a, b) => a - b);
  const by = {};
  for (const c of struck) { const k = kind(c.challenger, strikeTx(c).memo); by[c.challenger] = by[c.challenger] || { kind: k, strikes: 0 }; by[c.challenger].strikes++; }
  const sg = struck.filter((c) => c.every === 1000).map((c) => +strikeTx(c).gas_used).filter(Boolean).sort((a, b) => a - b);
  const posts = txs.filter((t) => t.messages?.length === 1 && t.messages[0].value?.func === "Post").map((t) => +t.gas_used).sort((a, b) => a - b);
  const bountyLies = claims.filter((c) => /bounty/.test(memoOf((v, t) => v.func === "Post" && t.block_height === c.posted && v.args?.[3] === c.final).memo || "")).length;
  const med = (xs) => (xs.length ? (xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2) : null);
  const vals = Object.values(by);
  return {
    realm: S.HASHCHAIN, height, rules: { window: S.WINDOW, minBond: S.MIN_BOND, maxEvery: S.MAX_EVERY, maxPoints: S.MAX_POINTS, lieSteps: S.STEPS, lieEvery: S.EVERY, txGasCap: S.TX_GAS_CAP },
    tally: { claims: claims.length, lies: lies.length, struck: struck.length, medianBlocksToStrike: med(d), blocksToStrike: d.length ? { min: d[0], max: d.at(-1) } : null,
      strikers: vals.length, strikersOurs: vals.filter((x) => x.kind === "ours").length, strikersGuest: vals.filter((x) => x.kind === "guest").length, strikersOther: vals.filter((x) => x.kind === "other").length,
      strikesOurs: vals.filter((x) => x.kind === "ours").reduce((s, x) => s + x.strikes, 0), strikesGuest: vals.filter((x) => x.kind === "guest").reduce((s, x) => s + x.strikes, 0),
      strikesOther: vals.filter((x) => x.kind === "other").reduce((s, x) => s + x.strikes, 0), bountyLies },
    strikeGas: sg.length ? { n: sg.length, min: sg[0], median: med(sg), max: sg.at(-1) } : null,
    postGas: posts.length ? { n: posts.length, min: posts[0], median: med(posts), max: posts.at(-1) } : null,
    hashchain: read("ref/strike/gas.json")?.hashchain || null,
    bound: read("ref/strike/bound.json"),
    reader: read("ref/strike/reader.json"),
    watcherTest: read("ref/strike/watcher-test.json"),
  };
}
