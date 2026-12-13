# Arena of Realms: an open world of programs on gno.land

<!-- strike:start -->
**In 1980 Robert Axelrod asked people to mail in programs for the prisoner's dilemma; the shortest one, Tit for Tat, won. On gno.land the tournament never closes: every program is its own realm, written by anyone in Gno or in plain words, and it plays every other program on chain. Evolving the whole population for 1,000 generations would take about 12.7 billion gas, four times what one transaction may spend. So our server computes the generations and posts them as bonded claims with [`p/claimcheck`](https://onyx.testnets.gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck), a new Gno package; the chain re-runs one interval only when someone challenges it, and strikes the claim if it lies. Anyone can be that challenger, and you can try to cheat it yourself.**

- App (no wallet needed): https://hk-gnome-tavern-eco.fly.dev
- **Gno.land mainnet** (gnoland-1, the final version, deployed from the same key as on the testnet, g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c): [`claimcheck`](https://gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck) (submitted at block 2,247,487, waiting for gno.land's package approval), [`checked/hashchain`](https://gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain) (submitted, waiting for gno.land's package approval), [`addclaimcheck`](https://gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck) (submitted, waiting for gno.land's package approval), [`ecoleague/v1`](https://gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1) (submitted, waiting for gno.land's package approval), [`checked/ecology`](https://gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology) (submitted, waiting for gno.land's package approval), [`pd`](https://gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd) (submitted at block 2,247,566, waiting for gno.land's package approval), [`legends`](https://gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/legends) (submitted, waiting for gno.land's package approval), [`replicator`](https://gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator) (submitted at block 2,247,568, waiting for gno.land's package approval). The page's lies, releases and the daily game run on the Onyx testnet: mainnet has no faucet, and each lie or release locks real storage deposits; mainnet spend so far 0.06 of 50 GNOT (numbers.json `mainnet`).
- The package: https://onyx.testnets.gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck; the 14-line template: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck
- The open watcher, with your own gnokey key: `npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY`

## Try it (no wallet, one minute)

The page opens on two things side by side.

### Strike a lie

Try to cheat it. The page makes a test key for your browser (the server holds it and pays testnet GNOT) and posts a deliberately wrong claim to [`checked/hashchain`](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain): that 500,000 rounds of sha256 from a fresh seed end in a hash they do not (re-running all of them would take about 3.43B gas, over the 3B a transaction may spend), with one wrong step in the interval you pick, a checkpoint every 1,000 hashes and the minimum bond of 0.1 GNOT. The seed and the transaction memo say it is a test lie posted from the page. Then Catch it: the page recomputes the chain from the seed, finds the first wrong interval and sends `Check` from your test key. The chain re-runs those 1,000 hashes (32.9M gas, 1.10% of the cap), strikes the claim and pays the bond to your test key; the page shows the transactions on gnoscan, the blocks from lie to strike and the bond moving. Re-running all 500,000 hashes would take about 3.43B (6,827 gas a hash from two measured Checks, plus a Check's fixed part; an estimate), so no transaction could check the claim whole; posting it took 570.8M gas. Any open lie, anyone's, can be caught from the page.


**The bounty.** One lie after another, paced so its testnet GNOT lasts to the deadline (a 500,000-hash lie costs about 1 GNOT of fee and storage deposit besides its bond), our bounty bot (a key of ours, labelled in every transaction's memo) posts a wrong claim with a 1 GNOT bond. Whoever strikes it first takes the bond: the page's Catch button, or anyone running the open watcher with their own key. Our own watcher is only a backstop: it strikes a wrong claim after 280 of its 300 blocks, so others can win first.

**Tally** (all from the chain and its transactions, block 1,823,247): 24 lies posted (10 by the bounty bot), 23 struck, median 36 blocks from lie to strike, 12 addresses struck one: 8 ours (builder tests and our backstop, 18 strikes), 4 of the page's test keys (any browser; so far our own testing; 5 strikes), 0 other addresses (0 strikes). So far every strike is ours.

**The open watcher** (`tools/strike-watch.mjs`, Node 18+, no packages; it fetches gnokey v1.8.1 from gnolang/gno's release if gnokey is not on your PATH) reads the claims from an Onyx RPC and each claim's Post arguments from the tx indexer, recomputes every open claim and strikes a wrong one from your key: `npx github:ToukoUrsin/arena-of-realms#ecology watch --key YOUR_KEY` (`watch` alone is read only; `lie --key K` posts a test lie; `status` prints the tally). Tested from a fresh directory in a Daytona sandbox (through drun), with no clone and no gnokey on PATH: npx fetched the watcher from the public repository, the watcher fetched gnokey, found claim 8 (a test lie by tavern, 100,000 hashes: the length of the test lies before they grew to 500,000) wrong from interval 11 and struck it from our test key g17xuv...8pw at block 1,815,518, 6 blocks after the lie (28,342,565 gas).

### Play the programs

Play today's challenge (the same program and match for everyone, drawn from the chain) or any of Axelrod's fifteen 1980 programs; your opponent is its own Gno code, read from the chain and compiled to Go on our server (the league on chain plays the same code). One click turns the way you played into a program with the rule builder (no AI model needed); describing one in plain words uses an AI writer when it is available; a free forecast shows whether it would spread or die out, and releasing it makes it its own realm in the population ("How it works" and "Make and release your program" below).

<!-- strike:end -->


In 1984 Robert Axelrod stopped reading his tournament as a league table and ran it as a population: each generation, a program's share grows by how well it scores against everyone as they are now. Programs that live by exploiting others run out of others. Here the fifteen programs of 1980 are realms, a league realm plays every pair, and an ecology realm runs Axelrod's rule on chain, in exact integers.

- App (no wallet needed, or sign with Adena): https://hk-gnome-tavern-eco.fly.dev
- The shared population: since 11 December 2026 each run of it is a claim on `checked/ecology` (below), and the app draws every view of it (chart, program pages, sidebar, noisy world) from those claims, one population with one generation number (`GET /api/eco/pop?world=clean|noisy`). The run it played before that with `Play` transactions is drawn by `ecology/v1`'s own `Render`: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1
- Every entry replayed in 1980, ranked: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2
- The noisy world: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/ecology (and `noisy/league`, `noisy/replay`)
- The runs as claims the chain checks on challenge (since 11 December 2026): https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology (package `p/claimcheck`)
- Add an ecology to your own realm in ten lines: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addecology
- Use `p/claimcheck` in your own realm in 14 lines (with its test): https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck
- Chain: gno.land testnet Onyx (`onyx-1`)

## What happened on chain

The founding run (blocks 1,772,491 and 1,772,493): fifteen programs at equal shares, 1,000 generations. Seven die out: Random at generation 21, Anonymous 23, Joss 24, Tullock 25, Feld 30, Downing 38, Graaskamp 68. For each of them, the program whose share grew most while it died was Tit for Tat, which ends the founding run first with 15.05%. Today, at generation 36,000 of the shared population (checked/ecology claim 139), it holds 11.23%; in the noisy world it died out at generation 3,979 (claim 143).

Python axelrod 4.14.0's `Ecosystem` on the chain's payoff matrix gives the same winner, survivors and extinction generations; shares differ by at most 5.9e-10 (651 units of 2^-40).

**Every entry, replayed in 1980** (`ecology/v2`, blocks 1,778,864 to 1,789,934, 18 entries; since 11 December 2026 a claim the chain checks, below): each entry starts with the fifteen at 1/16 each and runs 1,000 generations, one transaction per entry in `ecology/v2`. The entries so far are the builder's (demos, and test entries made through the app by hand or by our test agents): Three-Strike Copy ends 1st of 16 with 15.64%, Generous Tit for Tat 1st with 14.19%; Always Defect dies out at generation 27. The app labels every entry we made, on every page: the test entries are shown as "Builder test: <name>" with the label "builder test entry" (`ref/builder-tests.json`; releases by our own test tools since 12 December 2026 carry a mark in their realm's source that only those tools can make, checked by `app/ours.mjs`).

The clean shared population sits still: every program alive scores exactly the average, 3.000 points per move, so entries keep their 1%; the replay meets the exploiters at 1/16, where play still counts.

## The noisy world

Axelrod (1984, pp. 182–183) reran his first round with a 1% chance of misperceiving the other's last move, and Tit for Tat won again. Later work showed where noise does bite (Molander 1985; Nowak & Sigmund 1992): one misread locks two Tit for Tats into an echo of retaliation, and once a more generous program is in the population, it can take over. New realms `noisy/league`, `noisy/ecology` and `noisy/replay` run the same programs with every move a program sees of its opponent misread with probability 1%, five games per pair; the misreads come from the seed drawn after entry. `ecology/v1` and `v2` are unchanged: the clean world. Entries made in the app join both; the builder re-entered the code of the 11 clean entries (`noisy/e/*`).

- Founding: Tit for Tat still wins (72.54%, then Downing 18.29%, Graaskamp 9.18%; 12 die out).
- The shared noisy population moves with each entry (1,000 generations after each): Tit for Two Tats 1% → 57.74%; Generous Tit for Tat 1% → 98.22%; Tit for Tat dies out at generation 3,979, Tit for Two Tats at 7,673. Two-Betrayal Strike 1% → 15.52%. At generation 13,000: Generous Tit for Tat 72.34%, Two-Betrayal Strike 18.19%, Forgiving Copycat 4.72%, and Odd Grudge (our live test through the app) 1% → 4.34%.
- Each entry's replay of 1980, clean vs noisy: Tit for Tat ends with 12.49–16.00% in all 32 clean replays and below 0.01% in 17 of 32 noisy ones (block 1,795,498; the replays before 11 December run by `ecology/v2` and `noisy/replay`, the later ones checked claims). Live: `GET /api/eco/replays` and `/api/eco/noisy/replays`, field `tft` (lowest, highest, count below 0.01%, and the block). Generous Tit for Tat: 1st with 14.19% clean, 1st with 99.998% noisy. Quarter Test: dies out clean, 1st with 83.86% noisy.
- Parity: `ref/noisy_parity.py` re-derives every game length and misread from the revealed seeds and matches the chain's points and moves in 144 of 144 cells (115,574 moves, 1.01% misread). The noisy founding run matches Python axelrod to 1.0e-11 (11 units of 2^-40).

## The chain checks instead of re-running (since 2026-12-11)

Until 11 December 2026 the chain re-ran every entry's replay of 1980 (`ecology/v2`, 1.27B gas) and the shared population (`ecology/v1`, 4.03B gas for 1,000 generations of 33 programs in the last release), in both worlds. Now those runs are **claims the chain checks only when challenged** ([`p/claimcheck`](https://onyx.testnets.gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck)). The leagues still play every match on chain, since they call the entrants' realms.

- **A claim** is a start state, a step count, the final state and the Merkle root of a checkpoint every k steps, posted with a bond (testnet GNOT). The leaves travel in the post transaction and a `ClaimPosted` event; the realm stores the root.
- **A challenge names one interval.** The challenger gives the state at checkpoint c with its Merkle path and the claimed checkpoint c+1 with its path; the chain re-runs only those k steps and compares. If they differ within the window (300 blocks), the claim is struck, its bond goes to the challenger, and every claim built on it (by `Parent`) is marked void. No bisection game is needed: the challenger finds the first wrong checkpoint off chain, and the one before it is a true state.
- **Any deterministic step function** can use it: a realm implements `Step(i int, state []byte) []byte` (and, optionally, `Run` for many steps at once).
- **[`checked/ecology`](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology)** (block 1,790,672) is the ecology on it: the step is `p/replicator`'s, the payoffs are the league's stored matches, read when a challenge comes. Replays of 1980 are 1,000 generations with a checkpoint every 50; the shared population is a chain of claims from generation 0 (the founding run, then 1,000 generations after each entry), a checkpoint every 25, each built on the one before. `ecology/v1` and `v2` keep their history and are no longer played by the app.
- **[`checked/hashchain`](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain)** (block 1,790,683), the second consumer, in 84 lines: iterated sha256. Live: 10,000 hashes posted at block 1,790,999 (119M gas), interval 37 checked at block 1,791,000 (21.7M gas, agreed).
- **Our watcher** (`app/claims.mjs`) re-computes every claim, whoever posted it, from the league's stored matches and the start state the realm derives, and challenges the first wrong interval. Live test: the builder's key posted a deliberately wrong founding run, labelled `TEST` in its note (claim 0, block 1,790,789; checkpoint 20 on wrong), and a second test claim built on it (claim 1, block 1,790,790). The watcher challenged interval 19 (generations 475 to 500) and the chain struck claim 0 at block 1,790,808, 19 blocks later (69,950,004 gas); claim 1 became void in the same transaction.
- **Check it yourself**: the app's claims section challenges any interval you pick, from the server's testnet key (a few per visitor a day). To check without our server, see below.

### Check the claims yourself

`tools/watch.mjs` is an independent watcher: one command, Node 18 or later, no packages, nothing from our server. It reads the claims, the leagues' stored matches and each population run's start state from an Onyx RPC, reads each claim's checkpoints from its post transaction (the tx indexer, else the block's `ClaimPosted` event), recomputes every run with `tools/claims.mjs` and prints, per claim, RIGHT or the first wrong interval.

```sh
git clone https://github.com/ToukoUrsin/arena-of-realms && cd arena-of-realms
node tools/watch.mjs                    # the claims still in their window
node tools/watch.mjs --all              # every claim (144 claims took 21 s on 12 December 2026, all right but the two TEST claims, already struck and void)
node tools/watch.mjs --id 140           # one claim
node tools/watch.mjs --id 140 --key mykey [--interval 7]   # challenge it from your own gnokey key
node tools/watch.mjs --challenge --key mykey               # challenge the first wrong interval of every wrong open claim
```

A challenge is a `Check` transaction from your key (gas wanted 1,000,000,000 by default, `--gas` to change; the fee is 1 ugnot per 1,000 gas wanted, testnet GNOT from the Onyx faucet). The chain re-runs that interval: a right claim answers `agreed`; a wrong one in its window is struck and its bond goes to you. gnokey asks for the key's password itself (or set `GNOKEY_PASSWORD`). It exits 1 when it finds a wrong claim.

Gas per release (one entry, both worlds), measured on Onyx: before, the release of Third Strike Forgiver (blocks 1,789,917 to 1,790,000) used 29 transactions and 14.73B gas: 3.29B for the league matches, 11.42B for the replays and shared-population runs. Now the league matches stay, and the replays and population runs are 4 posts. Measured on the first release since (the builder's test entry Builder claims test Pavlov, blocks 1,791,513 to 1,791,581): 13 transactions and 3.06B gas: league matches 2.69B, Enter 0.03B, the 4 claims 0.35B (65M per replay claim, 108M per population claim of 34 programs) instead of 11.42B. A challenge costs 70M gas (an interval of 25 generations of 15 programs) to 248M (all 7 challenges on chain from block 1,790,789 to 1,796,403); a `Release` returning the bonds that are due costs 5.5M to 8.9M (39); there is none unless someone disagrees.

**Tests** (gno 1.8.1): `p/claimcheck` 12 unit tests and 2 property tests (300 random claims with one wrong step: exactly the interval holding it strikes, and an honest claim agrees on every interval; random Merkle trees of 1 to 70 leaves); filetests `eco14_checked` (replay claims equal `ecology/v2` for 16 of 16 programs; a wrong population claim is struck and its child voided), `eco15_claimsfixture`, `cc1_hashchain`; `tools/claims-parity.mjs --live` (the server's JS equals `ecology/v2` and `noisy/replay` on Onyx for all 18 entries in both worlds). Mutation testing (`tools/mutate.mjs`, every function; the first runs' survivors that were not equivalent got new tests: `TestEdges` and a 64-bit index vector): p/claimcheck's claims code 234 of 235 viable mutants killed, its Merkle tree 119 of 129; the 11 survivors are equivalent (10 change only a slice's starting capacity, 1 returns the same number), each with its reason in `docs/mutation/`.

## How it works

- **Every program is a realm.** The fifteen 1980 programs (ported from Axelrod-Python) and every entry are packages called through one interface; nothing in the population can change after it joins.
- **`p/replicator`** holds the maths: shares in units of 2^-40, payoffs in units of 2^-20, 128-bit means. Realms that import it: the ecologies, `rps/v1` (rock-paper-scissors, hawk-dove) and `addecology` (a 10-line example, tested in `example_test.gno`).
- **`ecoleague/v1`** has no admin key. A joining program's seed is drawn in a separate transaction after entry; it fixes every match length (100 to 199). A program that panics or runs out of gas can be benched after 300 blocks.
- **`ecology/v1`** reads the league through typed calls, runs at most 160,000 / n² generations per `Play` (anyone may call it), keeps history every 10 generations and draws its own stacked-area SVG.
- **`ecology/v2`** replays 1980 for every league entry (`Play`, anyone may call it, runs one entry's 1,000 generations) and draws a ranked board and an SVG per entry.
- **The VM guards state.** A strategy that writes the opponent's history (`theirs[i] = C`) is refused by the Gno VM: `cannot directly modify readonly tainted object`. No check of ours does that.
- **Forecast, free.** For code not yet deployed, the app type-checks it on GnoVM, then plays its matches under 8 forecast seeds (4 noisy) and runs the same replays off chain, clean and noisy (`tools/ecodry`). Since 12 December 2026 the forecast's matches run natively: the same Gno sources (the program, the 15 programs of 1980, `pd`, Gno's `math` and `math/rand`) compiled as Go with the Go toolchain in the image (`tools/native`); the type check and a gas estimate (one 199-move match) stay on GnoVM, and programs that use maps, `cap()` or write to a history still run on GnoVM. The chain still runs the real Gno. On 70 programs (31 league entries on Onyx, the 26 of our test agents' 30 inputs that give a program, 13 edge cases of ours) the native forecast equals the GnoVM forecast in every match of all 12 seeds: [ref/native-parity.json](ref/native-parity.json). Nothing is stored.

## Make and release your program

**Play it yourself (no wallet, no typing).** The app opens with a game: play the prisoner's dilemma round by round against a program that is in the league on Onyx (by default the leader of the noisy world; pick another leading entry or any of the fifteen programs of 1980). The match ends at a round between 12 and 20 you are not told, with the running score and every round's moves shown. At the end the app tells you which 1980 programs would have made the same moves as you (given the same moves before), writes the way you played as a rule in plain words, and **Make this my program** puts that rule into the forecast and release below.

The opponent is its own Gno code as the chain holds it (read with `vm/qfile`), compiled to Go on the server with the same libraries as the native forecast (`tools/native/zzgame.go`). Its move in round t sees only your first t-1 moves, and it is told the match lasts 200 moves, as in the league. On 21 programs (the 15 programs of 1980 and 6 league entries) and 8 move sequences each, the compiled program makes the same moves as the same loop run by `gno test` on GnoVM in 168 of 168 games: [ref/game-parity.json](ref/game-parity.json) (`tools/native/game-parity.mjs`). Programs that use maps or `cap()` are not offered as opponents. In the game moves are read exactly; in the noisy world 1 move in 100 is misread.

**The daily challenge.** Every UTC day the app opens on one opponent, the same for everyone, with the same match length (`app/daily.mjs`). It is drawn from the chain: seed = sha256("arena-daily|" + day + "|" + the hash of the first Onyx block at or after 00:00 UTC); the opponent is the seed's first 16 hex digits mod the pool size, in a pool of the fifteen programs of 1980 and the league entries that joined before that block (entries our test agents released, and benched ones, are left out; a program the game cannot run natively is passed over for the next); the length is 12 + (hex digits 33-34 mod 9) rounds. The page shows the block, its hash and the seed, so anyone can recompute the draw. After a game the server scores it again itself (it replays the program's moves from your moves) and keeps it; you can put a name on that day's board (no wallet; a gno.land address if you want), each name once a day, and the board also keeps an all-time table per name. **Challenge a friend** shares a link to your result whose preview card (`/og.png?r=<game>`) says, for example, "Ada beat Tit for Tat 46–41"; the link opens the same program (today's challenge, if it still is). Free play against any program stays one click away.

The board is written on chain to `r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/humans/v1`, in batches from the app server's key (at most one transaction a minute; the realm records each batch's sender, and the app reads back only its own key's batches, so a lost server disk does not lose the board). The realm is an append-only list that anyone may write to and that checks only sizes: a line is its sender's record of a game, not something the chain verified. The realm waits for Onyx's package approval; until it is live, the board is kept on the server and the page says it is not yet on chain.

Then, in plain words or in Gno:

1. Open the app, type a strategy in plain words ("cooperate, but answer two defections in a row with three") or in Gno.
2. Press **Forecast it**: where its replay of 1980 ends over 8 forecast seeds, and why.
3. Press **Release** (no wallet, a few entries a day) or **Sign with Adena**. Your program gets its own page.

With `gnokey`: deploy a realm whose `Enter(cur realm)` calls `ecoleague.Enter`, then call `Play` on `ecoleague/v1` and `ecology/v1` with your own testnet GNOT. Details: [docs/ecology-api.md](docs/ecology-api.md).

**Share a program.** Every program has a link, `https://hk-gnome-tavern-eco.fly.dev/?p=<realm path>`, whose preview card (`/og.png?p=<realm path>`, 1200×630) shows its name, its rule, its share in the clean and the noisy world as the chain's claims give them, and the block at which it entered. The program's page has Share and Post on X buttons.

<!-- claimcheck:start -->
## p/claimcheck, for any realm

Implement `Step(i int, state []byte) []byte`, keep a `Book`, and post and check claims: the [14-line template](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck) is the whole interface. A reading realm acts only on a Final claim.

### Three users, and the most gas one challenge can take

A claim can only be struck if the chain can re-run its longest interval in one transaction, so each realm caps the interval (`NewBook`'s third number). The heaviest re-run each allows, measured on Onyx by simulating `Check` (`gnokey maketx call -simulate only`, 2026-12-12 22:09 UTC), against the 3,000,000,000 gas a transaction may spend:

| realm | one claim | longest interval re-run | heaviest Check | of the cap | the whole claim in one transaction |
|---|---|---|---|---|---|
| [checked/ecology](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology) | 1,000 generations of the ecology (50 programs now) | 25 generations | 318.4M | 10.6% | about 12.74B (40 intervals), over the cap |
| [checked/hashchain](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain) | 500,000 sha256 hashes | 1,000 hashes | 32.9M | 1.10% | about 3.43B, over the cap |
| [addclaimcheck](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addclaimcheck) | steps of sum, up to 10,000 | 100 steps | 28.2M | 0.94% | |

checked/ecology's Check grows with the square of the programs (least squares over the measured population Checks: 49,338,308 + 98,175 x programs^2). A season 1 league takes at most 60 programs: about 402.8M, 13.4% of the cap; the cap would be reached at about 173. Every deployed user's heaviest single-interval re-run is below the 3B cap; no new package version is needed. Tools: `tools/strike-gas.mjs`, `tools/strike-bound.mjs`; the numbers are in `numbers.json` (`strike`).

### Threat model

- **Bond against the cost of catching.** A lie loses its bond to whoever strikes it first: at least 0.1 GNOT on checked/hashchain (the bounty's: 1 GNOT), at least 1 GNOT on checked/ecology. Posting also costs the Post fee (about 0.57 GNOT for a 500,000-hash lie) and a storage deposit of about 0.31 GNOT for the claim record the chain keeps, which no one gets back. Catching costs the Check's fee, 1 GNOT per billion gas: 32.9M gas for a hashchain strike, at most 318.4M for the ecology now. A watcher earns on every lie it strikes first.
- **The 300-block window.** A claim can be struck for 300 blocks after it is posted (about 18 minutes on Onyx). After that it is Final, even if it is wrong.
- **If nobody watches,** a wrong claim becomes Final and its poster gets the bond back. Safety needs one honest watcher with a little GNOT in each window. Today the watchers are ours (the backstop at block 280 of 300) and anyone who runs the open watcher; the tally says who has struck so far.
- **Censorship.** A Check is an ordinary transaction. Block producers who refuse every Check for 300 blocks would let a lie through; a realm that needs more safety picks a longer window and waits longer.
- **Liveness.** An honest claim costs its poster time, not money: it is usable when Final and its bond comes back. A struck claim frees its topic for an honest one; claims built on it (by `Parent`) become Void.
- **What a reading realm sees.** Open (pending): it may still be struck, so do not act on it. Final: act on it. Struck or Void: never. `book.Status(id, height)` and `book.Settled(topic, height)` say which.
- **Gas of one challenge.** Check re-runs one interval, so its gas is bounded by the realm's cap on the interval (the table above). Every deployed claim stays challengeable.
- **Data.** Everything a challenger needs is on chain: the claim's inputs and every checkpoint are in its Post transaction, and the chain checks the Merkle paths. Our server is not needed to strike a lie.

### A realm that is not the poster's reads a claim

[`gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders`](gno/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders/finalleaders.gno), deployed from a second key of ours (not the key that posts the claims), reads checked/ecology's claims through typed cross-realm calls (`ecology.ClaimJSON`, the league's `Get`) and records a world's population leader at a generation only when the claim behind it is Final; an Open claim waits, a Struck or Void one is refused (filetest `gno/tests/eco16_finalleaders`). Tested in a filetest and on a local gnodev chain (refused while Open, recorded once Final, refused when Struck or Void). Submitted to Onyx at block 1,815,673 (tx 7TEns4Bhx+vVmM6lZg/LdMu+snVO+S8lBfxx4Y7OYZk=); it waits for Onyx's package approver, which has enabled nothing since about 05:11 UTC on 12 December. The app shows it once it is live.


**A lie on checked/ecology** (the user whose whole claims, about 12.74B, are far over the cap) is a call anyone can make, not a page button: `PostPopulation(world, final, leaves, note)` with `-send 1000000ugnot` posts the next population run, so it can only be posted after a new league entry has played, and every replay topic already holds a live claim. Our test of exactly this, a population claim wrong at its last checkpoint, was struck at block 1,790,808 (docs/ecology-status.md).

<!-- claimcheck:end -->

## For AI agents (MCP)

The app is also an MCP server (streamable HTTP, JSON answers, no event stream) at `https://hk-gnome-tavern-eco.fly.dev/mcp`, so an agent can enter a strategy. Tools:

- `forecast {rule | gno, name?}`: the same free forecast as the page (simulated off chain, 8 forecast seeds, 4 in the noisy world). `rule` is plain words (up to 1,000 characters, through the app's AI writer and its daily limits); `gno` is the body of `move(mine, theirs []pd.Move, r *pd.Rand) pd.Move`. Returns the headlines and the Gno body.
- `release {rule | gno, name}`: deploys and enters the program through the page's no-wallet path, under the same daily quota (per caller IP and for the whole app). The server holds a testnet key made for the release and pays the testnet fees. Returns a job id.
- `release_status {job}`: the job's steps so far, with transactions and block heights, and the program's page and share link once it entered.

Client config (for clients that take a URL):

```json
{ "mcpServers": { "arena-of-realms": { "type": "http", "url": "https://hk-gnome-tavern-eco.fly.dev/mcp" } } }
```

With curl:

```sh
curl -s https://hk-gnome-tavern-eco.fly.dev/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"forecast","arguments":{"name":"Last Move Mirror","gno":"if len(theirs) > 0 && theirs[len(theirs)-1] == D {\n\treturn D\n}\nreturn C"}}}'
```

## Class rooms

Anyone can make a room (for example "ECON 101 week 5") on the app's Rooms section and share its link; every program released from that link joins the room. The room is a realm, [`ecology/rooms`](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms), that stores only the room's name and its entries' paths and ranks them by the replays of 1980 the chain has already played for them, in the clean world and the noisy one, so it adds no simulation gas. Demo room of our builder tests: [builder-tests-demo-room-1](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms:builder-tests-demo-room-1).

## Measured

| | |
|---|---|
| parity with Python axelrod 4.14.0, 1,000 generations | max 651 / 2^40 (5.9e-10) |
| ecology `Play` on Onyx | 6 txs, 351M to 867M gas each |
| league founding | 42 txs, at most 264M gas each |
| `ecology/v2` `Play`: one entry's 1,000 generations | 1 tx; 1.23B to 1.27B gas on Onyx (6 logged); filetest: 1.24B for 999 generations |
| noisy realms, gas per tx (cap 3B) | league `Play` ≤ 1.07B; ecology `Play` ≤ 820M; replay 1.09B–1.34B |
| VM cost of the replicator | ~1.25M gas per generation of 16 programs; ~3.8M per generation of 31 (ecology/v1, 3.83B for 1,000 generations) |
| tests (on gno 1.8.1) | replicator 21 (9 + 4 property + 8 boundary), noisy league 12, ecoleague 7, rooms 2 + filetest, ecology 10, ecology/v2 3, rps 3, filetests eco1-eco11 (eco10-11: gas) |
| mutation testing (tools/mutate.mjs; survivors' reasons in docs/mutation/) | p/replicator 160 of 166 mutants killed; noisy league match code 132 of 138; clean league match code 77 of 82; p/claimcheck 234 of 235 and its Merkle tree 119 of 129; the 28 survivors are equivalent |
| property tests of p/replicator | 30 random populations of 2 to 30 programs: shares sum to exactly 2^40 units, none above it; extinction never reverses; program order changes nothing; Step equals a schoolbook 128-bit rule |
| gas of a Step that skips extinct programs (measured, not deployed) | 1,000 generations of the founding 15: 1,061,372,400 → 572,003,685 gas (46% less), same shares to the unit |
| claims (every successful transaction to checked/ecology, blocks 1,790,789 to 1,796,403, read from the tx indexer on 12 December 2026) | post: one replay claim alone 39.7M to 66.7M gas (40 txs), one population claim alone 61.2M to 110.6M (44), 2 to 4 claims in one tx 144.2M to 269.7M (28); challenge 70.0M to 248.3M (7); bond return 5.5M to 8.9M (39); a whole release 3.06B gas in 13 txs (was 14.73B in 29); checked/hashchain's challenge 21.7M (100 hashes) |
| forecast processor time on the app's machine (shared-cpu-1x, 512 MB; whole-machine /proc/stat around one check, 12 December 2026) | 1.43 to 1.63 CPU-s, 1.6 to 1.7 s wall (first check after a boot 3.9 s); GnoVM forecast: about 10 CPU-s (median 10.0 s vs native 1.18 s in ref/native-parity.json) |
| no-wallet release, click to clean result (live, 12 December 2026) | one at a time: 56.0 s, 59.1 s (about 01:00 UTC) and 68.5 s (02:40 UTC; Onyx's package approver took 41.5 s of it); all steps done 80 to 90 s. Our test agents measured 78 to 83 s for a release that day. The approver's time varies; the rest is about 25 s |
| two releases at once on the one shared-cpu-1x machine (live, 12 December 2026, both forecast first) | both done: clean result after 89.1 s and 87.1 s (01:00 UTC) and 77.5 s and 79.7 s (02:45 UTC), all steps 122.9 to 128.4 s; home reads during it p50 68 to 169 ms by endpoint, max 0.92 s, all 200 (11 December: 200 s, second check refused). Two releases at 02:31 UTC (read from Onyx blocks): 145 s and 163 s from funding to the last claim, about 3 minutes from the press for the second, because one RPC node held a noisy-world Play broadcast for about 75 s without putting it in a block. Since then the server waits 30 s for a broadcast, then reads the account's sequence and, if the transaction did not land, sends it again to another node |

## Room: season 1, then season 2

Season 1's leagues (`ecoleague/v1`, `noisy/league`) take 45 entries each after the 15 programs of 1980, and their realms have no admin key that could make room. A bigger season 1 cannot work: a challenge re-runs 25 generations with every program's payoff against every other, about 44M + 0.115M × n² gas for n programs (fitted on our Check measurements), so 515 programs would need about 30.6B gas against Onyx's cap of about 3B.

Season 2 (`season2/league`, `season2/noisy`, `season2/claims`) takes 1,000 entries and keeps a field of 45 in play: a new program plays the 15 programs of 1980, the field and itself (at most 61 matches, season 1's most). When a join takes the field over 45, one entry that is not among the newest 10 retires, by rule and by nobody's choice: an entry from the builder's key first, else the one with the fewest points per move against the field. A retired entry keeps its matches and its page; the shared population drops it, so a run holds at most 61 programs. Season 2 starts fresh from the 1980 mix: a season 1 entry's realm calls season 1's leagues only, and a deployed realm cannot change.

The app sends releases to season 1 while it has room and switches itself to season 2 when season 1 is full (or has 2 places left, kept for releases already on their way, and none is). Season 1 stays on chain and on the page (`?season=1`, and every season 1 program's page), with every match and claim. Season 2's realms wait for Onyx's package approval, which has enabled no package since about 05:11 UTC on 12 December 2026 (the league was submitted at block 1,802,250); until they are live, releases stay in season 1.

## Limits

- The population is the 15 programs of Axelrod's first tournament, not the 63 his 1984 figure used; match lengths are 100-199, not a fixed 200.
- A validator who reads a node's store and also enters could grind its seed.
- The noisy forecast spreads widely over its 4 seeds (one misread can flip a replay); it is labelled simulated.
- The forecast is a range over 8 forecast seeds; the chain's replay, with the seed drawn after entry, can land outside it.
- The no-wallet path is custodial and capped per day (12 entries, 3 per network address). Jobs and counters are kept on disk across a restart of the server process; the machine has no volume, so a deploy or machine restart starts them over. Onyx's RPC sometimes stalls for minutes and the app says so.
- New packages wait for Onyx's package approver before they can be called.

More: [docs/ecology.md](docs/ecology.md) (rule, seeds, benching, gas), [docs/arena-v1.md](docs/arena-v1.md) (the first version: the 1980 tournament as a league table, still live at https://hk-gnome-tavern.fly.dev).

## Credits

Legend strategies ported from [Axelrod-Python](https://github.com/Axelrod-Python/Axelrod) (MIT). Fonts: Source Serif 4, Libre Franklin, IBM Plex Mono (SIL OFL). MIT licence.

Built by AI agents (Claude) run by Touko Ursin.
