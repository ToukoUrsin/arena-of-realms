// attribution: every key we hold is ours or a page test key whether or not the memo was read; unknown memo is never "other"
import * as S from "../tools/strike-core.mjs";
const ours = ["g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c","g1f2gxsgygzpazj43yzjjkvvlemy4czdk2aj5ks7","g17xuvuyasrey5w5n7wj2vxlsmv2z85a9zgmj8pw","g1s397f3slsrefputpf4q2famsdh6m55k7r370y5","g1f9qkrasry6nafy39kth7v3s2a4qha9e4phxgfj","g1ln4kpa4g9vk9rws5def5s36dy6ehknmw0ac0f2"];
const page = ["g1qpyf44avtfne7xw8k5td77u8t3ej82rfngnyyv","g1ny9a2uq0peuz0fvre34m4pzshzd9ml76dp48e4","g1gecpgn4e3q75mxwzrdccs0gy6eg0a54uspfw5f","g15whjr82ulc45lqaw6wwjhz7fu903uuh2yrpnch","g14qktjluthrvtsnfzew9sm5fkfjp8tt2d7ku8ws"];
let bad = 0;
for (const a of ours) for (const m of [undefined, "", "x"]) if (S.kindOf(a, m) !== "ours") { bad++; console.log("FAIL ours", a, m); }
for (const a of page) for (const m of [undefined, ""]) if (S.kindOf(a, m) !== "guest") { bad++; console.log("FAIL page", a, m); }
if (S.kindOf("g1stranger", undefined) !== "unread") { bad++; console.log("FAIL unread"); }
if (S.kindOf("g1stranger", "") !== "other") { bad++; console.log("FAIL other"); }
if (S.kindOf("g1stranger", "x (Arena of Realms, ours)") !== "ours") { bad++; console.log("FAIL memo ours"); }
// live: the chain's strikers, with and without memos
const R = S.reader(), n = await R.count(), cl = []; for (let i = 0; i < n; i++) cl.push(await R.claim(i));
const struck = cl.filter((c) => c.status === "struck"), kinds = {}, kindsNoMemo = {};
const txs = await R.txs(cl[0].posted);
for (const c of struck) { const t = txs.find((x) => x.block_height === c.struckAt && (x.messages || []).some((m) => m.value?.caller === c.challenger)); kinds[S.kindOf(c.challenger, t ? t.memo || "" : undefined)] = (kinds[S.kindOf(c.challenger, t ? t.memo || "" : undefined)] || 0) + 1; const k2 = S.kindOf(c.challenger, undefined); kindsNoMemo[k2] = (kindsNoMemo[k2] || 0) + 1; }
console.log(JSON.stringify({ struck: struck.length, kinds, kindsNoMemo }));
console.log(bad ? "FAILED " + bad : "PASS");
process.exit(bad ? 1 : 0);
