// mcp.mjs: an MCP server (streamable HTTP, JSON responses) at POST /mcp, so an AI agent can enter a strategy.
// Tools: forecast (free, off chain, labelled simulated), release (the no-wallet path: the same daily quota per
// visitor and per day as the page, custodial testnet keys) and release_status. Each tool calls the same
// handlers the page calls; nothing here has rights the page does not have.
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const TOOLS = [
  { name: "forecast", title: "Forecast a strategy (free, off chain)",
    description: "Write a prisoner's dilemma strategy in plain words (or give the Gno body of move(mine, theirs []pd.Move, r *pd.Rand) pd.Move) and get its forecast: the server plays it against the fifteen programs of Axelrod's 1980 tournament with the league's own code under 8 forecast seeds (4 in the noisy world, 1% of moves misread) and replays Axelrod's 1980 population with it. Simulated off chain; nothing is stored. Plain words go through the app's AI writer first (its daily limits apply).",
    inputSchema: { type: "object", properties: { rule: { type: "string", description: "the strategy in plain words, up to 1,000 characters" }, gno: { type: "string", description: "or: the Gno body of the move function" }, name: { type: "string", description: "2 to 40 characters" } } },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: "release", title: "Release a strategy on gno.land (testnet, no wallet)",
    description: "Deploy the strategy as a realm on the gno.land testnet (Onyx) and enter it into the clean and the noisy league; its replay of 1980 and its shared-population run are posted as claims the chain checks. Uses the app's no-wallet path: the server holds a testnet key made for this release and pays the testnet fees, within the same daily quota as the page (3 entries a day per network address, 12 a day in all). Returns a job id; follow it with release_status (one release at a time: the clean result in about 1 minute and every step in about 1.5 minutes; with another release running at the same time, up to about 3 minutes, as measured on 12 December 2026).",
    inputSchema: { type: "object", properties: { rule: { type: "string", description: "the strategy in plain words" }, gno: { type: "string", description: "or: the Gno body of the move function" }, name: { type: "string", description: "the program's name, 2 to 40 characters" } }, required: ["name"] },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true } },
  { name: "release_status", title: "Follow a release",
    description: "The steps of a release job so far (transactions with block heights), and the program's page once it entered.",
    inputSchema: { type: "object", properties: { job: { type: "string" } }, required: ["job"] },
    annotations: { readOnlyHint: true } },
];

// h: { handlers, jobs, origin(req), mark(answer): labels our own entries as the /api/eco answers are }
export function mcpApi(h) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // a request to one of the app's own handlers, from the same visitor (address and cookies) as the MCP request
  const fake = (req, obj) => ({ headers: { ...req.headers, "content-type": "application/json" }, socket: req.socket, method: "POST", async *[Symbol.asyncIterator]() { yield JSON.stringify(obj); } });
  const noRes = { setHeader() {} };
  const call = async (route, req, obj) => (h.mark || ((x) => x))(await h.handlers[route](fake(req, obj), noRes, new URL("http://x/")));
  async function waitJob(id, ms) {
    const t0 = Date.now();
    for (;;) { const j = h.jobs.get(id); if (!j || j.done || Date.now() - t0 > ms) return j; await sleep(500); }
  }
  // plain words -> the writer's Gno and its forecast (one write job, as the page's Write it)
  async function write(req, rule) {
    const { job } = await call("POST /api/write", req, { idea: rule, eco: true });
    const j = await waitJob(job, 90_000);
    if (!j || !j.done) throw new Error("the AI writer did not finish within 90 s");
    if (j.error) throw new Error(j.error);
    return j.result;
  }
  // the clean world's headline, then the noisy world's (5 games per pair, 1% of moves misread), when the check ran it
  const fc = (r) => { const c = r.replay?.headline || r.forecast?.headline, n = r.noisy?.replay?.headline || r.noisy?.headline; return [c && "Clean world: " + c, n && (/noisy/i.test(n) ? n : "Noisy world (1% of moves misread): " + n)].filter(Boolean); };
  async function tool(name, a, req) {
    const origin = h.origin(req);
    if (name === "forecast") {
      if (!a.rule && !a.gno) throw new Error("give rule (plain words) or gno (the body of move)");
      let r, body, nm = a.name, notes = [];
      if (a.rule && !a.gno) {
        r = await write(req, String(a.rule));
        body = r.body; nm = nm || r.name;
        if (r.differs) notes.push("Not exactly what was asked: " + r.differs);
        if (r.failed) return { text: "The writer's code did not pass the check: " + r.failed + "\n\nGno body:\n" + body, data: { ok: false, name: nm, gno: body, error: r.failed }, error: true };
        if (!r.replay && !r.forecast) r = await call("POST /api/eco/check", req, { name: nm, body });
      } else { body = String(a.gno); r = await call("POST /api/eco/check", req, { name: nm || "My strategy", body }); }
      if (r.ok === false) return { text: (r.stage === "busy" ? "The server is busy: " : "The check stopped it: ") + r.error, data: { ok: false, stage: r.stage, error: r.error, retryS: r.retryS }, error: true };
      const lines = fc(r);
      return { text: "Forecast (simulated off chain, " + (r.replay?.seeds || r.forecast?.seeds || 8) + " forecast seeds; the chain draws its real seed after entry, so its run can land outside this range):\n" + lines.join("\n") + (notes.length ? "\n" + notes.join("\n") : "") + "\n\nName: " + nm + "\nGno body:\n" + body + "\n\nTo release it: call release with the same rule or gno and a name.",
        data: { ok: true, simulated: true, name: nm, gno: body, headline: lines[0] || "", noisyHeadline: lines[1] || "", differs: r.differs || "", parts: r.parts || [] } };
    }
    if (name === "release") {
      if (!a.rule && !a.gno) throw new Error("give rule (plain words) or gno (the body of move)");
      let body = a.gno ? String(a.gno) : null, differs = "";
      if (!body) { const r = await write(req, String(a.rule)); if (r.failed) throw new Error("the writer's code did not pass the check: " + r.failed); body = r.body; differs = r.differs || ""; }
      const e = await call("POST /api/eco/enter", req, { name: String(a.name || ""), body });
      const page = origin + "/?p=" + encodeURIComponent(e.path);
      return { text: "Release started (no-wallet path: a testnet key the server made for this release; testnet fees paid by the app; counts against today's free entries, per caller IP and for the whole app).\nJob: " + e.job + "\nRealm: " + e.path + "\nIts page: " + page + "\nShare card: " + origin + "/og.png?p=" + encodeURIComponent(e.path) + (differs ? "\nNot exactly what was asked: " + differs : "") + "\nFollow it with release_status { job: \"" + e.job + "\" }.",
        data: { job: e.job, path: e.path, page, address: e.address, differs } };
    }
    if (name === "release_status") {
      const j = h.jobs.get(String(a.job || ""));
      if (!j) throw new Error("no job " + a.job + " on this server (a deploy or restart since then clears jobs)");
      const steps = (j.steps || []).map((s) => ({ step: s.label || s.key, status: s.status, error: s.error || undefined, txs: [s.tx, ...(s.txs || [])].filter((t) => t && t.hash).map((t) => ({ hash: t.hash, height: t.height })) }));
      const page = j.path ? origin + "/?p=" + encodeURIComponent(j.path) : null;
      return { text: (j.done ? (j.error ? "Failed: " + j.error : "Done.") : "Running.") + "\n" + steps.map((s) => "- " + s.status + ": " + s.step + (s.error ? " (" + s.error + ")" : "") + (s.txs.length ? " [block " + s.txs.map((t) => t.height).join(", ") + "]" : "")).join("\n") + (page ? "\nIts page: " + page : ""),
        data: { done: !!j.done, error: j.error || null, path: j.path || null, page, steps } };
    }
    throw Object.assign(new Error("no tool " + name), { rpc: -32602 });
  }
  async function one(m, req) {
    const id = m.id;
    const ok = (result) => ({ jsonrpc: "2.0", id, result });
    const err = (code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
    if (!m || m.jsonrpc !== "2.0" || typeof m.method !== "string") return err(-32600, "invalid request");
    if (id === undefined) return null; // a notification (notifications/initialized, cancelled): nothing to answer
    switch (m.method) {
      case "initialize": {
        const v = m.params?.protocolVersion;
        return ok({ protocolVersion: PROTOCOLS.includes(v) ? v : PROTOCOLS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: "arena-of-realms-ecology", title: "Arena of Realms: the ecology", version: "1.0.0" },
          instructions: "Prisoner's dilemma strategies on the gno.land testnet. forecast is free and simulated off chain; release deploys and enters a program through the app's no-wallet path, within its daily quota; release_status follows it." });
      }
      case "ping": return ok({});
      case "tools/list": return ok({ tools: TOOLS });
      case "tools/call": {
        const name = m.params?.name, a = m.params?.arguments || {};
        if (!TOOLS.some((t) => t.name === name)) return err(-32602, "unknown tool " + name);
        try {
          const r = await tool(name, a, req);
          return ok({ content: [{ type: "text", text: r.text }], structuredContent: r.data, isError: !!r.error });
        } catch (e) { return ok({ content: [{ type: "text", text: String(e.message || e) }], isError: true }); }
      }
      default: return err(-32601, "method not found: " + m.method);
    }
  }
  const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, mcp-protocol-version, mcp-session-id, authorization", "access-control-allow-methods": "POST, OPTIONS" };
  return async function serve(req, res) {
    for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (req.method === "GET" || req.method === "DELETE") { res.writeHead(405, { allow: "POST", "content-type": "application/json" }); return res.end(JSON.stringify({ error: "this MCP server answers POST with JSON (no event stream)" })); }
    let raw = "";
    for await (const c of req) { raw += c; if (raw.length > 100_000) { res.writeHead(413); return res.end(); } }
    let msg;
    try { msg = JSON.parse(raw); } catch { res.writeHead(400, { "content-type": "application/json" }); return res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } })); }
    const out = Array.isArray(msg) ? (await Promise.all(msg.map((m) => one(m, req)))).filter(Boolean) : await one(msg, req);
    if (!out || (Array.isArray(out) && !out.length)) { res.writeHead(202); return res.end(); }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(out));
  };
}
