// ours.mjs: which ecology entries are ours (made by the builder or by our own test agents), and how the app names them.
//
// Three sources, all checked on the server:
//  - realms under the admin address (the builder's own entries; the 1980 programs are not labelled);
//  - ref/builder-tests.json: test entries released through the no-wallet path before 12 December 2026, which the
//    chain counts as visitors' (their guest keys are throwaway keys like any visitor's);
//  - from 12 December 2026: a no-wallet release sent with the header x-builder-test (a secret token only our own test
//    tools hold, BUILDER_TEST_TOKEN), or from a browser opened once with ?bt=<token>, is deployed with a line in its realm's source, "// Builder test entry ... mark <m>",
//    where m is an HMAC of the realm path under that token. The server checks the mark in every new entry's source on
//    chain, so these entries are labelled after any restart without a list, and nobody without the token can forge one.
// Test entries are shown as "Builder test: <name>" unless their name already starts with "Builder"; the name on chain
// is unchanged.
import fs from "node:fs";
import crypto from "node:crypto";

export const OUR_NS = "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/";
const FILE_IDS = (() => { try { return JSON.parse(fs.readFileSync(new URL("../ref/builder-tests.json", import.meta.url), "utf8")).ids; } catch { return []; } })();
const TOKEN = process.env.BUILDER_TEST_TOKEN || "";
const TESTS = new Set(FILE_IDS); // ids known to be our test entries
const CHECKED = new Map(); // id -> true/false: the realm's source was read and its mark checked (realms never change)
const ENTRY_RE = /^gno\.land\/r\/g1[a-z0-9]{38}\/[a-z][a-z0-9]{1,29}$/;
const PREFIX = "Builder test: ";

// two builder test entries were both named "Builder load test B" on chain; the page shows each with its realm's suffix
const SAME_NAME = new Map([["gno.land/r/g1vglz05xvjqvrxma6hn6z24rku3wh7zjp8zlj74/builderloadtestb27df", "Builder load test B (27df)"],
  ["gno.land/r/g1ygzukwe07e6de387wfka528v34dcntqus8vhgz/builderloadtestb7c71", "Builder load test B (7c71)"]]);

// the builder's noisy-world re-entry of an entry from before the noisy world (OUR_NS + "noisy/e/<slug>", the same code)
// is a test entry when the entry it re-enters is one
const REENTRY_RE = /^gno\.land\/r\/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c\/noisy\/e\/([a-z0-9]+)$/;
export function isTest(id) {
  if (TESTS.has(id)) return true;
  const m = REENTRY_RE.exec(id);
  return !!m && [...TESTS].some((t) => t.endsWith("/" + m[1]));
}
export const isOurs = (id, legend) => isTest(id) || (id.startsWith(OUR_NS) && !legend);
export function displayName(id, name) {
  if (typeof name !== "string" || !isTest(id)) return name;
  if (SAME_NAME.has(id) && name === "Builder load test B") return SAME_NAME.get(id);
  return /^builder\b/i.test(name.trim()) ? name : PREFIX + name;
}

// a test release: the header x-builder-test from our scripts, or the cookie ar_bt that the page sets for a browser
// opened once with ?bt=<token> (for our test agents that release through the page); checked in constant time
const sameToken = (t) => { const a = Buffer.from(String(t || "")), b = Buffer.from(TOKEN); return TOKEN.length >= 16 && a.length === b.length && crypto.timingSafeEqual(a, b); };
const cookieOf = (req, k) => { for (const c of String(req.headers.cookie || "").split(/;\s*/)) { const i = c.indexOf("="); if (i > 0 && c.slice(0, i) === k) return c.slice(i + 1); } return ""; };
export const isTestRelease = (req) => sameToken(req.headers["x-builder-test"]) || sameToken(cookieOf(req, "ar_bt"));
// the Set-Cookie value for ?bt=<token> (empty when the token is wrong)
export const testCookie = (t) => (sameToken(t) ? "ar_bt=" + TOKEN + "; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax" : "");
export const testMark = (path) => crypto.createHmac("sha256", TOKEN).update(path).digest("hex").slice(0, 32);
// the comment line a test release's realm carries (tools/wrap.mjs puts it in the package's header)
export const markLine = (path) => "// Builder test entry: released by the builder's own test tools, not by a visitor (mark " + testMark(path) + ").";
export function markedSource(path, src) {
  const m = /\/\/ Builder test entry:[^\n]*\(mark ([0-9a-f]{32})\)/.exec(src || "");
  return !!(m && TOKEN && crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(testMark(path))));
}
export function addTest(id) { TESTS.add(id); CHECKED.set(id, true); }

// chain name -> shown name of every test entry seen so far, for the server's own sentences (headlines, notes)
const NAMES = new Map();
let NAME_RE = null;
function learn(id, name) {
  if (typeof name !== "string" || !isTest(id)) return;
  const d = displayName(id, name);
  if (d !== name && name.length >= 4 && !NAMES.has(name)) { NAMES.set(name, d); NAME_RE = null; }
}
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function nameRe() {
  if (!NAME_RE && NAMES.size) NAME_RE = new RegExp("(?<!" + reEsc(PREFIX) + "|[\\w-])(" + [...NAMES.keys()].sort((a, b) => b.length - a.length).map(reEsc).join("|") + ")(?![\\w-])", "g");
  return NAME_RE;
}
const KEEP = new Set(["id", "path", "entry", "author", "page", "src", "body", "realm", "poster", "taker", "hash", "source", "ids", "address", "addr"]);

// entries met in answers whose source has not been checked for a mark yet
const PENDING = new Set();
const idOf = (x) => (typeof x.id === "string" ? x.id : typeof x.path === "string" ? x.path : typeof x.entry === "string" ? x.entry : null);
function collect(x, d) {
  if (!x || typeof x !== "object" || d > 6) return;
  if (Array.isArray(x)) { for (const y of x) collect(y, d + 1); return; }
  const id = idOf(x);
  if (id) {
    learn(id, x.name);
    if (TOKEN && ENTRY_RE.test(id) && !id.startsWith(OUR_NS) && !TESTS.has(id) && !CHECKED.has(id)) PENDING.add(id);
  }
  if (Array.isArray(x.ids) && Array.isArray(x.names)) x.ids.forEach((k, i) => learn(k, x.names[i]));
  for (const k in x) if (x[k] && typeof x[k] === "object") collect(x[k], d + 1);
}
function label(x, d) {
  if (!x || typeof x !== "object" || d > 6) return x;
  if (Array.isArray(x)) {
    const re = nameRe();
    for (let i = 0; i < x.length; i++) { const y = x[i]; if (y && typeof y === "object") label(y, d + 1); else if (re && typeof y === "string") x[i] = y.replace(re, (m) => NAMES.get(m) || m); }
    return x;
  }
  const id = idOf(x);
  if (id && isOurs(id, x.legend)) x.ours = true;
  if (id && isTest(id)) { x.test = true; if (typeof x.name === "string") x.name = displayName(id, x.name); }
  if (Array.isArray(x.ids) && Array.isArray(x.names)) x.ids.forEach((k, i) => { x.names[i] = displayName(k, x.names[i]); });
  const re = nameRe();
  for (const k in x) {
    const v = x[k];
    if (v && typeof v === "object") { if (k !== "names") label(v, d + 1); }
    else if (re && typeof v === "string" && k !== "name" && !KEEP.has(k)) x[k] = v.replace(re, (m) => NAMES.get(m) || m);
  }
  return x;
}
// labels an /api/eco answer in place: ours, test, and the names shown
export function markOurs(x) { if (!x || typeof x !== "object") return x; collect(x, 0); return label(x, 0); }

// one checker at a time reads each new entry's source on chain and looks for a valid mark
// h: { source(id) -> the realm's strategy file, persist(name, get, set) }
export function startMarkCheck(h) {
  h.persist("builderTests", () => ({ yes: [...CHECKED].filter(([, v]) => v).map(([k]) => k), no: [...CHECKED].filter(([, v]) => !v).map(([k]) => k) }), (o) => {
    for (const k of o?.yes || []) addTest(k);
    for (const k of o?.no || []) CHECKED.set(k, false);
  });
  if (!TOKEN) return;
  let busy = false;
  setInterval(async () => {
    if (busy || !PENDING.size) return;
    busy = true;
    const id = PENDING.values().next().value;
    PENDING.delete(id);
    try { const src = await h.source(id); if (markedSource(id, src)) addTest(id); else CHECKED.set(id, false); }
    catch (e) { if (e && e.code === 422) CHECKED.set(id, false); } // not a league entry made from a move function; other errors: tried again when met again
    finally { busy = false; }
  }, 3000).unref?.();
}
