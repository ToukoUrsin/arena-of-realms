// mainnet.mjs: what of this project is on Gno.land mainnet (gnoland-1), read live from rpc.gno.land.
// GET /api/mainnet: each package (enabled or waiting for gpas.gno.land), the claims of mainnet's checked/ecology and
// checked/hashchain, and the deployer's balance. The rest (releases, the daily game, page lies) runs on Onyx: mainnet has
// no faucet, and every lie or release locks real storage deposits.
const ADM = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c";
export const MAINNET = {
  rpc: process.env.MAINNET_RPC || "https://rpc.gno.land:443", gnoweb: process.env.MAINNET_GNOWEB || "https://gno.land", chain: "gnoland-1", deployer: ADM,
  packages: [
    ["claimcheck", "gno.land/p/" + ADM + "/claimcheck", "the package: bonded claims the chain checks one interval at a time"],
    ["checked/hashchain", "gno.land/r/" + ADM + "/checked/hashchain", "its user for test lies: iterated sha256"],
    ["addclaimcheck", "gno.land/r/" + ADM + "/addclaimcheck", "the 14-line template"],
    ["ecoleague/v1", "gno.land/r/" + ADM + "/ecoleague/v1", "the league: every match of the 15 programs of 1980 played on chain"],
    ["checked/ecology", "gno.land/r/" + ADM + "/checked/ecology", "the population, posted as checked claims (one world, clean)"],
    ["pd", "gno.land/p/" + ADM + "/pd", "the prisoner's dilemma rules"],
    ["legends", "gno.land/p/" + ADM + "/legends", "the 15 programs of 1980"],
    ["replicator", "gno.land/p/" + ADM + "/replicator", "Axelrod's population rule in exact integers"],
  ],
};
export function mainnetApi() {
  async function abci(path, data = "") {
    const r = await fetch(MAINNET.rpc, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path, data: Buffer.from(data).toString("base64") } }) }).then((x) => x.json());
    const rb = r.result.response.ResponseBase;
    if (rb.Error) throw Object.assign(new Error((rb.Log || "").split("\n")[1] || "query failed"), { chain: true });
    return rb.Data ? Buffer.from(rb.Data, "base64").toString() : "";
  }
  const unq = (s) => { const m = /^\("((?:[^"\\]|\\.)*)" string\)/.exec(s.trim()); return m ? JSON.parse('"' + m[1] + '"') : s; };
  let at = 0, last = null;
  async function read() {
    const pk = await Promise.all(MAINNET.packages.map(async ([name, path, what]) => {
      let live = false, storage = null;
      try { live = (await abci("vm/qfile", path)).length > 0; } catch {}
      if (live) { try { const m = /storage: (\d+), deposit: (\d+)/.exec(await abci("vm/qstorage", path)); if (m) storage = { bytes: +m[1], deposit: +m[2] }; } catch {} }
      return { name, path, what, live, storage, link: MAINNET.gnoweb + path.replace(/^gno\.land/, "") };
    }));
    const out = { ...MAINNET, packages: pk, at: new Date().toISOString() };
    try { const h = await fetch(MAINNET.rpc.replace(/:443$/, "") + "/status", { signal: AbortSignal.timeout(8000) }).then((r) => r.json()); out.height = +h.result.sync_info.latest_block_height; } catch {}
    try { out.balance = +(/(\d+)ugnot/.exec(await abci("bank/balances/" + ADM)) || [])[1] || 0; } catch {}
    if (pk.find((p) => p.name === "checked/ecology")?.live) {
      try { const j = JSON.parse(unq(await abci("vm/qeval", MAINNET.packages[4][1] + ".ClaimsJSON(0,25)"))); out.ecologyClaims = j.claims.map((c) => ({ id: c.id, topic: c.topic, status: c.status, posted: c.posted, until: c.until, struckAt: c.struckAt, members: c.members.length, base: c.base, steps: c.steps, final: c.final })); } catch (e) { out.ecologyError = String(e.message).slice(0, 120); }
    }
    if (pk.find((p) => p.name === "checked/hashchain")?.live) {
      try { const n = +(/(\d+) so far/.exec(await abci("vm/qrender", MAINNET.packages[1][1] + ":")) || [])[1] || 0; out.hashchainClaims = [];
        for (let i = 0; i < n && i < 20; i++) { const c = JSON.parse(unq(await abci("vm/qeval", MAINNET.packages[1][1] + ".ClaimJSON(" + i + ")"))); out.hashchainClaims.push({ id: c.id, status: c.status, posted: c.posted, struckAt: c.struckAt, challenger: c.challenger, bond: c.bond, steps: c.steps }); } } catch {}
    }
    return out;
  }
  return { read, handlers: { "GET /api/mainnet": async () => { if (!last || Date.now() - at > 60_000) { at = Date.now(); last = read().catch((e) => { at = 0; throw e; }); } return last; } } };
}
