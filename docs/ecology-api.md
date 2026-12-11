# Ecology API (branch `ecology`)

Server: `app/server.mjs`. Every endpoint below reads the chain (Onyx, `onyx-1`) through
`vm/qeval` / `vm/qrender` of the realms, except the off-chain dry run, which runs the
realms' own code on the server. The old endpoints (`/api/state`, `/api/round`,
`/api/match`, `/api/check`, `/api/wrap`, `/api/enter`, `/api/job`, ...) are unchanged.

Realms (admin `g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c`, written `ADM` below):

| what | path |
|---|---|
| replicator maths | `gno.land/p/ADM/replicator` |
| league (matches, seeds, benching) | `gno.land/r/ADM/ecoleague/v1` |
| ecology (population, history, Render) | `gno.land/r/ADM/ecology/v1` |
| demo importer (rock-paper-scissors, hawk-dove) | `gno.land/r/ADM/rps/v1` |

Units. Shares in JSON are decimal fractions of the population (`0.137044044`), except
`shareExact` (integer, units of 1/2^40, the realm's exact state) and history/curve values
(integers in 1/65535 of the population, `unit: 65535`). Generations are integers.
`extinctGen`, `benchedGen` are -1 when it has not happened. Ids: `1980/<slug>` for the 15
programs of 1980, the realm path for entries.

Status of each endpoint: **live** = implemented in server.mjs on this branch; the realms
must be deployed for it to answer (see docs/ecology-status.md).

## Population

### GET /api/eco/state

The population now. From `ecology.StateJSON()`.

```json
{"gen":2000,"target":2000,"left":0,"started":true,"plays":4,
 "foundingGens":1000,"runGens":1000,"every":10,"entryShare":0.010000,"extinctBelow":0.000001,
 "budget":160000,"maxGensPerPlay":625,"leagueDone":16,"leagueSize":16,
 "programs":[
  {"k":0,"league":0,"id":"1980/tft","name":"Tit For Tat","author":"","legend":1,"ours":false,
   "startGen":0,"startShare":0.066666667,"share":0.137044044,"shareExact":150681519906,
   "peak":0.137044044,"peakGen":1043,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},
  {"k":15,"league":15,"id":"gno.land/r/.../alld","name":"Always Defect","author":"g1...","legend":0,"ours":true,
   "startGen":1000,"startShare":0.010000000,"share":0.000000000,"shareExact":0,
   "peak":0.010000000,"peakGen":1000,"extinctGen":1020,"taker":"1980/steinrapoport","benchedGen":-1,"enteredHeight":157}
 ]}
```

- `ecology`, `league`, `legends`: the realm and package paths (added by the server); `playing`: the server is playing a queue now.
- `k`: index in the population (order of entry); `league`: index in the league.
- `left`: generations still to run in the current run (someone must call Play).
- `maxGensPerPlay`: generations one Play transaction runs at this population size.
- `ours`: entered from a key of this project (label it "demo entry by the builder").
- `taker`: id of the program whose share grew the most between this program's peak and its
  extinction ("" if not extinct).

### GET /api/eco/history?stride=N

All recorded generations (one record every 10 generations), every N-th record (default 1;
the last record is always included). From `ecology.HistoryJSON(N)`.

```json
{"unit":65535,"every":10,"stride":1,
 "ids":["1980/tft", "..."],"names":["Tit For Tat", "..."],
 "rows":[[0,4369,4369,"..."],[10,4512,"..."],"..."]}
```

Each row is `[generation, s_0, s_1, ...]` in population order (`ids`); a program that had
not entered yet has 0.

### GET /api/eco/program?id=ID

One program and its curve since it entered. From `ecology.ProgJSON(id)`. 404 if not in
the population.

```json
{"program":{ ...same object as in /api/eco/state... },
 "unit":65535,"curve":[[1000,655],[1010,12],"..."],
 "page":"https://onyx.testnets.gno.land/r/ADM/ecology/v1:prog/<id>"}
```

`page` is the shareable gnoweb page (the realm's Render).

### GET /api/eco/matrix

The exact payoff matrix the population runs on. `pay[i][j]` = points per move of i against j,
in units of 1/`payOne` (payOne = 2^20). From `ecology.MatrixJSON()`.

```json
{"payOne":1048576,"ids":["1980/tft","..."],"pay":[[3145728,3145728,"..."],"..."]}
```

### GET /api/eco/founding

The founding run's exact shares at generation 1000 (units of 1/2^40) and the parity check
against Python axelrod (from `ref/ecology_parity.json`).

```json
{"one":1099511627776,"gens":1000,"done":true,"ids":["1980/tft","..."],"shares":[150399397028,"..."],
 "parity":{"axelrod":"4.14.0","maxAbsDiff":1.2e-10, "...": "..."}}
```

## League

### GET /api/eco/league

`ecoleague.LeagueJSON()`: standings, benched programs, queue.

```json
{"size":18,"done":18,"matches":169,"left":0,"minLen":100,"maxLen":199,"told":200,
 "benchAfter":300,"maxEntries":45,"height":458,
 "standings":[{"i":4,"id":"1980/shubik","name":"Shubik","author":"","legend":5,"ours":false,
   "entered":123,"drawn":131,"joined":132,"benched":0,"why":"","seed":"43ef...","place":1,
   "score":6539,"moves":2658,"games":17}],
 "benched":[{"i":15,"id":"gno.land/r/.../trap","why":"did not make move 9 of its match with ...", "...":"..."}],
 "queue":[{"i":18,"id":"...","joining":true,"played":3,"of":19}]}
```

`score` is total points, `moves` total moves (points per move = score/moves; match lengths
are 100-199). `seed` is shown only once the program has played all its matches.

### GET /api/eco/stuck

`ecoleague.StuckJSON()`: the match being played move by move when Play could not finish it
(a program that panics or runs out of gas), and from which block each side may be benched.

```json
{"joining":"gno.land/r/...","opponent":"1980/tft","drawn":153,"since":154,"recorded":8,
 "moves":["DDCDCCDD","CCCCCCCC"],"next":[false,true],"benchFrom":[454,0]}
```

## Replays of 1980 (ecology/v2)

`gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2`: for every league entry, the 15 programs of 1980 and
the entry start at 1/16 each and run 1,000 generations of the same replicator rule with the league's matches.
One `Play(1000)` (anyone may call it) runs one entry's 1,000 generations in one transaction (about 1.27 billion
gas); every 10th generation is stored. Every entry starts from the same world, so the end shares rank entries.
gnoweb: the board at `.../ecology/v2`, one entry's chart at `.../ecology/v2:entry/<id>`.

### GET /api/eco/replays

`BoardJSON()`: every finished replay, best end share first, with `headline` (the same sentence the realm's
page prints) and the realm's `StateJSON` as `state`.

```json
{"size":16,"gens":1000,"left":0,"queue":[],"entries":[{"place":1,"id":"gno.land/r/.../ecotf2t",
 "name":"Tit for Two Tats","rank":1,"of":16,"share":0.134,"peak":0.134,"peakGen":167,"extinctGen":-1,
 "tft":{"share":0.131,"rank":2},"headline":"Tit for Two Tats ends 1st of 16 with 13.40%; ..."}],
 "state":{"runs":1,"finished":1,"left":0,"gensPerPlay":1000,"...":"..."},"ecology2":"gno.land/r/.../ecology/v2",
 "page":"https://onyx.testnets.gno.land/r/.../ecology/v2"}
```

### GET /api/eco/replay?id=ID

`ReplayJSON(id)`: one entry's run, its history rows (every 10 generations, shares in 1/65535), `headline`,
`page` (gnoweb) and, once finished, `why`: points per move against the population at generation 0, after
the last extinction and at the end, for the entry, Tit for Tat and the population's average, computed from
the league's stored matches (`CellsJSON`). 404 until the entry has played all its league matches.

### GET /api/eco/pace

How long the last full dry run took: `{"lastMs":62385,"lastCpuMs":8600,"at":"...","throttled":true,"queued":0}`. The machine is a shared CPU; after a run of checks it runs at a fraction of a core, and a check that takes 6 to 15 s can take a minute or more. The page and the write job's step label quote `lastMs` when it is over 25 s.

## Forecast (free)

### GET /api/eco/forecast?path=PATH&gens=N

On chain, read-only (`vm/qeval` of `ecology.Forecast(path, gens)`): plays PATH against the
current population and runs its entry at 1% for N generations (default and maximum 1000;
fewer at large population sizes, then `capped: true`). PATH must be a program entered in
the league (e.g. still waiting in the queue) or in the old open field (`.../second`).
It uses a forecast seed, not the seed the league will draw, so it is labelled as a forecast.

```json
{"forecast":true,"note":"simulated, not on chain: forecast seed, nothing stored",
 "id":"gno.land/r/.../alld","name":"Always Defect","source":"league",
 "fromGen":1000,"gens":1000,"capped":false,"entryShare":0.010000,
 "share":0.000000000,"peak":0.010000000,"peakGen":0,"extinctGen":20,"taker":"1980/steinrapoport",
 "matches":[{"id":"1980/tft","mine":163,"theirs":158,"moves":151}],
 "self":120,"selfMoves":120,"unit":65535,"ids":["1980/tft","...","gno.land/r/.../alld"],
 "rows":[[0,4369,"..."],[10,"..."]]}
```

`peakGen`, `extinctGen` here count from the entry (0 = the entry). `rows` are like
/api/eco/history with the newcomer last.

### POST /api/eco/check

Off-chain dry run of code that is not deployed yet: `{"name": "...", "body": "..."}` (same
body rules as /api/check). Type-checks first (before any chain read, so a compile error answers in
about a second), then plays the program against every member of the current
population with the league's code, then replays 1980 with it off chain
(the 15 programs of 1980 and the entry at 1/16 each, 1,000 generations, `tools/replay.mjs`, a port of
ecology/v2's integer code; `tools/ecodry-check.mjs` checks it is byte-equal to the realm's `TrialJSON`) under
8 forecast seeds. `replay` holds the range: `headline` (e.g. "My tft ends 1st–4th of 16 with 11.61–13.17%; Tit
for Tat ends 1st–2nd with 13.02–13.27%."), per-seed `curves`, `why` and `matches` for the median seed.
The on-chain replay uses the league's own seed, drawn after entry, so it can land anywhere in or near
that range.

```json
{"ok":true,"ms":6500,"replay":{"seeds":8,"headline":"...","curves":[["..."]],"why":{"text":"..."},"matches":["..."]}}
{"ok":false,"stage":"compile","line":3,"error":"..."}
```

`cached: true`: the same name and body were checked against the same population before; the result
is returned from memory (`ms` is the original run's). `chain.staleSince` (ISO time) and
`chain.staleHeight` (block height, or null when unknown): the Onyx RPC did not answer within 8 s, so
the forecast used the last population read from the chain, read at that time: by this server, or, before
its first read after a boot, the copy baked into the image at deploy time (ref/eco-state, written by
tools/eco-state.mjs).
`stage: "busy"`: the server's processor time ran out (see docs/ecology-status.md); try again in a minute.

## Entering

### GET /api/eco/quota

What is left today (UTC) of the no-wallet entries: `{"left":4,"perDay":4,"visitorLeft":2,"perVisitor":2,"treasury":true}`.
`left` is 0 when the treasury cannot pay for one more entry (about 5 testnet GNOT).

### POST /api/eco/enter  (no wallet: custodial guest key, capped per day)

`{"name": "...", "body": "..."}` -> `{"job": "<id>", "path": "gno.land/r/<guest>/<slug>", "address": "g1..."}`.
Poll `GET /api/job?id=<id>`. Steps (`key`): `check` (dry run + forecast), `fund`, `deploy`
(addpkg), `live` (wait for Onyx to enable the package), `enter` (the realm calls
ecoleague.Enter), `draw` (league Play draws its seed), `play` (league Play: its matches),
`ecology` (ecology Play: the generations after its entry). Each step: `{key, label, status:
"running"|"ok"|"failed", t0, t1, error?, tx?: {height, gasUsed, hash}}`. When `done`,
`result` holds `/api/eco/program` of the new program and `timing` the entry-to-result
seconds.

### POST /api/eco/wrap  (Adena)

`{"name","body","author"}` -> `{ok, path, files:[{name, body}], forecast, league, ecology, chain, rpc}`.
The browser signs: addpkg (files) at `path`, then `Enter` of `path` (no args), then
`POST /api/eco/play` asks the server to play it in (anyone may also call the league's and
the ecology's Play from their own wallet).

### POST /api/eco/play

`{}` -> `{"job": "<id>"}`. Runs league Play until the queue is empty (draw, then matches)
and ecology Play until the current run is done, from the server's treasury, one at a time,
capped per day. Steps `draw`, `play`, `ecology` as above.

### GET /api/eco/where?path=PATH

Where a program is: `{"path","league":{"i","queued","drawn","played","of","joined","benched","why"},
"ecology":{"k","share","extinctGen"} | null}`.
