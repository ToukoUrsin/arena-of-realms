// strike-numbers.mjs: the "Strike a lie" part of numbers.json (tools/numbers.mjs): the measured gas of single-interval
// re-runs (ref/strike/gas.json, tools/strike-gas.mjs; ref/strike/bound.json, tools/strike-bound.mjs) and the tally of
// checked/hashchain read from the chain and the tx indexer now.
import fs from "node:fs";
import path from "node:path";
import * as S from "./strike-core.mjs";

export async function strikeNumbers(ROOT) {
  const read = (f) => (fs.existsSync(path.join(ROOT, f)) ? JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")) : null);
  const R = S.reader(), n = await R.count(), height = await R.height(), claims = [];
  for (let i = 0; i < n; i++) claims.push(await R.claim(i));
  const txs = await R.txs(claims.length ? claims[0].posted : 0);
  const memoOf = (pred) => (txs.find((t) => (t.messages || []).some((m) => pred(m.value || {}, t))) || {});
  const kind = S.kindOf;
  const struck = claims.filter((c) => c.status === "struck");
  const strikeTx = (c) => memoOf((v, t) => v.func === "Check" && t.block_height === c.struckAt && v.caller === c.challenger && +v.args?.[0] === c.id);
  const lies = claims.filter((c) => { if (c.status === "struck") return true; const p = S.postOf(c, txs); return p && S.verdict(p).interval >= 0; });
  const d = struck.map((c) => c.struckAt - c.posted).sort((a, b) => a - b);
  const by = {};
  for (const c of struck) { const tx = strikeTx(c), k = kind(c.challenger, tx.hash ? tx.memo || "" : undefined); by[c.challenger] = by[c.challenger] || { kind: k, strikes: 0 }; by[c.challenger].strikes++; }
  const sg = struck.filter((c) => c.every === 1000).map((c) => +strikeTx(c).gas_used).filter(Boolean).sort((a, b) => a - b);
  const posts = txs.filter((t) => t.messages?.length === 1 && t.messages[0].value?.func === "Post").map((t) => +t.gas_used).sort((a, b) => a - b);
  const bountyLies = claims.filter((c) => /bounty/.test(memoOf((v, t) => v.func === "Post" && t.block_height === c.posted && v.args?.[3] === c.final).memo || "")).length;
  const med = (xs) => (xs.length ? (xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2) : null);
  const vals = Object.values(by);
  // the catch gas: what a strike of the current test lie (S.STEPS hashes) used on chain, median over every such strike;
  // the one number the page and the README give for a catch
  const cur = struck.filter((c) => c.steps === S.STEPS && c.every === S.EVERY).map((c) => +strikeTx(c).gas_used).filter(Boolean).sort((a, b) => a - b);
  // the reading realm: live once Onyx's approver has enabled it
  const READER = "gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders";
  let readerLive = false, readerCount = 0;
  try { readerLive = (await R.abci("vm/qfile", READER)).length > 0; if (readerLive) readerCount = +String(await R.abci("vm/qeval", READER + ".Count()")).replace(/[^0-9]/g, "") || 0; } catch {}
  return {
    realm: S.HASHCHAIN, height, rules: { backstopAfter: S.BACKSTOP, window: S.WINDOW, minBond: S.MIN_BOND, maxEvery: S.MAX_EVERY, maxPoints: S.MAX_POINTS, lieSteps: S.STEPS, lieEvery: S.EVERY, txGasCap: S.TX_GAS_CAP },
    tally: { claims: claims.length, lies: lies.length, struck: struck.length, medianBlocksToStrike: med(d), blocksToStrike: d.length ? { min: d[0], max: d.at(-1) } : null,
      strikers: vals.length, strikersOurs: vals.filter((x) => x.kind === "ours").length, strikersGuest: vals.filter((x) => x.kind === "guest").length, strikersOther: vals.filter((x) => x.kind === "other").length, strikersUnread: vals.filter((x) => x.kind === "unread").length,
      strikesOurs: vals.filter((x) => x.kind === "ours").reduce((s, x) => s + x.strikes, 0), strikesGuest: vals.filter((x) => x.kind === "guest").reduce((s, x) => s + x.strikes, 0),
      strikesOther: vals.filter((x) => x.kind === "other").reduce((s, x) => s + x.strikes, 0), bountyLies },
    strikeGas: sg.length ? { n: sg.length, min: sg[0], median: med(sg), max: sg.at(-1) } : null,
    postGas: posts.length ? { n: posts.length, min: posts[0], median: med(posts), max: posts.at(-1) } : null,
    hashchain: read("ref/strike/gas.json")?.hashchain || null,
    bound: read("ref/strike/bound.json"),
    ecologyNow: await (async () => {
      // Tit for Tat (league member 0, 1980/tft) in the final state of each world's latest live population claim of checked/ecology
      try {
        const ECO = "gno.land/r/" + S.ADMIN + "/checked/ecology", RE = S.reader({ realm: ECO });
        const head = JSON.parse(RE.unq(await RE.abci("vm/qeval", ECO + ".ClaimsJSON(0,0)"))), cl = [];
        for (let i = 0; i < head.len; i += 25) cl.push(...JSON.parse(RE.unq(await RE.abci("vm/qeval", ECO + ".ClaimsJSON(" + i + ",25)"))).claims);
        const out = {};
        for (const w of ["clean", "noisy"]) {
          const c = cl.filter((x) => x.world === w && x.kind === "population" && x.status !== "struck" && x.status !== "void").sort((a, b) => b.seq - a.seq)[0];
          if (!c) continue;
          const b = Buffer.from(c.final, "hex"), k = c.members.indexOf(0);
          const share = k >= 0 ? Number(b.readBigUInt64BE(24 * k)) / 2 ** 40 : null;
          out[w] = { claim: c.id, generation: c.base + c.steps, programs: c.members.length, tftShare: share == null ? null : Math.round(share * 1e4) / 1e4, tftExtinctGen: k >= 0 ? b.readInt32BE(24 * k + 20) : null };
        }
        return out;
      } catch (e) { return { error: String(e.message || e).slice(0, 120) }; }
    })(),
    catchGas: cur.length ? { gasUsed: Math.round(med(cur)), n: cur.length, steps: S.STEPS, basis: "median gas of the on-chain strikes of " + S.STEPS.toLocaleString("en") + "-hash test lies" } : null,
    reader: (() => { const r = read("ref/strike/reader.json"); return r ? { ...r, live: readerLive, count: readerCount, summary: readerLive ? "Live on Onyx (submitted at block " + r.submitted.height.toLocaleString("en") + "; records so far: " + readerCount + "). Tested in a filetest and on a local gnodev chain (refused while Open, recorded once Final, refused when Struck or Void)." : r.summary } : null; })(),
    watcherTest: read("ref/strike/watcher-test.json"),
  };
}
