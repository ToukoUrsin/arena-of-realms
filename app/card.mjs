// card.mjs: a program's share card. GET /og.png?p=<id> draws a 1200x630 PNG (name, the plain-words
// first line of its code, its share in the clean and the noisy world from the claims, the block it
// entered at), and the page at ?p=<id> carries Open Graph tags that point to it, so a link posted
// anywhere shows the card. Without p: the app's own card. The SVG is drawn here and turned into a
// PNG by resvg (RESVG, a static binary in the image), with the DejaVu fonts of the image.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ID_RE = /^(?:1980\/[a-z]{2,30}|gno\.land\/r\/[a-z0-9_]+(?:\/[a-z0-9_]+){1,4})$/;
const xml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (f) => { f = +f; if (!(f > 0)) return "0%"; const p = f * 100; return p < 0.01 ? "under 0.01%" : (p >= 10 ? p.toFixed(1) : p.toFixed(2)) + "%"; };
const fmt = (n) => Number(n).toLocaleString("en-US");
// lines of at most n characters, cut at words; the last one ends with … when the text goes on
function wrap(s, n, max) {
  const out = [];
  let cur = "";
  for (const w of String(s || "").split(/\s+/).filter(Boolean)) {
    if ((cur + " " + w).trim().length <= n) cur = (cur + " " + w).trim();
    else { if (cur) out.push(cur); cur = w.length > n ? w.slice(0, n - 1) + "…" : w; }
    if (out.length === max) break;
  }
  if (out.length < max && cur) out.push(cur);
  if (out.length === max && out.join(" ").length < String(s).trim().length) out[max - 1] = out[max - 1].replace(/\s*\S*$/, "") + " …";
  return out.slice(0, max);
}
const world = (x) => !x ? { big: "not yet", small: "its claim is not posted yet" }
  : x.extinctGen >= 0 ? { big: "extinct", small: "at generation " + fmt(x.extinctGen) + (+x.peak > 0 ? ", after a peak of " + pct(x.peak) : "") }
  : { big: pct(x.share), small: "at generation " + fmt(x.gen) + (+x.peak > +x.share * 1.002 ? ", peak " + pct(x.peak) : "") };

export function cardSvg(d) {
  const nameL = wrap(d.name, 26, 2), ruleL = wrap(d.rule, 62, 3);
  const c = world(d.clean), n = world(d.noisy);
  let y = 150;
  const name = nameL.map((l, i) => `<text x="60" y="${y + i * 74}" font-size="64" font-weight="bold" fill="#1d1a14">${xml(l)}</text>`).join("");
  y += nameL.length * 74 + 4;
  const rule = ruleL.map((l, i) => `<text x="60" y="${y + i * 38}" font-size="28" fill="#4a4436">${xml(l)}</text>`).join("");
  const box = (x, label, w, accent) => `<rect x="${x}" y="400" width="520" height="140" rx="10" fill="#fffaf0" stroke="#d8cfbd"/>
<text x="${x + 24}" y="438" font-size="24" fill="#6b6352">${label}</text>
<text x="${x + 24}" y="498" font-size="54" font-weight="bold" fill="${accent}">${xml(w.big)}</text>
<text x="${x + 24}" y="528" font-size="20" fill="#6b6352">${xml(w.small)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="DejaVu Sans, sans-serif">
<rect width="1200" height="630" fill="#f4efe4"/>
<rect x="0" y="0" width="1200" height="10" fill="#b3412a"/>
<text x="60" y="70" font-size="24" font-weight="bold" fill="#b3412a" letter-spacing="2">ARENA OF REALMS</text>
<text x="372" y="70" font-size="24" fill="#6b6352">${xml(d.kicker || "a prisoner's dilemma program on gno.land")}</text>
${name}${rule}
${box(60, "Clean world", c, "#1d1a14")}${box(620, "Noisy world (1% of moves misread)", n, "#1d1a14")}
<text x="60" y="590" font-size="22" fill="#6b6352">${xml(d.foot || "")}</text>
</svg>`;
}
export function homeSvg(d) {
  const rows = (d.leaders || []).slice(0, 3).map((l, i) => `<text x="60" y="${430 + i * 40}" font-size="28" fill="#1d1a14">${xml(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="DejaVu Sans, sans-serif">
<rect width="1200" height="630" fill="#f4efe4"/>
<rect x="0" y="0" width="1200" height="10" fill="#b3412a"/>
<text x="60" y="70" font-size="24" font-weight="bold" fill="#b3412a" letter-spacing="2">ARENA OF REALMS</text>
<text x="60" y="170" font-size="60" font-weight="bold" fill="#1d1a14">Play the prisoner's dilemma</text>
<text x="60" y="240" font-size="60" font-weight="bold" fill="#1d1a14">against programs on gno.land.</text>
<text x="60" y="310" font-size="30" fill="#4a4436">Then turn the way you played into a program and see if it survives.</text>
${rows}
<text x="60" y="590" font-size="22" fill="#6b6352">${xml(d.foot || "")}</text>
</svg>`;
}

// h: { where(id), describe(id), live(), gnoweb, chain }
export function cardApi(h) {
  const RESVG = process.env.RESVG || "/usr/local/bin/resvg";
  const DIR = path.join(os.tmpdir(), "eco-og");
  fs.mkdirSync(DIR, { recursive: true });
  const cache = new Map();
  async function data(id) {
    if (!id) {
      const lv = await h.live().catch(() => null);
      const lead = (w, label) => { const p = (lv?.[w]?.programs || []).find((x) => x.extinctGen < 0); return p ? label + ": " + (p.legend ? h.legendName(p.id) : p.name) + " leads with " + pct(p.share) : null; };
      return { leaders: [lead("clean", "Clean world"), lead("noisy", "Noisy world")].filter(Boolean), foot: "Arena of Realms, on the gno.land testnet" + (lv?.height ? " · block " + fmt(lv.height) : "") };
    }
    const [w, d] = await Promise.all([h.where(id).catch(() => null), h.describe(id).catch(() => ({ name: "", rule: "" }))]);
    const c = w?.claims || {};
    return { id, name: d.name || id.split("/").pop(), rule: d.rule ? "“" + d.rule + "”" : id.startsWith("1980/") ? "One of the fifteen programs of Axelrod's 1980 tournament" : "",
      clean: c.clean, noisy: c.noisy, joined: w?.league?.joined || null,
      foot: (w?.league?.joined ? "Entered the league at block " + fmt(w.league.joined) + " · " : "") + "gno.land testnet (Onyx) · numbers from the chain's claims" };
  }
  function render(svg) {
    return new Promise((resolve, reject) => {
      const f = path.join(DIR, Math.random().toString(36).slice(2));
      fs.writeFileSync(f + ".svg", svg);
      execFile(RESVG, [f + ".svg", f + ".png"], { timeout: 10_000 }, (e) => {
        fs.rm(f + ".svg", { force: true }, () => {});
        if (e) return reject(new Error("resvg: " + String(e.message).slice(0, 200)));
        const b = fs.readFileSync(f + ".png"); fs.rm(f + ".png", { force: true }, () => {}); resolve(b);
      });
    });
  }
  async function png(id) {
    const k = id || "-", c = cache.get(k);
    if (c && Date.now() - c.t < 10 * 60_000) return c.b;
    const d = await data(id);
    const b = await render(id ? cardSvg(d) : homeSvg(d));
    cache.set(k, { t: Date.now(), b });
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    return b;
  }
  return {
    // GET /og.png[?p=<id>]
    async serve(req, res, url) {
      const id = url.searchParams.get("p") || "";
      if (id && !ID_RE.test(id)) { res.writeHead(400, { "content-type": "text/plain" }); return res.end("bad program id"); }
      try {
        const b = await png(id);
        res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=600", "content-length": b.length });
        res.end(b);
      } catch (e) { res.writeHead(503, { "content-type": "text/plain" }); res.end("no card: " + String(e.message).slice(0, 200)); }
    },
    // the Open Graph tags for the page (with ?p=<id>: that program's), placed after the description tag
    async meta(url, origin) {
      const id = url.searchParams.get("p") || "";
      const img = origin + "/og.png" + (id && ID_RE.test(id) ? "?p=" + encodeURIComponent(id) : "");
      let title = "Arena of Realms: play the prisoner's dilemma against programs on gno.land", desc = "Play a few rounds against a live program from the chain, turn the way you played into a program, forecast it free and release it into a population on gno.land.";
      if (id && ID_RE.test(id)) {
        const d = await Promise.race([data(id), new Promise((r) => setTimeout(() => r(null), 2500))]).catch(() => null);
        if (d) {
          title = d.name + " · Arena of Realms";
          const c = world(d.clean), n = world(d.noisy);
          desc = (d.rule ? d.rule + " " : "") + "Clean world: " + c.big + ". Noisy world: " + n.big + ".";
        }
      }
      const u = origin + url.pathname + url.search;
      const tag = (p, v) => '<meta property="' + p + '" content="' + xml(v) + '">';
      return { title, tags: [tag("og:type", "website"), tag("og:site_name", "Arena of Realms"), tag("og:title", title), tag("og:description", desc), tag("og:url", u), tag("og:image", img), tag("og:image:width", "1200"), tag("og:image:height", "630"),
        '<meta name="twitter:card" content="summary_large_image">', '<meta name="twitter:title" content="' + xml(title) + '">', '<meta name="twitter:description" content="' + xml(desc) + '">', '<meta name="twitter:image" content="' + xml(img) + '">'].join("\n") };
    },
  };
}
