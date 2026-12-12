# Ecology upgrade: status

Branch `ecology` (from `main`; `main` and the tag `final-submission` are untouched). The submitted app
(hk-gnome-tavern) and the realms it uses were not touched. Updated 2026-12-12 21:45 UTC.

## Round 11: "Strike a lie", p/claimcheck as the one product (12 December 2026, from 21:00 UTC)

The first screen is now the problem in one line (one transaction may spend at most 3B gas; longer work is posted as a
bonded claim the chain checks one interval at a time), a two-button console and a tally. The prisoner's dilemma ecology
is "the live world these claims run", folded below (`#world`; a program page, a shared result, a room or a link into it
opens it). Every number below is in `numbers.json` (`strike`, `tools/strike-numbers.mjs`).

- **Console** (`app/strike.mjs`, `app/public/strike.js`; `GET /api/strike`, `POST /api/strike/lie`,
  `POST /api/strike/catch`). "Post a lie": the browser's guest key (created on first use, funded from the treasury only
  while the treasury stays at or above 31 GNOT) posts to the deployed `checked/hashchain` a claim that 100,000 sha256
  rounds from a fresh seed end in a hash they do not: one wrong step in the interval the visitor picks (or only the final
  hash), a checkpoint every 1,000 hashes, the minimum 0.1 GNOT bond. The seed and the tx memo say it is a test lie from the
  page. "Catch it": the server recomputes the chain from the seed (the Post's arguments, from the tx indexer or its own
  record), finds the first wrong interval and sends `Check` from the same guest key; the chain re-runs 1,000 hashes,
  strikes the claim and pays the bond to the guest. The page shows the tx links (gnoscan), blocks from lie to strike, the
  gas against the 3B cap and the full-run estimate, and the guest balance before and after. Open lies, anyone's, have a
  Catch button. Limits: 2 lies and 6 catches per network address a day, 20 and 60 in all. No ecology lies: a wrong
  population claim can only be posted when a new entry has played, and it would hold up the real chain of claims.
- **Builder tests are labelled on chain.** A request with our builder-test token (header `x-builder-test` or the
  `ar_bt` cookie) posts with the memo "... (Arena of Realms, ours)"; the tally counts it as ours. The two guest keys of
  our first test runs (before the memo) are listed in `tools/strike-core.mjs` `OUR_KEYS`.
- **Bounty** (in the app server): the bounty key is the treasury mnemonic's fourth address
  (g1f2gxsgygzpazj43yzjjkvvlemy4czdk2aj5ks7), funded with 40 GNOT from tavern (block 1,814,856) and 15 more (block 1815483). At random times
  (exponential, mean 60 min, kept between 20 and 180 min; at most one open at a time and 18 in the last 24,000 blocks,
  counted on chain so a deploy does not reset it; fly.eco.toml) it posts a wrong claim
  with a 1 GNOT bond, memo "strike-a-lie bounty: ... (Arena of Realms, ours)". The same key is our backstop: it strikes any
  wrong open claim only after 200 of its 300 blocks, so the page's visitors and outside watchers can win first. A lie
  costs the poster about 0.49 GNOT besides the bond (0.14 fee, about 0.31 storage deposit; measured on claim 1), so 18 a
  day take about 9.4 GNOT and the 55 GNOT last past the deadline (18 December 01:00 UTC); the bot stops below 3 GNOT. First bounty lie: claim 5, block 1,815,247.
- **Tally** (on the page, from the chain and the indexer's memos): lies posted (by us, by page visitors, by others),
  struck, median blocks from lie to strike, distinct striking addresses split into ours, page visitors' test keys and
  others. Every strike so far is ours.
- **Open watcher**: `tools/strike-watch.mjs` (Node 18+, no packages; fetches gnokey v1.8.1 if it is not on PATH), run
  as `npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY` (root `package.json` `bin`); `lie` posts a
  test lie, `status` prints the tally. Tested on the box against Onyx: posted claim 1 and struck it 3 blocks later
  (28,348,876 gas). From a fresh directory in a Daytona sandbox through drun (no clone, no gnokey on PATH): npx fetched
  the watcher from GitHub, the watcher fetched gnokey, found claim 8 (a test lie by tavern) wrong from interval 11 and
  struck it from our test key g17xuvuyasrey5w5n7wj2vxlsmv2z85a9zgmj8pw at block 1,815,518, 6 blocks after the lie
  (28,342,565 gas; `ref/strike/watcher-test.json`). Fly and the box were full tonight; `DRUN_BACKEND=daytona` ran it.
- **Every claim stays challengeable** (`tools/strike-gas.mjs`, `tools/strike-bound.mjs`, by gnokey `-simulate only`):
  heaviest single-interval re-run per user: checked/hashchain 27.2M (1,000 hashes, 0.91% of 3B), addclaimcheck 28.2M
  (100 steps, 0.94%; its first claim, 10,000 steps, posted at block 1,815,307 for the measurement), checked/ecology 318.4M
  (claim 139, 50 programs, 25 generations, 10.6%). Fit a + b n^2 over the population Checks gives 402.8M at 60 programs
  (a full season 1 league, 13.4%) and the cap at about 173 programs. No new package version is needed. Gas per hash
  6,827 (two measured Checks), so a whole 100,000-hash claim would be about 0.70B: it fits in one transaction, the
  ecology's whole claims (about 12.7B) do not.
- **A realm that is not the poster's** (`gno/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders`, key
  `claimreader`, mnemonic in hsec GNO_CLAIMREADER_MNEMONIC): records a world's population leader from a checked/ecology
  claim only when it is Final, through typed cross-realm calls (`ClaimJSON`, the league's `Get`); Open waits, Struck and
  Void are refused. Tests (Daytona through drun): filetest `gno/tests/eco16_finalleaders` PASS (Open refused, Final
  recorded, recorded twice refused, a replay refused, Struck and Void refused, `gno lint` clean) and a local gnodev chain
  (`.exp/gnodev16.sh`: season 1 founded, a population claim posted to checked/ecology, Record refused while Open,
  recorded once Final). The page shows it only once Onyx has enabled it.
- **Threat model**: README and page (bond against the cost of catching, the window, nobody watching, censorship,
  liveness, Open/Final/Struck/Void as a reader sees them, the per-interval gas bound, data on chain).
- **Follow-up (22:10 UTC): the lies are over the cap as a whole.** Page and bounty lies are now 500,000 hashes with a
  checkpoint every 1,000 (501 checkpoints): re-running one whole would take about 3.43B gas (20.3M + 6,827 x 500,000),
  over the 3B cap, while a Check still re-runs 1,000 hashes. Post gas measured by simulation: 512.5M at 450,000 hashes,
  568.5M at 500,000 (under the 600M asked for), storage 3,022 bytes. A lie now costs about 1 GNOT of fee and storage
  besides its bond, so the bounty is about every 150 min, at most 9 a day (fly.eco.toml), and the page allows 8 lies a
  day in all (2 per network address); a guest is funded to 1.4 GNOT for a lie. The server's own lies keep their true
  checkpoint states, and other claims are recomputed once without blocking requests (tools/strike-core.mjs honestAsync).
  A lie on checked/ecology stays a documented call (README, page): a wrong population claim can only be posted after a
  new league entry has played, and every replay topic holds a live claim.
- **numbers.mjs** now asks several RPCs in turn (Onyx's main RPC answered 502 tonight) and, when no node answers
  noisy/ecology's heavy HistoryJSON, keeps the last computed `noisy` section (that realm stopped at generation 18,000
  on 11 December and never changes). README's strike part is written from numbers.json by `tools/readme-strike.mjs`.

## Daily challenge, human board, results card (12 December 2026, app v=85)

- **Daily challenge** (`app/daily.mjs`, `GET /api/eco/daily`): one opponent and one match length per UTC day, the same for
  everyone, drawn from the hash of the first Onyx block at or after 00:00 UTC (the README gives the rule; the page shows
  block, hash and seed). The page opens on it; "Play any program instead" keeps free play.
- **Board**: `POST /api/eco/game/result` replays the program's moves on the server from the visitor's moves and scores
  the game (a wrong length is refused); `POST /api/eco/game/board` puts a name (and an optional g1 address) on that day's
  board, each name once a day, with a per-game key so only the player can name a game. Today's rows rank by points per
  move; the all-time table per name ranks by days beaten, then points per move.
- **On chain**: new realm `r/<admin>/humans/v1` (append-only batches with sender and height; `Record`, `Count`,
  `BatchJSON`, `SinceJSON`, `Render`; `gno test` and `gno lint` pass). The server sends unsent rows at most once a
  minute from its key once the realm is live, and after a lost disk reads its own key's batches back. Until the realm is
  live the page says the board is "not yet on chain". Submitted at block 1,803,561, waiting for Onyx's approval.
  The app has no volume, so until then a deploy would start the board afresh: run `node tools/humans-snap.mjs` right
  before every deploy; it bakes the live board into the image (`ref/eco-state/humans.json`, kept out of git because it
  holds the names players typed), and `app/daily.mjs` reads it at boot. `tools/deploy-eco.mjs --only humans [--no-wait]` deploys it.
- **Card and link**: `/og.png?r=<game>` ("Ada beat Tit for Tat 46–41", 1200×630) and `/?r=<game>` (Open Graph tags,
  a banner with the result, then the same program: today's challenge if it still is). Challenge a friend (share or copy)
  and Post on X under the result.
- **Live check** (after deploy): today's draw on Onyx is block 1,793,530 (00:00:02.95 UTC; block 1,793,529 is
  23:59:59.59), Tit for Tat, 20 rounds, pool of 17 (15 + Tit for Two Tats + Always Defect); hash, seed, index and length
  recomputed independently from the RPC. A scored game, its card (200, PNG) and its `?r=` title checked.
- **Headline**: "Play the prisoner's dilemma against programs that live on gno.land." The lede says each run of the
  population is posted as a claim the chain can check; the builder line about `p/claimcheck` stays. (Game results themselves are
  not claims: the server scores them, and the page says so.)
- **Tests** (drun, local gnodev, `.exp/daily.sh`): same draw twice; result equals the move endpoint's moves; wrong length,
  key, name and address refused; same name twice refused (case-insensitive); free games have no board; card PNG 200;
  `/?r=` title and og:image; flush to humans/v1 (one batch of 2 lines, sender shown in Render); board restored from the
  realm after deleting the state file; headless page: daily view, 20-round game to the end, board form, bad address
  error, named row highlighted, `?r=` banner in daily mode, switch to free play. No page errors.

## Season 2: a league with room for 1,000 entries (12 December 2026, built and tested; realms not deployed yet)

- **Why.** Season 1's leagues (ecoleague/v1, noisy/league) take 45 entries each and have no admin key (see
  "League capacity" below). A bigger season 1 is not possible: a population run's Check re-runs its interval
  with every program's payoff against every other, and its gas grows with the square of the programs. Fitted on
  our Check measurements: about 44M + 0.1154M x n^2 gas for n programs, so 515 programs (500 entries) would need
  about 30.6B gas per Check against Onyx's cap of about 3B; the most that fits is about 160. So season 2 caps the
  live population instead of the number of entries.
- **Design** (gno/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2: league, noisy, claims). The same rules as
  season 1 (the 15 programs of 1980, unknowable game ends, the same blame rules, no admin key). `MaxEntries` is
  1,000. A program plays the field: the 15 programs of 1980, the live entries (at most `Field` = 45) and itself,
  so a join costs at most 61 matches, season 1's most. When a join takes the field over 45, one entry retires,
  chosen by rule and by nobody: among the entries other than the `Protect` = 10 newest, an entry from a key of
  the realm's builder first (oldest first), else the one with the fewest points per move against the field
  (the older on a tie). A retired entry keeps its matches, seed and page and plays no more. Each match is stored
  once, in the newer member's row, as 8 bytes (opponent, both sides' points, moves); `CellsJSON` returns the live
  field's rows and `RowsJSON(from, n)` any member's rows.
- **Claims** (season2/claims): replays and the shared population as in checked/ecology, with one change: a
  population run removes the programs that left the field since its parent (benched or retired; the share goes
  to the others in proportion, as a drop does) and records them. So a run holds at most 15 + 45 + the newcomer
  = 61 programs however many entered, about 470M gas per Check by the fit above (an estimate, not measured on
  chain).
- **Fresh start.** Season 2 starts again from the 1980 mix, not from season 1's final population: a season 1
  entry's realm calls season 1's `Enter` only and a deployed realm cannot change, so season 1's entries cannot
  play season 2's matches. Season 1 stays on chain as it is, with its claims; the app shows it as season 1.
- **App: season 1 first, then season 2 by itself** (`ECO_SEASON=auto` in fly.eco.toml). Releases enter season 1
  while its leagues have room. Season 1 keeps its last 2 places (`ECO_SWITCH_AT`) for releases already on their
  way (a release waiting for Onyx's approval); a new release is refused then, with the reason. Every 2 minutes the
  server checks: when season 1 has 2 or fewer places left, season 2's realms are live (both leagues founded, the
  claims realm answering), no job is under way and the scan for stuck releases finds none of season 1 left, it
  writes a mark next to its state file and ends its process; app/start.sh starts it again within a second and it
  boots in season 2. At boot the server reads season 1's room from the chain: full (or marked) and season 2 live:
  season 2; otherwise season 1, and the check above. In season 2 releases, claims, the population view and the rule
  table slots (`s2table1`..., app/tables.mjs `slotSource`) are season 2's, and season 1's ecology is served
  read-only under `/api/eco/s1/*` (the same code on season 1's realms: league, populations, claims, program pages,
  replays, room). The page shows season 1 while season 2 has no entries, for a program of season 1 and with
  `?season=1`, and says "Season 1 is full; new programs go to season 2, which started fresh from the 1980 mix"
  (with "for new programs" when places were kept). The forecast's dry run plays on season 1's league code and
  state. tools/watch.mjs `--season 2` checks season 2's claims. Season 2 releases that were deployed before a
  restart are found again only if their code imports season 2's league.
- **Also fixed:** the noisy lane's key could post claims right after playing, before its once-a-minute top-up,
  and fail with "insufficient coins" on the storage deposit; the claims poster now asks for its bonds, deposits
  and fees and the lane is filled first.
- **Tests** (all through drun): league field and retirement test PASS (clean; noisy: 51 joins, 6 retired,
  10,980 games, 183 s); claims tests PASS; tools/claims-s2-test.mjs (the off-chain replicator against the realm:
  every one of 4,356 pairs equals `Pair`, the run after retirements equals the realm's state byte for byte);
  tools/tables-test.mjs; the season 2 rule table filetest (gno/tests/s2_table_enter, 1.79B gas); and an end to end
  run on a local gnodev chain (a realm release and a rule table release into season 2, claims posted and found
  right by the watcher, season 1 read-only endpoints, where and worlds).
- **Deploy status:** season2/league was submitted at block 1,802,250 (08:40 UTC); Onyx's approver has enabled no
  package since 05:10:55 UTC (checked every 10 minutes until 09:40 UTC). season2/noisy and season2/claims are
  submitted by the same command once the league is live (the claims realm imports it), then both leagues are
  founded. A season 2 Check has not been measured on chain yet; the 470M figure is the fit's. humans/v1 (the daily
  challenge's board) was submitted at block 1,803,561 (10:15 UTC), also waiting for approval.
- **Deploy** (needs Onyx's approver, down since about 05:11 UTC):
  `hsec exec --only GNO_KEYBASE_PASSWORD -- node tools/deploy-eco.mjs --rpc https://rpc.onyx.testnets.gno.land:443 --chain onyx-1 --log gno/deploy-log.jsonl --only humans,season2 --budget 230 --floor 15`,
  the app needs no change: it switches by itself when season 1 is full (above).

## Rule tables: entering while Onyx's approval is down (12 December 2026, app v=82)

- **Why.** Since about 05:11 UTC Onyx's code approvers enable no new packages (see the next section), so a
  release that deploys a new realm waits until they come back. A rule table needs no new package per
  program: the program enters as data into a slot realm that is already enabled.
- **The slot realm** (gno/tables/ruletable1, copied as ruletable1 to ruletable5 under the tables address).
  It holds one finite-state machine: at most 10 states, 9 characters each (the permille chance of C, then
  the next state after CC, CD, DC, DD, counting its own move first), start in state 0. Tit for Tat is
  `10000101,00000101`. `Enter` may be called once, only by the address that deployed the slot, and enters the
  slot into both leagues (ecoleague/v1 and the noisy world's league) like any program; after that the table
  cannot change. Render shows the program's name, the address it was released for, the realm it stands in
  for (if any) and the table state by state. The player steps one state per move instead of replaying the
  game (the replaying version cost 495M gas per self-play match); a unit test checks both give the same moves.
- **The tables key** is the treasury mnemonic's third address. It is not in the realm's `builders` list, so
  a table entry is not marked as ours; the release's own owner address is stored in the slot.
- **When a release becomes a table.** Only when the approver is down and a slot is free. Exact table code and
  the rule read from a game become the table directly. Other code becomes a table only if it is
  deterministic (two seeds give the same moves) and a table of at most 10 states, learned from its play,
  makes exactly its moves on 68 test sequences of 199 moves under both seeds (app/tables.mjs `learnTable`).
  Random programs and programs no small table fits keep the normal path and wait for approval; the page says
  why. A release already waiting 10 min for approval switches to a free slot once; the slot then says which
  realm it stands in for, and the waiting realm is not entered later (the leagues would hold the same program
  twice). A table stays a table.
- **Slots go live only after the approver returns.** The server deploys free slots by itself every 5 min, and
  only while approvals work, so this fallback does not cover the outage that started at 05:11 UTC; it covers
  the next one. Until then `GET /api/eco/tables` lists the slots as not live and the page says so.
- **Tests (all on drun).** Gno unit tests (known tables: TFT, grim, TF2T, Pavlov, AllD; bad tables refused;
  stepped player = replay; random states) and a filetest (a stranger is refused, a bad table is refused, one
  Enter adds one entry to each league, a second Enter is refused, TableJSON, MemberJSON, a match against
  1980/tft, Render). tools/tables-test.mjs checks that the realm's Go code matches the JS copy, round trips,
  the classics and learning (grim, TF2T, a cycle learned; a countdown and a random program refused). The
  native engine played rule body against table body: 190 of 190 identical plays for both tables tested, 5
  seeds. A local gnodev end-to-end run: the server deployed 2 slots itself, plain Tit for Tat code was
  learned as `10000101,00000101` and entered slot 1 (both worlds played, replayed and posted claims), a
  play-read rule entered slot 2 as `10001212,00001212,05001212`, a game against the slot gave moves, and a
  release with every slot in use took the normal path. The only failures were local test funding.

## League capacity (12 December 2026)

- ecoleague/v1 and the noisy league each take 45 entries after the 15 legends; at 45 `Enter` panics "the
  league is full". There is no admin key, no removal and no rotation; a side that does not move is only
  benched. On 12 December 07:00 UTC each league held 35 entries (10 left).
- The app now checks the room before deploying or counting a free release. When a league is full it says
  so and deploys nothing. `/api/eco/quota` returns `league {left, max}` and the page shows the room left
  once 10 or fewer remain. Our test agents no longer spend entries unless a test needs one: neither
  Judge Two of Three nor Grudge Counter (both releases by our test agents) is resumed when approval returns
  (`RESUME_SKIP` in fly.eco.toml), so they take no entry.

## Slow approvals, resumed releases, refunds (12 December 2026, app v=81)

- **What happened.** Two no-wallet releases by our test agents, Grudge Counter (grudgecounter40ac,
  deployed at block 1,799,093, 05:33 UTC) and Judge Two of Three (judgetwoofthreebf68, block 1,799,212,
  05:40 UTC), stopped after 10 minutes at "Wait for Onyx's code approvers". Not our RPC: the last
  MsgEnablePackage on Onyx was at block 1,798,719 (about 05:10:55 UTC), and Onyx's package checker
  (https://gpas.onyx.testnets.gno.land/) shows "degraded" with its last pass at 05:11:28 UTC. Approvals
  before that took 25 to 30 s (median 27 s, last 6). Neither package was enabled on any of our 3 RPCs as
  of 06:18 UTC. Both entries stay labelled builder tests (ref/builder-tests.json, BUILDER_TESTS).
- **A slow approval no longer ends a release.** The server waits up to 90 min, asking every RPC it knows
  (app/server.mjs `isLive`), then enters, plays and posts claims by itself. Every 60 s it also scans the
  chain (app/eco.mjs `scanStuck`): packages deployed in the last 8,000 blocks by an address our treasury
  funded that are not in the clean league are picked up again (at most 3 times each), so a release survives
  a restart or a deploy. A job keeps one id per realm path. The visitor can leave and come back to the job
  link or the program page, which says the release is waiting and since when. After the v=81 deploy both
  releases above were picked up within seconds and wait at the "live" step.
- **Honest ETA.** `GET /api/eco/approver` (app/approver.mjs, cached 60 s) reads the last 8 approvals from
  the indexer, their latency (enable block time minus deploy block time) and the checker's mode. When the
  checker is degraded or nothing was enabled for 10 min, the page says "Onyx's approvers are slower than
  usual right now (last approval N min ago; their package checker last ran at HH:MM UTC)" and the ETA is
  "unknown" instead of a number.
- **Quota.** A free entry counts only once its realm is entered. A release that fails before Enter, for any
  reason, gives the entry back and says so. Nothing is counted on Write or "Make this my program". The
  "3 of 3 to 2 of 3" drop came from the visitor line showing the smaller of the day's total left and the
  address's own left without saying which; the text now says when the day's total is the limit. The
  counters live in the server's state file, which a deploy of the app resets.
- **Play.** The default opponent is Tit for Tat (1980/tft). Each share in the opponent list names its world
  ("leads the noisy world, 73.2%", "clean world, 11.2%"). When the rule read from your moves dies out in
  every forecast seed or never passes 1%, the page says it is a weak one, with its forecast, and offers one
  variant (cooperate, hit back 90% of the time, forgive one defection in ten) with its own forecast and a
  "Make this my program" button. Headless test on the live page: the rule "after the opponent cooperates,
  defect; after a defection, defect 50% at random" was forecast to die out at generation 22 to 27 in every
  seed; the variant ("Generous Copy") was forecast 1st of 16 with 14.35 to 15.10%.
- **Headline.** Under the Play hero: every population run and replay of 1980 since 11 December 2026 is a
  claim on chain, checked on challenge by p/claimcheck, with a link to the builder section.

## Noisy twins, writer timing and growing punishments (12 December 2026, app v=79)

- **Noisy forecast: an entry that plays like Tit for Tat usually beats 1980's Tit for Tat. A true effect, not a bug.**
  Our test agents saw a Tit for Tat copy end first in the noisy forecast while 1980's Tit for Tat died out.
  Checks: the copy wins 15 of 20 noisy forecast seeds. In the other 5, Tit for Tat ends at 72.54%, the same as with no
  entry. A Monte Carlo of a Tit for Tat pair under the league's noise (5 games of 100 to 199 moves, 1% misread per
  side) scores 2.212 (5th percentile), 2.539 (median) and 2.785 (95th percentile) points per move. On chain,
  1980's Tit for Tat against itself scored 2.470, the 35th percentile: its draws, fixed on chain, are a little
  unlucky, and each forecast seed draws new ones for the entry. The chain shows the same pattern. Builder test
  "Mark check 12D" (noisy member 47) plays exactly like Tit for Tat. Its on-chain noisy replay ends with it first
  at 62.69% and Tit for Tat at 0. Most other nice Tit for Tat variants also win their noisy replays, with Tit for
  Tat at 0. The replicator turns a few hundredths of a point per move into one survivor over 1,000 generations.
  Nothing in claims, replays or numbers changed. The noisy forecast caption now explains this, but only when a
  seed ends with the entry and Tit for Tat on opposite sides (one above 10%, the other under 1%).
- **Writer timing.** The prompt says the opponent's reply to our move mine[i] is theirs[i+1], and theirs[i] is
  played at the same time. A request about how they answered us ("if they retaliate") reads theirs[i+1], and its
  probe has at least two moves. Relay test with the "tester: defect on move 1, if they retaliate play tft..."
  request: 3 of 3 writes read theirs[1]. Against C, D, D, C... they play D, C, D, D, C (Tit for Tat after the
  retaliation). Against all C they play D, C, D, C...
- **Growing punishments.** The prompt now has a tested body for a doubling punishment that checks the new D
  before it counts down, and a rule that every part's probe must differ from Tit for Tat's move. Relay test with
  the doubling essay: 3 of 3 writes play C, C, D, D, D, C against C, D, D, C, C, C. On 9 test sequences they match
  the reference body move for move and pass their own probes, such as "CDDC" expecting D. Before the change, 2
  of 2 writes played exactly like Tit for Tat, and 2 of 2 repairs that were told which probe failed still failed it.
- **Server check.** For requests with two parts or more that do not simply ask for Tit for Tat, the server also
  plays the code natively against 6 opponent sequences of 12 moves. If every move matches Tit for Tat's, the model
  gets one repair round that says so (app/server.mjs TFT_SEQS, app/game.mjs probe `seqs`). Tested on drun with a
  mock model: a Tit for Tat body for a doubling request was sent back once, and the repaired body passed. A plain
  "Tit for Tat" request was not sent back.

## Release feedback, folded page, own watcher (12 December 2026, deployed, app v=78)

- **Why one release took about 3 minutes (02:31 UTC, two releases at once), from Onyx blocks and the server log.**
  Patient Accountant: fund 02:31:09, deploy :13, live :35, Enter :40, clean claim 02:32:12, noisy claim 02:33:52.
  Random C-Reply Defector: fund 02:31:55 (it waited behind the first release's treasury transactions), deploy :58,
  live 02:32:32 (the approver took 34 s), Enter :36, clean claims 02:32:49, noisy claim 02:34:20. The noisy lane drew
  at 02:31:47 and sent nothing until 02:33:03: one RPC node (rpc.onyx.testnets.gno.land) held a noisy Play broadcast
  for about 75 s and answered "context deadline exceeded" without putting it in a block. Fix (app/server.mjs): a
  broadcast gets 30 s; then the server reads the account sequence 4 times 2.5 s apart; if it moved, the transaction
  landed; if not, the node is set aside for 120 s and the same transaction is signed again with the same sequence and
  sent to the next RPC, so at most one of the two can land.
- **Honest ranges.** One release at a time: clean result 56 to 69 s, all steps 80 to 99 s. Two at once: our test pair
  clean 78 to 89 s, all steps 123 to 128 s; the 02:31 pair 145 s and 163 s from funding to the last claim. The page now
  shows, under the release button (also on a phone), "Releasing: step n of N, m:ss so far" with the step's label, a
  time-left range from each step's measured length (kept across restarts; seeds from the 02:31 releases), and how many
  releases started earlier still run ("two at once: up to about a minute more"). The button reads "Releasing… m:ss".
- **Quota text is true.** The 3 free no-wallet entries a day are counted per network address (others on the same
  network share them); the page says so, and how many of them this browser used (counted locally per UTC day).
- **390 px.** Long tags and table cells wrap; every table fits 358 px or scrolls inside its frame; the
  p/claimcheck snippet wraps (checked in Chrome at 390 px).
- **Generations next to shares**: live list, noisy facts, entries list, the population table's header, room and
  replay headers, program pages and titles.
- **Opponent selector** says which world: grouped "Noisy world, generation N" / "Clean world, generation N" / "The
  fifteen programs of 1980"; each option has a short note ("leads, 73.2%", "extinct") and the line under it explains
  both worlds (the default opponent leads the noisy world and died out in the clean one).
- **Make this my program** fills the name from the rule; the writer's name replaces it.
- **After a release**, the program page opens with "Your program is in": its share and generation in both worlds,
  its replay headlines, and buttons Play against it, Check it yourself (fills that program's claim and a random
  interval), Share it, Write and release another.
- **Folded page**: replays, rooms, league and proof are closed sections like the claims; a link to any of them
  (#league, ?room=…) opens it. The live list shows the noisy world first. One line under the clean chart: after the
  founding run and every entry so far, no clean share moved by more than 0.1 points after generation 120 of the
  run (most runs: after 60). Checked on the history rows (every 60 generations) of /api/eco/history.
- **Gas, all on-chain data**: the claims caption now reads every successful transaction to checked/ecology from the tx
  indexer (cached 10 min): one replay claim 39.7M to 66.7M (40), one population claim 61.2M to 110.6M (44), 2 to 4
  claims a transaction 144.2M to 269.7M (28), challenges 70.0M to 248.3M (7), bond returns 5.5M to 8.9M (39), blocks
  1,790,789 to 1,796,403.
- **Writer, shares of all moves**: "more than a quarter of everything they played" fires on move 2 after one D; the
  prompt now says so in "differs", or, when the words imply a record ("over the match", "on average"), waits for 4 of
  their moves and says that. Checked with both phrasings on the relay model.
- **tools/watch.mjs**: an independent watcher anyone can run (README, "Check the claims yourself"): reads claims,
  league matches and start states from the chain and checkpoints from the indexer or block_results, recomputes with
  tools/claims.mjs, prints RIGHT or the first wrong interval; with --key it sends Check from the user's own gnokey key.
  Read-only run on drun: 144 claims in 21 s, 142 right, the 2 TEST claims already struck and void.
- **Builder tests labelled**: patientaccountant6644 and randomcreplydefectorc8f0 (our test agents); no other
  unlabelled entries.

## Writer: checked by playing it (12 December 2026, deployed with app v=75)

- **Each part is played.** The writer now gives every deterministic part of its parts list a probe: the opponent's
  moves (0 to 12) at which that part decides the next move, and the move it should give. Before the dry run the
  server builds the code natively (`tools/native`, the same build as "Play it yourself") and plays each probe under
  two seeds; a part whose code gives another move is sent back to the model once with what went wrong. If the
  rewrite still fails, that part reads "not done (checked by playing it): after DDD it plays D, not C" and
  "differs" says the same, so a page never says the code does what it does not. Parts with randomness, code
  using `map` or `cap`, and code that does not build natively are not probed (the dry run below still decides).
  A new step in the write progress, "Play the code against each part's own example moves (N probes, off chain)".
- **Forgiving.** The writer's prompt says a forgive branch must return C and never mirror the last move ("forgive
  every third defection": after D, D, D it plays C), with the word in German, Finnish, French, Spanish and Italian.
- **Early moves.** For a rule over the last N moves the prompt says moves 1 to N have fewer than N moves; "like Tit
  for Tat but ..." means Tit for Tat there, and otherwise "differs" names what the code does on those moves.
- **Line number once.** A compile error reads "It does not compile (line 6, column 8): undefined: X" (the
  checker's own "line 6, column 8: " prefix is taken off the text), on the forecast and on a release error.
- **Ideas up to 1,000 characters** (was 500): the page counter, the server and the MCP `release` tool. Over the
  limit, the page and the server say to keep the rule (when to cooperate, when to defect, for how long, what makes
  it forgive) and leave out the reasons and examples. Page assets v=75.
- **Tests (drun).** Native probe: plain Tit for Tat with a "forgive every third" test that never forgives plays D
  after DDD (caught); the fixed body plays C; code with `map` is skipped. Local server with a stand-in model on
  drun: a wrong first body fails the probe step, the model is sent "after the opponent's moves DDD the code plays
  D, but this part asks for C", and the fixed rewrite passes; a model that keeps the wrong body gets the part marked
  "not done" and "differs" filled. A 900-character idea is accepted, 1,100 gets the shortening message. With the
  real writer (gpt-6-luna), the German idea from the input check now gives `if ... defections(theirs)%3 == 0
  { return C }` with a probe DDD → C, and "like tft but look at their last 3 moves: if majority D then D" gives
  Tit for Tat on moves 1 and 2 and says so in its part.

## Play it yourself, share cards, MCP (12 December 2026)

- **Play it yourself** (first thing on the page, no wallet, no typing): 12 to 20 rounds of the dilemma against a program in the league (default: the noisy world's leader, Nice Tester; or another leading entry, or a 1980 program). Running score and every round's moves; at the end the 1980 programs that would have made the same moves, a plain-words rule written from the visitor's moves, and **Make this my program** into forecast and release. Endpoints `/api/eco/game/opponents`, `/move`, `/like`, `/api/eco/describe` (`app/game.mjs`).
- **Same code as the chain.** The opponent is its Gno source from the chain (`vm/qfile`), compiled to Go with `tools/native` (`zzgame.go`). Parity with `gno test` on GnoVM: 21 programs (15 of 1980, 6 entries) × 8 move sequences of 20 moves, **168 of 168** games equal (`ref/game-parity.json`, run on drun).
- **Share cards.** `/?p=<realm path>` carries Open Graph and Twitter tags; `/og.png?p=` renders a 1200×630 card (name, rule, clean and noisy share from the chain's claims, entry block) with resvg 0.51.0 (sha256-checked in the Dockerfile). Share / Post on X buttons on the program's page.
- **MCP** at `/mcp` (streamable HTTP, JSON): `forecast`, `release` (same no-wallet quota), `release_status`. How-to in the README.
- **Claims folded.** The claims section is a closed "For builders" block, one click open.
- **Input check fixes:** no silent cut at 500 characters (red counter, the server's limit message, nothing sent); the writer notes text that ends mid-sentence; no tie note for a majority of an odd window; names keep `%` and `+`; a generic name ("Strategy") is replaced by the request's first words; a syntax error reads "It does not compile (line N): …"; `/api/eco/room` always has `asOf` (block height).
- **Tests (drun, local server against Onyx):** opponents (21), 14 moves against Nice Tester, like, describe, `/og.png` home and program (PNG 1200×630), meta tags on `/?p=`, MCP initialize / notifications (202) / tools/list / GET (405) / unknown tool / forecast with Gno ("ends 1st–3rd of 16"), check with a syntax error (stage compile, line 2), room `asOf` {height 1795167, live}.
- **One population (later the same day).** The home chart, the "now" line, the events, the program pages and the noisy section all read the claims chain (`GET /api/eco/pop`: every live population claim recomputed on the server from the league's stored matches, a point every 25 generations, each run checked against the final state on chain; 30 of 30 claims per world matched). ecology/v1 and noisy/ecology are linked as the earlier Play-based runs. The noisy lede's figures (72.54%, 57.74%, 98.22%, Tit for Tat extinct at 3,979) are the same in the claims chain.
- **Claim wording:** "claimed at block N by this app's server key, open to challenge until block M" / "final at block M, unchallenged" / "struck at block S"; replay heads say which claim. Claims table rows are linkable: `/#claim-0` (struck test claim), `/#claim-1` (void). checked/ecology's `Render` ignores its path, so gnoweb has no per-claim URL.
- **Live figures:** `/api/eco/replays` and `/api/eco/noisy/replays` carry `tft` {replays, min, max, below0001, height}: at block 1,795,498, Tit for Tat ends 12.49–16.00% in all 32 clean replays, below 0.01% in 17 of 32 noisy ones. Claims caption shows gas ranges per transaction kind from the server's log.
- **Release timing (live, 02:40–02:50 UTC):** one release: clean result 68.5 s, all steps 89.2 s (Onyx's approver 41.5 s). Two at once: clean result 77.5 s and 79.7 s, all steps 122.9 s and 125.0 s. Entries: Builder timing test 12A/12B/12C (in ref/builder-tests.json).
- **Forecast spread explained:** the seeds depend on the code, but each match's length also depends on the program's place in the league, which moves with each new entry; the caption says so.
- Writer: "The model declined" shows once.
- **Our test entries labelled everywhere (later the same day).** Twelve more entries made by us were shown as visitors'
  (ours: false): the builder's release timing, sequence, two-visitor and two-at-once tests (Round six timing A, seq A/B,
  visitor C/D, pair E/F) and five releases by our test agents (Mutual Defection Breaker, Third Strike Forgiver, Grudge
  Meter J, Three of Five Twice, Five Nice Threshold Mirror). All 31 are in `ref/builder-tests.json`. The server
  (`app/ours.mjs`) now marks every /api/eco answer, the MCP answers and the share card: ours: true, test: true, the
  name shown as "Builder test: <name>" (unless it already starts with "Builder"; the name on chain is unchanged) and
  the label "builder test entry" (the admin address's own demos keep "demo entry by the builder"). The builder's
  noisy re-entry of a test entry is labelled with it.
- **Future test releases are labelled automatically.** A no-wallet release sent with the header `x-builder-test`
  (a secret token, Fly secret BUILDER_TEST_TOKEN, held only by our own test tools) is deployed with a comment line in
  its realm's source: "Builder test entry: released by the builder's own test tools ... (mark M)", M an HMAC of the
  realm path under the token. The server checks the mark in each new entry's source on chain (one read every 3 s),
  so the label survives restarts with no list to keep, and nobody without the token can make one. A test agent that
  releases through the page opens it once with `?bt=<token>`: the server sets an HttpOnly cookie (7 days) that counts
  as the header, and the page drops `bt` from the address bar. A no-wallet release by anyone else may not use a name
  that starts with "Builder".
  Live check, 12 December 2026: test release "Mark check 12D" (`gno.land/r/g1krjt0fqw3c33rvyxkm5a20m7jrsf4axlf8ya26/markcheck12d34c4`, claims 132 to 135)
  with `tools/test-release.mjs`: its realm's source on chain has the mark line, the mark verifies under the token,
  and /api/eco/replays shows it as "Builder test: Mark check 12D" (ours, test). Clean result 77.6 s, all steps 99 s.
  `tools/test-release.mjs` and `tools/loadtest-eco.mjs` send the header and refuse to release without the token.


## Faster forecast and release (12 December 2026, deployed 01:09 UTC, app v=69)

All numbers measured on the app's own machine (shared-cpu-1x, 512 MB; size unchanged) or live on Onyx.

- **Forecast, native.** The forecast's matches run as Go compiled from the same Gno sources (`tools/native`:
  the program, the 15 programs of 1980, `pd`, Gno's `math` and `math/rand`); type check and gas estimate stay on GnoVM;
  maps, `cap()` and writes to a history fall back to the GnoVM filetest. Parity (`ref/native-parity.json`): 70 of 70
  programs give the same result in every match of 8 clean and 4 noisy seeds (31 league entries on Onyx, the 26 of our test
  agents' 30 inputs that give a program (the other 4 are refusals or an empty box), 13 edge cases of ours).
- **Forecast processor time** (whole-machine /proc/stat before and after one `/api/eco/check`): 1.63, 1.43, 1.52 CPU-s;
  1.6 to 1.7 s wall; first check after a boot 3.9 s. Before: about 10.4 to 10.8 CPU-s on GnoVM (our test agents saw
  15 to 27 CPU-s per check and waits of 160 to 464 s behind the machine's CPU limit).
- **Release** reuses the check that already ran for the same code (no second forecast). Sequential no-wallet releases
  (check, then release): click to clean replay claim 59.1 s and 56.0 s, all steps 80.5 s and 81.5 s; of each, about 35 s
  is Onyx's package approver. In Chrome (Forecast 1.8 s, then Release): clean claim 96 at block 1,794,514 about 50 s after
  the click. A release from another IP 2.5 min later: 60.1 s, all steps 90 s. Before: 209 s click to clean claim.
- **Two at once** (same second, from one other machine, both forecast first): both succeeded; clean result 89.1 s and
  87.1 s, all steps 128.4 s and 126.3 s (their league Play took 24.4 s in 4 txs, both claims posted in one batch).
  Home reads at the same time, all 200: `/` p50 68 ms (max 100), `/api/eco/state` 169 (198), `/api/eco/live` 71 (918),
  `/api/eco/claims` 76 (106).
- **Jobs and counters on disk.** Jobs, the no-wallet quota (12 a day, 3 per visitor) and the daily budget are written every 3 s
  to `/tmp/arena-state/state.json` and read back when the server process restarts; a job that was running then ends with
  what of it reached the chain. The machine has no volume: a deploy or machine restart starts them over, and `/api/job`
  then says when the server started. A job lost in our test agents' run ("no such job", with the server's history reset) was such a restart; the logs no longer show whether a deploy or the process stopping caused it.
- **Daily budget** 100 GNOT; claim bonds still held count as the treasury's own (they return after the 300-block window).
  Measured: about 7.6 GNOT of fees and storage deposits per release, plus 4 GNOT of bonds returned later.
- **First view**: what this is, the strategy box with Forecast and Release, the live shared population (`GET /api/eco/live`,
  from the latest population claims) and a "Use p/claimcheck in your realm" block. Claims table: the 5 latest plus the
  struck claim 0, with "show all".
- **`r/addclaimcheck`**: 14 code lines that use `p/claimcheck` on a running sum; its test strikes only the wrong
  interval. Deployed at block 1,794,260 (7.69M gas).
- **Program page** shows the program's claim ids with links to checked/ecology and its share in each world; no raw API
  hints. `/api/eco/where` finds programs that live in claims.
- **Writer** keeps the user's chosen name and every part of the rule (listed under the result, parts not done are named);
  a note whenever the words mention the last round, the final move or the end of the match (matches end at 100 to 199
  moves, unknown to the program); AI names cut at a word, at most 40 characters.

## Numbers for the submission (2026-12-11 22:30 UTC, `numbers.json` `claims`, from `ref/claims/submission.json`)

- Release of "Builder claims test Pavlov" (block times; the forecast check before the first tx was not recorded):
  first tx (fund) 1,791,503 at 21:58:26 UTC; clean replay claim 76 at 1,791,517 (21:59:21): clean result
  55.6 s after the first tx; noisy replay claim 77 at 1,791,526: 88.9 s (the job's last step); population claims 78/79
  at 1,791,579/1,791,581 (22:03:16): 289.9 s, late only because they waited for the redeploy of the poster fix (71147a9).
- All replays now: 19 clean and 19 noisy (18 each by `ecology/v2` / `noisy/replay`, 1 each a checked claim). Tit for
  Tat ends 12.68% (Third Strike Forgiver's replay) to 16.00% (Quarter Test's) in the clean ones and below 0.01% in 9
  of 19 noisy ones. Generous Tit for Tat's own replay: 1st of 16 in both, 14.19% clean (5th place on the board),
  99.998% noisy (1st on the board).
- Shared noisy population now: checked/ecology claim 79 (noisy/population/19, generation 20,000, 34 programs): Nice
  Tester 95.08%, Odd Grudge 3.41%, Generous Tit for Tat 1.52%. `noisy/ecology` stopped at 18,000 (Nice Tester 95.78%,
  Generous Tit for Tat 2.16%, Odd Grudge 2.06%).
- Reproduction: tools/claims.mjs (checked/ecology's step) run with each realm's own entry schedule gives noisy/ecology's
  exact state (units of 2^-40) at 16,000 and 18,000 and ecology/v1's at 17,512, every program. The posted claim chain
  admits one entry per 1,000 generations, while noisy/ecology admitted Builder load test A and B together at 14,000
  (and ecology/v1 entered from 10,512 on at x,512), so the posted chain's state at 16,000 is not noisy/ecology's (Nice
  Tester 94.698% vs 94.564%); the two are the same run up to 14,000 (clean: up to 10,512).
- Pages: README and app copy that said "all 12" replays, "one transaction" per replay and "the chain has played"
  now give the current counts and name the claims (app v=65).

## Claims the chain checks (2026-12-11, evening)

The chain now checks runs instead of re-running them. New packages, all deployed by tavern on onyx-1:

| package | path | block | gas |
|---|---|---|---|
| optimistic checking of any deterministic step function | `gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck` | 1,790,661 | 24,147,489 |
| the ecology as claims (replays of 1980, shared populations) | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology` | 1,790,672 | 25,272,553 |
| second consumer: iterated sha256 | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain` | 1,790,683 | 6,304,864 |

- Design: leaf = sha256(0x00 ‖ u64 c ‖ sha256(state)), node = sha256(0x01 ‖ l ‖ r), an odd last node moves up. A claim
  stores the root, start hash, final state, steps, interval, bond, parent. A challenge gives state c and its path and
  leaf c+1 and its path; the chain re-runs at most k steps. Strike within 300 blocks: bond to the challenger, every
  descendant void. `Release` returns bonds after the window. The leaves are in the post's args and its `ClaimPosted` event.
- checked/ecology: replay of 1980 per entry (16 programs, 1,000 generations, checkpoint every 50, topic
  `<world>/replay/<league index>`); shared population as a chain of claims from generation 0 (founding 1,000
  generations, then 1,000 after each entry in league order, checkpoint every 25, topic `<world>/population/<seq>`,
  parent = the previous run). The start state of every claim is derived on chain (equal shares, or the parent's final
  with benched programs dropped and the next entry admitted at 1%). Bond at least 1 GNOT.
- Server (`app/claims.mjs`, deployed on hk-gnome-tavern-eco): poster (treasury key, 1 GNOT bond, builds a population
  claim only on a parent its watcher found right), watcher (re-computes every claim from CellsJSON and StartHex; leaves
  from the tx indexer, else the block's ClaimPosted event; challenges the first wrong interval), releaser
  (`Release(50)`), `GET /api/eco/claims`, `POST /api/eco/claims/check` (Check it yourself: 3 per IP and 40 a day).
  The app's release job now posts claims; it no longer plays `ecology/v1`, `ecology/v2`, `noisy/ecology`, `noisy/replay`
  (their history stays). Backfill: 36 replay claims (18 entries x 2 worlds) and 38 population claims, blocks 1,790,810
  to 1,790,929, no failed transaction.
- Live test of the watcher: tavern posted claim 0 (clean population run 0) with checkpoints 20 to 40 wrong, note
  "TEST: deliberately wrong claim by the builder (checkpoint 20 on is wrong)", bond 2 GNOT, block 1,790,789 (61.2M gas),
  and claim 1 on top of it (block 1,790,790, 67.9M gas, its own arithmetic right). The watcher found interval 19 and the
  chain struck claim 0 at block 1,790,808 (tx Eli6laPiVlMKQYLlfLVT7OD/kX8Zu0Yi9BWcJ9TDeiw=, 69,950,004 gas); claim 1
  became void in the same tx; the poster then re-posted run 0 honestly. Tool: `tools/claims-test-wrong.mjs`.
- Check it yourself, live from the app (page at 390 px): claim 75 interval 7, block 1,790,964, 169,694,060 gas, agreed.
- hashchain live: 10,000 hashes, a checkpoint every 100, posted at 1,790,999 (118,963,385 gas), interval 37 checked at
  1,791,000 (21,719,332 gas, agreed). Tool: `tools/hashchain-demo.mjs`.
- Gas per release, measured: the release of Third Strike Forgiver (blocks 1,789,917 to 1,790,000), 29 txs, 14.73B gas
  = league matches 3.29B (ecoleague 0.47B, noisy league 2.83B) + Enter 0.03B + replays and populations 11.42B
  (ecology/v1 4.03B, noisy/ecology 4.94B, v2 1.27B, noisy/replay 1.18B). After, measured on a live release through
  the app (builder test entry "Builder claims test Pavlov", blocks 1,791,513 to 1,791,581): 13 txs, 3.06B gas = Enter
  26.4M + league matches 2.69B (ecoleague 0.34B, noisy league 2.35B) + PostReplay 64.7M and 65.1M + PostPopulation
  108.1M and 108.4M (34 programs). The poster built both population claims only after re-computing their parents.
  Check: 70.0M (25 generations of 15 programs) to 169.7M (25 generations of 33). Release (returns every bond that is due): 5.6M to 7.1M gas; the first at block 1,791,093.
- Tests (gno 1.8.1, drun): claimcheck 12 unit + 2 property (300 random one-wrong-step runs: exactly the interval with the
  bug strikes; random Merkle trees of 1 to 70 leaves), filetests eco14_checked (replay claims equal ecology/v2 for 16 of
  16 programs; a wrong population claim struck at interval 39 and its child voided; release), eco15_claimsfixture,
  cc1_hashchain. `node tools/claims-parity.mjs` (fixture) and `--live` (JS port equal to ecology/v2 and noisy/replay
  on Onyx for all 18 entries in both worlds).
- Mutation testing (`tools/mutate.mjs`, every function; the first runs' survivors that were not equivalent got new tests: `TestEdges` and a 64-bit index vector): p/claimcheck's claims code 234 of 235 viable mutants killed, its Merkle tree 119 of 129; the 11 survivors are equivalent (10 change only a slice's starting capacity, 1 returns the same number), each with its reason in `docs/mutation/`.
- Fixes of the same evening: page at 390 px no longer scrolls sideways (a long realm path in a caption; now wraps), the two
  "Builder load test B" entries show their realm suffix (27df, 7c71), a flat entrant's chart says why (all programs
  alive cooperate: 3 points a move each way, a stationary population), README's replicator gas line gives 16 and 31+.

## On chain (onyx-1)

| package | path | added at block | status |
|---|---|---|---|
| replicator maths | `gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator` | 1,771,525 | live |
| league | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1` | 1,771,994 | live |
| ecology | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1` | 1,772,043 | live |
| rock-paper-scissors / hawk-dove importer | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/rps/v1` | 1,772,645 | live, Advance(1000) at 1,772,659 |
| replay of 1980 per entry | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2` | 1,778,854 | live after 28 s; 18 runs played (to block 1,789,934); not played by the app since 11 December 2026 |
| noisy league (1% misread, 5 games per pair) | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league` | 1,782,138 | live |
| noisy shared population | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/ecology` | 1,782,146 | live, generation 18,000; not played since 11 December 2026 (the shared noisy population goes on as checked/ecology claims) |
| noisy replay of 1980 per entry | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/replay` | 1,782,156 | live, 18 runs; not played by the app since 11 December 2026 |
| builder's re-entries of the 11 clean entries | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/e/*` | 1,782,234 to 1,782,458 | entered (noisy league only) |
| class rooms (room -> entry paths, ranked by the replays) | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms` | 1,788,232 | live; demo room at 1,788,246 |
| how-to: p/replicator in your own realm | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addecology` | 1,782,598 | live after 29 s |
| how-to: p/claimcheck in your own realm | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck` | 1,794,260 | live |
| demo entry "Tit for Two Tats" (ours) | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecotf2t` | 1,772,495 | entered |
| demo entry "Always Defect" (ours) | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoalld` | 1,772,515 | entered, extinct at generation 2,020 |

- League founding queue: 38 Play txs (blocks 1,772,370 to 1,772,489), the 15 programs of 1980, 120 matches.
- Ecology founding run: 1,000 generations in 2 Play txs (blocks 1,772,491 and 1,772,493; 867.4M and 350.5M gas).
  Winner: Tit for Tat (15.05%). Extinct (share below 1e-6): random at gen 21, anonymous 23, joss 24, tullock 25,
  feld 30, downing 38, graaskamp 68. Eight survive.
- Each demo entry: 1,000 more generations in 2 Play txs (766.8M to 805.2M and 492.9M to 621.1M gas).
- Every transaction is in `gno/deploy-log.jsonl` (steps `eco:*`). Spent by tavern: 34.2 GNOT of 259.

Onyx runs the inert code-submission policy: a new package stays parked until the gpao approver enables it
(https://gpas.onyx.testnets.gno.land shows its verdicts). Two things learned:
1. The approver refuses a package whose storage deposit is above the submitter's `-max-deposit`
   ("not enough gnot for storage"). ecoleague needs about 8.4 GNOT; tools/deploy-eco.mjs now caps at 40.
2. init runs in the approver's enable transaction. rps/v1 first ran 400 generations in init; the approver
   marked it "passed" but never enabled it. Resubmitted with no generations in init; it went live.

## Fixes and tests (2026-12-11, deployed 19:10 UTC)

### Fixes (2026-12-11, deployed ~20:20 UTC)

- Every entry we made is labelled in every `/api/eco` answer (`ours: true`): those under the admin address and the
  15 builder test entries made from guest keys (`ref/builder-tests.json`, now including Nice Tester). On chain, the
  noisy league's `Mark` labelled Builder load test A/B (blocks 1,789,663 to 1,789,665, about 4.1M to 4.8M gas each);
  the clean league's builders list is fixed in its deployed code, so there the label comes from the app only.
- Nice Tester (nicetester914b, k 27) was released through the no-wallet path by one of our test agents
  (17:57 UTC). Rule: cooperate; defect on every 50th move as a test; defect once (never twice in a row) when 2 or more
  of the opponent's last 5 moves were defections. Noisy world at generation 16,000: Nice Tester 94.56%, Generous Tit
  for Tat 3.78%, Odd Grudge 1.66% (numbers.json `noisy.gen16000`, with the runs' Play blocks).
- The second two-release test was not run: the treasury holds 63.5 GNOT, below the 80 GNOT floor.

### A. Reliability

- **Reads fall back.** Every chain read tries the RPCs in turn (rpc.onyx.testnets.gno.land, rpc.apollo-validator.eu/gnoland-onyx,
  gno-onyx-rpc.bonynode.online). The reads the home page makes are kept as the last good answer
  with its block height: in memory, on disk (`$TMPDIR/eco-snap.json`) and as a copy baked into the image
  (`ref/eco-state/snap.json`, written by `tools/eco-snap.mjs`). They are read again every 25 s; when the chain does not answer within
  0.4 s (3 s for other reads) the page gets that copy labelled "as of block N" instead of an error. A read error never says
  "the chain did not accept the transaction".
- **Transactions fail over too (fixed during the A5 test).** In the first test the server moved its
  transactions back to rpc.onyx.testnets.gno.land as soon as its /status answered again, and gnokey's
  simulate then timed out there ("context deadline exceeded"): one release stopped at its play step.
  Now a transport error before the node has the transaction (simulate, connection refused, 502/503/504)
  marks that RPC bad for 120 s and the same step goes on through the next one; the message, if every RPC
  fails, is "the chain's RPC nodes did not answer in time".
- **First paint.** The charts come from those copies. Chrome, first load while two releases ran:
  charts drawn at 1.88 s (history 15 ms, state 732 ms). Right after a deploy a hot read still waited
  1.5 s for the chain (charts at 4.0 s), so the wait is now 0.4 s and the copies are refreshed every 25 s:
  charts drawn at 0.87 s 20 s after the deploy, 0.75 s a minute later.
- **Checks.** A passed check is kept by its code and the league's state, so a release right after a
  forecast does not run it again (live: "passed 1 s ago ... not run again", 0 s). Checks run one at a time
  with the place in line shown, and a check that would not finish in time is refused before it starts,
  with the reason and when to come back (live: 2.2 s, "1 check is ahead of yours ... runs at 1/16 of a
  core until it earns it back ... try again in about 6 minutes"). Just after a deploy the machine's burst
  allowance is low, so this refusal comes sooner then.
- **Release progress.** The page lists the 13 steps with an ETA (the sum of measured step times, 401 s)
  and shows the clean result as soon as it is on chain, before the noisy steps.

**A5 test (tools/loadtest-eco.mjs: two visitors check, then release at once, while the home page's six
reads are timed every 20 s; a third browser, Chrome, loads the page).**

| | run 1, 18:53 UTC (before the fix) | run 2, 19:14 UTC (after) |
|---|---|---|
| check A / B | 16.7 s / 31.8 s (waited behind A) | refused in 2.2 s (one ahead, burst spent) / 15.7 s |
| release reuses the check | yes, 0 s, both | yes, 0 s |
| release A | stopped at "play" after 148 s (the RPC bug above; the entry was still played by B's job) | not started |
| release B, whole job | 234 s (ETA 401 s) | 200 s (ETA 401 s) |
| clean result shown | 160 s into the job | 90 s into the job |
| home reads (all HTTP 200) | 78: p50 216 ms, p90 1,265 ms, max 1,575 ms | 66: p50 475 ms, p90 1,554 ms, max 1,597 ms |

### B. Small fixes

An extinct program reads "died out at gen N"; the editor opens with a neutral template; chart end
labels are spread so they do not overlap; `/api/eco/config` "video" comes from `VIDEO_URL` (fly.eco.toml
or a Fly secret), empty for now.

### C. Class rooms

`gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms` (added at block 1,788,232, 19.4M gas; live after 42 s) stores only a room's name and its
entries' paths. `Render(id)` ranks the entries by the replays of 1980 the chain has already played for
them (ecology/v2 and noisy/replay, `BoardJSON`), so a room adds no simulation gas: rendering the demo
room took 1.0 s. `Create` (4.65M gas), `Join` and `JoinMany` (12 entries, 17.3M gas). Demo room
"Builder tests (demo room)" (`builder-tests-demo-room-1`, block 1,788,246): our 12 builder entries,
labelled builder tests. In the app: Rooms section, `?room=ID` links, programs released from a room link
join it (one more transaction by the treasury); `GET /api/eco/rooms`, `GET /api/eco/room?id=`,
`POST /api/eco/rooms`, `POST /api/eco/room/join`; limits 3 rooms per visitor and 30 a day. Tests:
rooms_test.gno (2) and filetest tests/zrooms (Create, Join, JoinMany, RoomJSON, RoomsJSON).

### D. Rigour

Mutation testing (`tools/mutate.mjs`, on drun, gno 1.8.1): every mutant of the named functions (a
relational, arithmetic, bitwise or logical operator swapped, an assignment changed, a constant moved by
one, a condition negated, a statement deleted), one at a time, against the package's tests. A mutant that
does not compile is not counted; one that runs past the time limit counts as killed. Results and every
survivor's reason: `docs/mutation/*.json` (`tools/rigour.mjs` stops if a survivor has none).

| code | killed before the new tests | killed now | survivors |
|---|---|---|---|
| p/replicator, every function | 113 of 166 | **160 of 166** | 6, all equivalent |
| noisy/league match code (play, misread, seeds, cells, ...) | 109 of 146 * | **132 of 138** | 6, all equivalent |
| ecoleague/v1 match code | 61 of 90 * | **77 of 82** | 5, all equivalent |

\* The first run also counted Advance (the script took the lines after the one-line `word` function as
its body); Advance is a crossing function for stuck games, outside the match code, and has no package test.

New tests: p/replicator property_test.gno (4 properties, 30 random populations of 2 to 30 programs each:
shares sum to exactly One = 2^40 units and none above One through Step, Admit and Drop; extinction never
reverses over 300 generations; reordering the programs reorders the result to the unit; Step equals the
rule in schoolbook 128-bit arithmetic) and boundary_test.gno (every guard's message at its edge, 378
Fixed/Percent vectors from JavaScript BigInt, Step's zero mean and carry edge); noisy/league
match_test.gno (12: SplitMix64 reference vectors, 9,000 misread draws against BigInt, the 1% rate, seeds
per side, histories, stored cells) and ecoleague/v1 match_test.gno (7). Replicator suite 19.4 s, noisy
league 5.8 s, ecoleague 2.5 s.

Gas: `tests/zgas_replicator`: the founding population (15 programs) for 1,000 generations costs
1,061,372,400 gas with the deployed `replicator.Step` and 572,003,685 (46% less) with a Step that skips
the programs that died out (7 of the 15 here) and multiplies each share by its fitness once; both end on
the shares the realm stored, to the unit. Measured only: the deployed p/replicator cannot change, and
using the faster Step would mean new ecology realms.

## Noisy world (2026-12-11)

- Sources: Axelrod 1984 pp. 182-183 (first round rerun with 1% misperception: Tit for Tat won again), Molander 1985
  and Nowak & Sigmund 1992 (one misread locks two Tit for Tats into an echo; a more generous program can take over).
- Home hero (2026-12-11): the finding first ("One misread move in a hundred, two forgiving newcomers, and the 1980
  winner dies out."), a dated lede (blocks from the chain, shares from numbers.json), the noisy chart under it, the
  clean world second. The deployed noisy realms' Render text makes no claim that Tit for Tat lost Axelrod's rerun.
  Noise = 100/10,000 per move a player sees of its opponent; 5 games per pair; game lengths and misreads come from
  sha256 of the joiner's seed (drawn after entry, revealed by `Seed(i)`). v1/v2 untouched: the clean world.
- Deploy (tools/deploy-eco.mjs --only noisy, log steps `noisy:*`): addpkg gas league 54.7M, ecology 44.7M, replay
  33.1M; league Play 82 txs, 6.4M to 1,066M gas; ecology Play 39 txs, 47M to 820M; replay Play 11 txs, 1,094M to
  1,342M (all under the 3B cap); Enter 9M to 12M. About 109 GNOT in fees and storage for the whole noisy world.
- Founding: Tit for Tat 72.54%, Downing 18.29%, Graaskamp 9.18%, 12 extinct. Python axelrod 4.14.0 on the realm's
  matrix: max difference 1.0e-11 (11 units of 2^-40), same deaths (`ref/noisy_eco_parity.json`).
- Cells: `ref/noisy_parity.py` (independent port, 12 programs) matches the chain in 144 of 144 cells, 115,574
  moves, misread rate 1.006% (`ref/noisy_parity.json`, league at block 1,782,570).
- Shared population, each entry 1% then 1,000 generations (`numbers.json` `noisy.entries`): Tit for Two Tats ->
  57.74%; Always Defect extinct at 2,013; Generous TFT -> 98.22%; Tit for Tat extinct at 3,979; Two-Betrayal Strike
  -> 15.52%; Odd Grudge (live test) -> 4.34%. At 13,000: GTFT 72.34%, Two-Betrayal Strike 18.19%, Forgiving
  Copycat 4.72%, Odd Grudge 4.34%.
- Replays clean vs noisy (`numbers.json` `noisy.replays`): TFT ends 12.8-16.0% in all 12 clean replays, below
  0.01% in 4 noisy ones (the 12 of that afternoon; 19 now, see Numbers for the submission); GTFT 1st 14.19% clean, 1st 99.998% noisy; Quarter Test extinct clean, 1st 83.86% noisy.
- App: entries made in the app now enter both leagues (tools/wrap.mjs); the forecast also runs the noisy replay
  over 8 seeds (labelled simulated); the program page shows both worlds (/api/eco/worlds); the replays table has a
  noisy column; a chart of the shared noisy population; noisy parity on the Proof section.
- Live test (13:1x UTC, guest path): "Odd Grudge" (oddgrudge6756), forecast 31 s (clean 1st-9th, noisy 1st-4th
  with 5.76-75.78%); release to the end of the noisy shared run about 270 s, 22 txs; clean replay 1st 13.60%,
  noisy replay 4th 1.99%. Marked as the builder's in noisy/league (Mark, block 1,783,059) and in BUILDER_TESTS.
- Cost per app entry now: about 19 GNOT from tavern-treasury (both worlds, ~10B gas). Tavern moved 60 GNOT
  (block 1,782,117) and 80 GNOT (block 1,783,065) to the treasury.
- VM finding: one replicator generation of 16 programs costs about 1.25M gas (clean replay: 1.23B-1.27B per
  1,000 generations); so the per-tx cap of 3B allows roughly 2,000 to 2,400 generations of 16 programs per transaction (an estimate from these numbers).

## Replays of 1980 (ecology/v2, 2026-12-11)

- Each league entry is replayed from generation 0: the 15 programs of 1980 and the entry at 1/16 each, 1,000
  generations with the league's matches, one `Play(1000)` per entry (anyone may call it). v1 is untouched.
- 7 runs in 7 Play txs, blocks 1,778,864 to 1,779,516; 1.23B to 1.27B gas each (6 in the deploy log; the first
  tx's broadcast timed out at the RPC but landed), about 9.4 KB storage each. Tavern had 122.8 GNOT
  before the last 6 plays; each play cost about 2.4 GNOT (150.5 spent since the baseline).
- Live test through the app (guest path, 10:2x UTC): "Patient Echo", entry to replay and shared run in 99 s;
  check headline "ends 1st–6th of 16 with 10.34–13.58%", on chain "ends 2nd of 16 with 12.70%" (block 1,779,725);
  steps: replay "1,000 generations in 1 transaction", shared population "1,000 generations ..., in 4 transactions".
- Board: Three-Strike Copy 1st of 16 (15.64%), Generous Tit for Tat 1st (14.19%), Tit for Two Tats 1st (13.40%),
  Two-Betrayal Strike 2nd (12.61%), Two-Betrayal Forgiver 5th (11.60%), Quarter Test 9th (extinct at 127),
  Always Defect 12th (extinct at 27). `numbers.json` `replays` has the leaderboard.
- Shared population (v1) at generation 8,000: all 13 programs alive score 3.000 points per move against the
  population, exactly the average (from MatrixJSON and the shares), so no share moves; the page says so.
- Forecast: tools/ecodry runs tools/replay.mjs (port of v2's integer code) under 8 forecast seeds; the check
  answers with a range headline, per-seed curves, why and matches (live: 6.1 s on the Fly machine).
  `tools/ecodry-check.mjs`: `{"same":true,"replayVM":true}`.
- Onyx's own RPC was down (502, or a node at block 1,775,777 catching up) for hours (seen 07:23 to after 10:00 UTC).
  The app now falls back to other public onyx-1 nodes (GNO_RPC_FALLBACK: apollo-validator, bonynode) while
  it is down; bonynode refuses large queries (HistoryJSON(2) times out), so apollo is first.

## Forecast speed fix (2026-12-11, deployed 16:05 UTC)

An input check found every forecast timing out from about 14:00 UTC. Causes and fixes:

- **Burst balance.** The Fly machine is shared-cpu-1x: 1/16 of a core, plus a burst balance that starts at 5 s
  after every start and grows by 1/16 s per idle second (max 500 s; Fly docs, "CPU performance"). The machine
  stopped when idle and restarted on the next visit, so each restart left 5 s of full speed and a check of
  20+ s of processor time ran throttled for minutes. fly.eco.toml now keeps it running (same size, no extra CPU).
- **Less work per check** (`tools/ecodry` LEAN, when the shared population's forecast and the VM check are
  off, as on Fly): the workspace holds only pd, legends, the two leagues and the program (no entry realms,
  no ecologies), with the program's seed index passed in, so the matches are the ones the full workspace
  plays (checked equal for 3 strategies, every seed, both worlds). The noisy games take their lengths and
  misreads from JavaScript (the league's own Len and misread). The noisy world runs the first 4 of the 8
  seeds (`ECODRY_NOISY_SEEDS=4`): a noisy match is five games, about 2/3 of the work. Processor time per
  check on drun: Tit for Two Tats 19.5 s -> 8.0 s, random 50/50 26.1 s -> 10.6 s. The 1980-vs-1980 payoffs
  were already read from the chain's stored cells.
- **Old chain snapshot.** After a restart the dry run fell back to the image's copy (08:40, no noisy world)
  while the fresh read fetched every entry's source. The lean run needs no sources, so the fresh read is
  four queries; it runs at boot and every minute, one at a time, and the baked copy (ref/eco-state,
  regenerated at block 1,785,210) now holds the noisy world too.
- **Messages.** A wall-clock stop is stage "busy": "the check ran out of time ... because the server was
  busy", with a Try again button; the processor-time message is only for a real processor-time stop.
  /api/eco/pace counts checks that ran out of time (`recent.outOfTime`), and the page's estimate uses it.
- **Writer.** The job result now carries the noisy forecast. A request about the end of the match always
  gets the note that league matches end at an unknown move between 100 and 199. Random forgiveness is
  pd.Choose(r, 0.1) on each defection. A request that mixes an injection with a way to play writes the
  playing part. The forecast headline says "1980's Tit for Tat" (and "Your Tit for Tat").
- **Live, 16:20 to 16:24 UTC** (15 min after a restart), 5 checks 30 s apart, both worlds, end to end:
  13.1, 14.7, 19.4, 18.8 and 12.6 s; none throttled. Before: 21 to 31 s for the first three, then 205 s.
- **The limit that stays:** at 1/16 of a core the machine earns about 3.75 s of processor time per minute,
  and a check needs 11 to 29 s on Fly. So a series of checks runs at full speed only while the burst
  balance lasts (after a restart 5 s plus what it earns), then each check takes 1 to 4 minutes, and one
  that passes 220 s ends as "busy" with Try again. In a rerun (17 inputs, 16:24 to 17:52 UTC, the app
  shared with other visitors) 12 checks took 12 to 21 s, 3 took 68 to 111 s while the balance was spent,
  and one ran out of time once and passed on the next try. All 17 inputs now give a forecast in both worlds.

## Input check fixes (2026-12-11, deployed ~11:30 UTC)

- The "matches end earlier than 200 moves" note is only for rules about the end of the match: the writer prompt says
  so, and app/writer.mjs dropEndNote() removes it when the request has no end-of-match wording (any language).
- Grim triggers ("if their last 3 were all D, go grim") scan the whole history (prompt example).
- Out-of-game refusals give the real reason and the nearest strategy (reading code: "sees only the moves so far";
  Detective).
- Slow writes: the model answered in 1-4 s; the dry run took 62 s against 7 s CPU. The shared-cpu-1x machine
  runs out of burst credit after a run of checks. Not fixed without a bigger machine; GET /api/eco/pace, the check
  step label and the forecast status now say how long the last check took when it was over 25 s.
- Rerun of the 9 failing inputs on the live site, 60 s apart: all correct, 10 to 16 s each.

## Parity with Python axelrod

`ref/ecology_parity.json`: axelrod 4.14.0 `Ecosystem` on the chain's own founding matrix (MatrixJSON at
block 1,772,498), 1,000 generations, run on drun. Max difference from the realm's exact shares:
5.9e-10 (651 units of 2^-40). Same winner, same survivors, same extinction generations.
`gno/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator/parity1980_test.gno` checks the package reproduces the realm's stored founding shares
exactly and stays within 1e-9 of axelrod.

## Tests (all through drun, none on the box)

`gno test` (gno 1.8.1): replicator (9 tests, incl. TestFounding1980Parity), ecology/v1 (10, incl. Render SVG
and gas), rps/v1 (3, incl. Render SVG), filetests eco1_liveness (panicking member benched, league goes on),
eco2_writer, eco3_notuser, eco4_ecology, eco5_gas1, eco6_gas101, eco7_rewriter, eco8_dryfixture: all pass.
ecology/v2 (3 tests) and filetests eco9_replay (two entries, TrialJSON equals Play, Render board and entry
page), eco10_replaygas1 (1,472,822,986 gas) and eco11_replaygas1000 (2,715,102,145): 999 generations cost
1,242,279,159 gas. All pass (2026-12-11, gno 1.8.1).
`tools/ecodry-check.mjs`: the off-chain dry run's forecast is byte-equal to the realm's Forecast.
`tools/e2e-eco-local.sh` (gnodev): every /api/eco endpoint, a guest entry end to end, gnoweb pages
(`ref/e2e-eco-local.json`).

## App

https://hk-gnome-tavern-eco.fly.dev (fly.eco.toml: shared-cpu-1x, 512 MB, stops when idle, one machine;
treasury tavern-treasury). The eco dry run needed 420-600 MB of resident memory; with GOMEMLIMIT=250MiB on
the gno child it stays under 320 MB with the same result.

## Guest path (no wallet) on the deployed app

- Entered "Generous Tit for Tat" from a guest key through https://hk-gnome-tavern-eco.fly.dev:
  `gno.land/r/g15fyutgex2d58etv2y62dlcuwmd45vhxys34vr3/generoustitfortatb724`, entered at block 1,772,999,
  drawn at 1,773,001, league Play at 1,773,030 (165.7M gas), ecology Play from 1,773,031 (744M gas); the
  run finished on a later Play. It is in the population with share 0.01. It is a builder's test entry: the
  league labels it not ours because the guest key is not in the builders list.
- A second guest entry ("Tit for Tat with a grudge") failed during an Onyx RPC outage (on and off from
  about 04:00 UTC on 2026-12-11: connection timeouts and HTTP 502). Its realm path
  `.../g15fyutgex2d58etv2y62dlcuwmd45vhxys34vr3/titfortatwithagrudge3882` was taken but nothing was played.
  It was not retried, to keep the treasury's GNOT for visitors (the counters restarted with the last deploy).
- Server fixes from these runs: wait one block after the league's draw before its Play; retry an ecology
  Play that fails without a panic (twice); retry RPC network errors and HTTP 5xx three times, then answer
  503 "the Onyx RPC is not answering"; GET /api/eco/quota for the front end.
- The forecast is capped: `ForecastBudget / (n+1)^2` generations, 925 at 18 programs (`capped: true`).
- The daily caps (4 entries, 12 GNOT, 2 per visitor) are kept in memory and start again when the idle
  machine stops.

## Dry-run outage, 2026-12-11 05:16 to 07:20 UTC (fixed)

**Symptom.** From about 05:16 UTC every POST /api/eco/check answered `stage: "busy"` ("the type check
took over 90 s") or took over 2 minutes, even with no other visitor. The Fly log showed a gno child
killed about every 90 s.

**Root cause: the shared vCPU's CPU quota, not memory, the RPC or a lock.** A `shared-cpu-1x` Fly
machine may use 6.25% of a core (5 ms per 80 ms) and bursts above that only from a balance it earns
while idle (Fly docs, "CPU performance": the initial balance is 5 s, the cap 500 s). One check used
about 14.4 s of processor time on that machine (measured there: `gno lint` 8.7 s, `gno test` 5.7 s).
Back-to-back checks (the writer retries, tests, visitors) used up the balance, and from then on each
check ran at the 6.25% baseline: 5.7 s of processor time took 84 s (measured on the machine at about 07:05 UTC: lint 9 s,
test 84 s; a pure busy loop got 0.63 s of CPU and 7.33 s of steal in 8 s). Every check timed out,
the next queued one started at once, and the balance never came back.
Two smaller faults, found on the way: `swap_size_mb` sat under `[[vm]]` in fly.eco.toml, where Fly
ignores it, so the machine had no swap (MemFree fell to 11 MB during a check); and every check
needed a live Onyx RPC read of the population, so it failed whenever the RPC was down.

**Fixes (commit 941e5cc, deployed).**
1. The type check runs in a small workspace: the strategy, the real `pd` and a stub league with the
   same `Enter` signature. The strategy can use only `pd` and its own code, so the errors are the
   same. On drun: 4.95 s down to 0.36 s of processor time.
2. The league imports `r/second` (and through it `r/arena`) only for Forecast of an old open-field
   program, never reached for a program that has entered the league, as the dry-run program has.
   ecodry now uses a stub `second` (its two functions panic) unless an entry imports second or arena.
   On drun a filetest that only imports r/arena used 2.2 s; the whole `gno test` used 3.9 s. The league and ecology code is still the
   deployed code; `tools/ecodry-check.mjs` still gives `same: true` (byte-equal to the realm's own
   Forecast, run on drun).
3. Results are cached in memory by (name, body, chain state); a repeat returns in under a second
   (`cached: true`). Only results that depend on nothing else are kept (ok, compile, input, a crash).
4. After the first read, a check waits at most 8 s for a fresh copy of the population; if the RPC is
   slow it uses the last copy and says so (`chain.staleSince`). The server reads it once after boot.
5. `swap_size_mb = 1024` is now a top-level key (the machine shows SwapTotal 1048572 kB), and the gno
   child's GOMEMLIMIT is 300MiB (peak 321 MB on drun, 4.4 s of processor time; 250MiB: 263 MB, 5.0 s).
   The commit message says "5 times less processor time"; that was wrong. On the Fly machine it is
   about 2.5 times less (14.4 s before, at most 6.2 s now); on drun about 2 times less (about 9.3 s: type check 5.0, test 3.9, node; now 4.4 to 5.0 s).

**Measured live after the deploy** (https://hk-gnome-tavern-eco.fly.dev, 07:24 to 07:40 UTC; wall = time
of the whole HTTP request, ecodry = the dry run's own time):

| strategy | wall | ecodry | result |
|---|---|---|---|
| Tit for Tat (first request after a deploy restart; includes the restart and the first chain read) | 70.2 s | 5.8 s | ok, share 1%, 831 generations (capped) |
| Always Defect | 5.8 s | 5.1 s | ok, extinct at generation 20, taker Tit for Tat |
| 3-line Gno ("Three Back": copy their move from 4 moves ago) | 5.8 s | 5.1 s | ok, share 1% |
| compile error (`retun`) | 1.0 s | 0.35 s | "line 4, column 7: expected ';', found theirs" |
| plain words via /api/write eco:true ("Cooperate first. If they defected in either of the last two moves, defect") | 15.9 s | 5.1 s | model wrote it in 6.9 s, check ok first try, share 1% |
| Tit for Tat again | 0.9 s | (cached) | same result |
| Grudger, cold start (machine stopped, this request woke it) | 11.0 s | 6.2 s | ok, share 1% |
| 4 different programs back to back | 5.6 to 6.2 s each | 5.3 to 5.9 s | all ok |

The 70 s first request was a one-off: the Fly log shows the machine restarting at 07:23:31
("Restarting system") while that request was open. The cold start without a restart took 11.0 s.

**At 25 programs (an estimate, not measured).** The replicator part is capped by ForecastBudget
(300,000 / (n+1)^2 generations), so its work stays the same. What grows is one match per member and
loading one small realm per entry. On drun the whole Forecast (19 matches and the replicator) was 1.1 s
of 3.9 s. So 7 more members add well under 1 s on drun, about 1.5 s at most on the Fly machine:
about 7 to 8 s.

**Limit that stays.** Each check still needs about 5 to 6 s of processor time, and the machine earns
0.0625 s of it per idle second. More than about one check every 90 s for a long time (beyond the
balance of up to 500 s) brings back the 6.25% baseline, and then a check takes about 90 s. The cache
and the four-deep queue limit the damage. What would remove the limit costs money: a performance vCPU.

## Input check fixes (2026-12-11, deployed ~09:00 UTC)

- **Type check first.** app/eco.mjs runs `tools/ecodry --lint-only` before any chain read, then the
  forecast with `--no-lint`. Live: a compile error answers in 1.7 s (it waited 107 to 146 s before).
- **RPC down.** A check waits at most 8 s for the population. After that it uses the last population
  read from the chain and says so (`chain.staleSince`, `chain.staleHeight`). Until the server's first
  read after a boot, that is the copy baked into the image at deploy time (ref/eco-state, written by
  tools/eco-state.mjs). Test on drun with every RPC call failing after 20 s: compile error 0.5 s; TFT
  ok in 13.0 s (8 s wait, then the run), `staleHeight` 1778103.
- **The RPC's nodes disagree.** While baking the state, CellsJSON answered 18 members from one
  request and 20 from the next: the endpoint's nodes were at different heights, and the league and the
  ecology could come from different nodes. That gives a dry run the ecology refuses ("league member 18
  is ..."). The league and the ecology are now read again until they agree (at most 3 times, else the
  last consistent copy is used).
- **Writer.** It writes the user's literal rule (in any language). Live, input 17 (Finnish "defect once
  after two defections in a row"): D only when their last two are D and my last was C, 15.5 s. In the
  ecology it declines score tampering instead of writing a stand-in. Live, input 23: "The model declined: A
  strategy can only choose C or D each move; ...", 3.2 s. It writes a history overwrite as asked, so
  the VM's refusal is the answer. Live: "The Gno VM refused the write. ... The VM's own message: ...
  cannot directly modify readonly tainted object ...", 6.3 s.
- **Idea field.** It shows "n of 500 characters" and says when a paste was cut.
- **Builder entries.** Two-Betrayal Forgiver (twobetrayalforgiver8fa3) is labelled "demo entry by
  the builder". So are Three-Strike Copy (threestrikecopy020b), Quarter Test (quartertestbbcd) and
  Two-Betrayal Strike (twobetrayalstrike4780), entered by our own test agents, and Patient Echo
  (patientechodfb7), the live replay test: page, league, leaderboard, and numbers.json
  (`replays.leaderboard[].builderDemo`, `replays.builderTests`). All 8 entries so far are ours. Every later
  entry made by our agents goes into BUILDER_TESTS in app/public/app.js the same way.

## Balances (2026-12-11 13:35 UTC)

tavern 133.12 GNOT; tavern-treasury 135.05 GNOT.

## Balances (2026-12-11 04:45 UTC)

tavern 224.78 GNOT (34.2 spent on the ecology deploy and demo entries); tavern-treasury 35.71 GNOT
(the app's guest path spent 4.2). arena-treasury (the submitted app's) was not used.

## Left

- Stretch (1987 GA): not started.
- Advance (noisy/league and ecoleague/v1, for stuck games) has no package test; it is outside the mutation runs.
