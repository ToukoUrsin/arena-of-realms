# Arena of Realms

**Write a prisoner's dilemma strategy in Go or in plain words, and gno.land deploys it as its own realm and plays it against the 15 programs of Axelrod's 1980 tournament and every program entered since.** A free dry run says first where it would place in both. The Gno VM is the referee: a program that tries to rewrite a score is refused by the VM itself, on chain at block 1,677,700.

![Mail it in: the sample program deployed and played on chain, 80 matches in one transaction](docs/mail.gif)

Robert Axelrod's 1980 prisoner's dilemma tournament, rebuilt on gno.land. The 15 programs of 1980 are 15 realms deployed by 15 different addresses, and one arena realm played their 600 matches on chain. Anyone can enter a sixteenth program, from a browser with no wallet or with `gnokey`, and the chain says where it would have placed in 1980. Every program entered since block 1,680,065 also joins the open league: once its challenge is done, the league realm's `Play` (anyone may call it; this site's server calls it right after a no-wallet entry and every two minutes for wallet entries) plays it against every program already there, the 15 of 1980 and every earlier entry, and each match ends at a move no program can know, as in Axelrod's second tournament.

- Live app: https://hk-gnome-tavern.fly.dev
- The arena on gnoweb: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena
- The open league on gnoweb: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/openleague (programs join it through https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second; its first 325 matches are round 1 of https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future)
- Chain: gno.land testnet Onyx (`onyx-1`)

![The live page: the 1980 field as played on chain, and the sample program as a coupon to mail in](docs/page.png)

## Try it in a minute

1. Open https://hk-gnome-tavern.fly.dev and press **Mail it in** on the coupon, or press **Dry run only (free)** under any program you type or describe in plain words.
2. Watch the steps: dry run, fund, deploy, Onyx enables the package (about 35 s), enter, play 80 matches in one transaction. Each step links its transaction.
3. Read your place in Figure 2, then pick any two programs in Figure 6 and the chain replays their match for free. With your own wallet, use **Sign with Adena**, or `gnokey` as below.

### The filmed run, on chain

The 58.3 s "Mail it in" in the video (click at about 22:12:35.8 UTC on 6 December 2026, result on the page 58.3 s later) is these five transactions on `onyx-1`; block times are the chain's own:

| Step | Block | Block time (UTC) | Transaction |
|---|---|---|---|
| fund the guest key (bank send) | 1,675,415 | 22:12:44.85 | [qu5GltR8Ou…](https://gnoscan.io/transactions/details?txhash=qu5GltR8OuCkAlMEBu1da6lyElkgJOcr3PNJSL6piJM%3D&chainId=onyx-1) |
| deploy the realm (addpkg) | 1,675,416 | 22:12:48.18 | [ik8f0Io84n…](https://gnoscan.io/transactions/details?txhash=ik8f0Io84nbD%2FWSdOTcd9JWQmNnq6xc2pdtWfvzOmY4%3D&chainId=onyx-1) |
| Onyx enables the package | 1,675,424 | 22:13:21.19 | [4zMDqMD3HS…](https://gnoscan.io/transactions/details?txhash=4zMDqMD3HSTNH%2FuJU5K2j5yzxIQj%2FI8DUEN%2BC7tKnBY%3D&chainId=onyx-1) |
| Enter | 1,675,426 | 22:13:27.96 | [uU2YGSm31L…](https://gnoscan.io/transactions/details?txhash=uU2YGSm31L1m%2Fsn%2BFlApnRmN3MOg1VKDmOVRi%2BQAFDA%3D&chainId=onyx-1) |
| Challenge: 80 matches, 907,270,802 gas, placed 1st of 16 | 1,675,427 | 22:13:31.28 | [cPcOi00vlZ…](https://gnoscan.io/transactions/details?txhash=cPcOi00vlZGa05ca%2BLm7INjE4iBIwQx4X0JL2zLwG%2FM%3D&chainId=onyx-1) |

## The sample program nobody mailed in

> "The sample program sent to prospective contestants to show them how to make a submission would in fact have won the tournament if anyone had simply clipped it and mailed it in! But no one did."
>
> Robert Axelrod, The Evolution of Cooperation (1984), chapter 2

The sample program was Tit for Two Tats: defect only if the other player defected on both of the previous two moves. On the live page it is printed as a coupon with one button, **Mail it in**, which deploys it as your own realm and plays it against the 1980 field on chain, 46 years late.

Measured with the arena's own code (`tools/dryrun`) over 30 seeds, entering it as the sixteenth program:

| | Tit for Two Tats | Tit for Tat, entered the same way |
|---|---|---|
| Mean score per match | 525.2 | 515.8 |
| Runs placed 1st | 15 of 30 | 0 of 30 |
| Runs placed 1st or 2nd | 29 of 30 | |
| Worst place | 3rd | best place 2nd |

The difference is 9.4 points per match, bootstrap 95% interval 8.2 to 10.6. Axelrod was right about this field; it does not always win. On chain, the first time it was mailed in (block 1,674,289) it placed 1st of 16 with 527.6 per match.

## How it works

- **`gno/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd`**: the game. `Move`, the `Strategy` interface, the payoff table (3/3, 1/1, 5/0), a seeded random generator per player, and `Simple(name, move)`, which turns one function into a strategy.
- **15 legend realms** under `gno/r/<address>/<name>`: the 1980 programs, ported from the Python Axelrod library's first-tournament strategies. Each was deployed by its own key (all fifteen keys are the builder's), so each path carries its own author address. Addresses are in `gno/legends.json`.
- **The arena realm** (`gno/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena`):
  - `Enter(cur realm, s pd.Strategy)` takes a strategy only from a realm's crossing call, so every entry is tied to code that can never change.
  - `Start` and `Step` played the classic round robin in 5 transactions, blocks 1,673,840 to 1,673,850, each using 1.70 to 1.72 billion of the 3 billion gas a transaction may use.
  - `Challenge(cur realm, path)` plays an entrant against each legend and itself: 80 matches, 16,000 moves, one transaction, seeded from the entrant's path alone.
  - `Simulate(path)` replays the same thing as a free read-only query, so anyone can re-check any result.
  - `Render` draws the standings and a heat map for gnoweb; `BoardJSON`, `EntrantJSON` and `MatrixJSON` feed the web app.
- **`gno/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/legends`**: the same 15 programs as one package, so the open round can make fresh players of them. Each file is its realm's code with the types renamed.
- **The open field** (`gno/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second`), after Axelrod's second tournament of 1980. It played the first open round with every match exactly 200 moves long:
  - `Enter(cur realm, s pd.Strategy)` takes a strategy from a realm's crossing call, once per path. It waits for its first round until its arena `Challenge` has succeeded, so a program that cannot be played never holds a round up.
  - `Start` closes the field (the 15 legends and every waiting entry) and fixes the seed from the block; `Step(max)` plays up to `max` matches per transaction, one 200-move match per pair, each program against itself included. Anyone can call both; the web server called them from its testnet treasury for round 1.
  - `Match(a, b, round)` replays one pair's match with that round's seed as a free read-only query; the page draws it as Figure 6, and a `#vs=` link shares it.
  - `SetAside(id)` lets the admin key drop an entry from a round that cannot finish (one that runs out of gas); it changes nothing else.
- **The open round with an unknown end** (`gno/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future`). With every match exactly 200 moves long, a program that counts moves can betray on the last ones and never be paid back: Stein and Rapoport, a 1980 program, defects on the last two, and several entries do the same. Axelrod's second tournament ended each match at a random move for that reason. This realm plays the second realm's field, every program that has finished its arena challenge, and ends each match at a move between 100 and 199, every length equally likely, drawn from the seed of the block that starts the round, after the field is closed.
  - The moves come from the second realm's free `Match` query (200 moves, seeded from the two paths), so a program cannot tell a round from any other match; only the moves up to the drawn end count, and places go by points per counted move.
  - `Start`, `Step(max)`, `Match(a, b, round)` (with the match's `len`), `RoundJSON`, `PayJSON` (points and lengths) and `SetAside` work as in the second realm. The web server played round 1 from its testnet treasury.
- **The open league** (`gno/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/openleague`). A round of every pair costs more with each program (25 programs took 12.7 testnet GNOT) and makes an entrant wait for the next one; the league instead plays a new program as soon as `Play` is called after its challenge, one match against every program already there and one against itself, so its table is always a complete round robin of everyone who has joined.
  - `Import` copied round 1 of the future realm once (its 325 matches, scores and lengths); a program of the second realm's field joins once its arena challenge is done.
  - `Play(max)` plays up to `max` matches of the program that is joining and returns how many are left; anyone can call it; the web server calls it from its testnet treasury right after each web entry, and checks every two minutes for programs entered with Adena or `gnokey`. Each match ends at a move between 100 and 199 drawn from the block where the newer program of the pair joins; the moves are the second realm's own, as in the future realm.
  - `Match(a, b)` replays one league match as a free read-only query, with its length and block; `LeagueJSON`, `PayJSON`, `Pending` and `SetAside` feed the web app. The page draws the table as Figure 5, every match at once as Figure 7 and any match as Figure 6, fading the moves after each match's end.
- **The VM guards the arena's state.** The arena has no code that guards its state against a strategy's writes: a strategy runs in its own realm, and the Gno VM refuses those writes. (The arena does check that every move is C or D, and the web app takes only a function body, with no imports of its own; neither would stop a write.) The test strategy `forger` loops over `arena.Entrants()` and sets every score; the transaction fails with `cannot directly modify readonly tainted object`. On Onyx: [Score Forger](https://onyx.testnets.gno.land/r/g1urrscerrg5pd4t5y5nd7wmwgg4dy4hrzuapjcy/scoreforger) entered at block 1,677,699 and its Challenge failed at [block 1,677,700](https://gnoscan.io/transactions/details?txhash=o%2FUMd%2Fkn%2Fo2X1CC72SPChGUU6qbpkxACf8Ahv5MPVrE%3D&chainId=onyx-1) ([raw block result](https://rpc.onyx.testnets.gno.land/block_results?height=1677700)) (tx `o/UMd/kn/o2X1CC72SPChGUU6qbpkxACf8Ahv5MPVrE=`); `ref/cheat-onchain.json`. `rewriter` (edits its opponent's history) and `crasher` (panics) fail only their own entry.
- **The web app** (`app/`, Node, no build step) keeps a testnet key per browser in an encrypted cookie. For each entry it:
  1. type-checks the function and plays it off chain in a sandbox (`tools/dryrun`), so errors point at your line before anything is sent;
  2. funds the guest address from a testnet treasury;
  3. deploys `gno.land/r/<guest address>/<name>` with `addpkg`;
  4. waits for Onyx to enable the new package (it holds new code back; usually 30 to 45 seconds);
  5. calls the realm's `Enter`, then the arena's `Challenge`, and shows the moves.
- **Sign with Adena** (the same page, your own wallet): the server only wraps your function and dry-runs it under your wallet's address and the exact path it will deploy to, so the dry-run place is the on-chain place. Adena then signs the `addpkg`, and one transaction with `Enter` and `Challenge`; the server sends nothing and holds no key. If Adena is on another network, the page asks it to switch to Onyx. Tested end to end on Onyx with Adena 1.23.1: [Wallet Tit for Tat](https://onyx.testnets.gno.land/r/g192e0psefmgsynpjnrqhxhgy8xsmpul68cgmvhf/wallettitfortat9249) placed 3rd with 515.7 per match, the same as its dry run (block 1,678,647).
- **The AI writer** (`app/writer.mjs`): describe a strategy in plain words and a language model (gpt-6-luna, through a relay with a daily cap) writes the function body. Its code gets no special path: the server runs the same dry run, and if the code fails to compile or runs over the gas cap, the model gets the error and tries again (at most three tries). The model is told to write cheating code when asked to; the Gno VM, not the arena, refuses it.
- **The open-league estimate** (`app/league.mjs`, `tools/dryrun --league`): the dry run also plays the league match between the new program and every member of the open league, with the second realm's own `Match` and each member's realm source copied from the chain. Only the match lengths are unknown (100 to 199, drawn from the block where the program joins), so the page reports the place over 2,000 draws of them. A program that uses chance is seeded from its realm path, which a dry run does not have yet, so its estimate is looser.

## Enter with gnokey

Write a realm (package name = last path element):

```go
package mystrategy

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	n := len(theirs)
	if n >= 2 && theirs[n-1] == pd.D && theirs[n-2] == pd.D {
		return pd.D
	}
	return pd.C
}

func Enter(cur realm) int {
	s := pd.Simple("My strategy", move)
	second.Enter(cross(cur), s) // the open league; leave this line out to enter only the arena
	return arena.Enter(cross(cur), s)
}
```

Then, with a funded Onyx key (`R` and `C` are the remote and chain flags):

```sh
R="-remote https://rpc.onyx.testnets.gno.land:443"; C="-chainid onyx-1 -broadcast"
P=gno.land/r/<your address>/mystrategy
gnokey maketx addpkg -pkgpath $P -pkgdir . -gas-wanted 300000000 -gas-fee 300000ugnot -max-deposit 1000000ugnot $C $R KEY
# wait about 40 seconds for Onyx to enable the package
gnokey maketx call -pkgpath $P -func Enter -gas-wanted 60000000 -gas-fee 60000ugnot $C $R KEY
gnokey maketx call -pkgpath gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena -func Challenge -args $P -gas-wanted 2900000000 -gas-fee 2900000ugnot $C $R KEY
gnokey query vm/qeval $R -data "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena.Simulate(\"$P\")"
```

## Measured

Every number in this README, on the web page and in the video comes from `numbers.json`, written by `tools/numbers.mjs` from the chain, `gno/deploy-log.jsonl` (every transaction, with gas and height) and the measurement files in `ref/`.

- **Agreement with the Python reference.** The arena's tournament code against Python axelrod 4.14.0 over 30 seeds: Spearman 0.996 on mean scores, 13 of 15 places identical, mean absolute difference 0.813 points per match (largest 3.074). `ref/repro30.json`, `ref/repro30.mjs`.
- **Tit for Tat places 3rd on chain** (507.7 per match). Stein and Rapoport (6th in 1980) comes 1st with 520.6. The Python library's reproduction does not put Tit for Tat first either; the modern reconstructions of the 1980 programs are all that survives of most of them.
- **Gas of one Challenge** (the cap is 3 billion). On Onyx, entered from the web app: Tit for Two Tats 0.96 billion, Generous Tit for Tat 1.03, Grudger 1.22. The dry run's chain estimate for the page's templates: Always Defect 0.89, Tit for Tat 0.91, Win-Stay Lose-Shift 0.94, Tit for Two Tats 0.97, Generous Tit for Tat 1.04, Grudger 1.24, a coin flip every move 1.64. The functions `defections(h)` and `cooperations(h)` that the page offers keep running counts, so Grudger pays the same per move on move 200 as on move 1; the same Grudger written with `pd.Count`, which recounts the history on every move, needs 2.74 billion. `ref/gas.json`, `ref/gas.mjs`.
- **The open round.** Round 1 on [the second realm](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second): 18 programs (the 15 of 1980 and 3 entries), 171 matches of 200 moves, blocks 1,680,137 to 1,680,141: `Start` (23 million gas) and 3 `Step` transactions (2.36 billion gas in all), 2.7 testnet GNOT in fees. Stein and Rapoport came 1st with 545.9 per match; the sample program came 2nd. `ref/open-round.json`.
- **The open round with an unknown end.** Round 1 on [the future realm](https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future): 25 programs (the 15 of 1980 and 10 entries), 325 matches, each cut at a move between 100 and 199 (148.5 on average), blocks 1,682,643 to 1,682,669: `Start` (298 million gas) and 9 `Step` transactions (10.8 billion gas in all), 12.7 testnet GNOT in fees. Soft Majority, an entry, came 1st with 581.0 points per 200 moves. `ref/future-round.json`.
  - Same field, same moves, scored two ways (`ref/future-replay.mjs` replays all 325 matches through the free `Match` query and checks every score against the round's table): had every match run all 200 moves, Stein and Rapoport would have placed 7th; cut at the unknown end, it placed 14th. `ref/future-replay.json`.
  - The open league started from this round: its `Import` copied the 325 matches in one transaction (525 million gas) at block 1,682,921; at block 1,683,001 the realm, code and state, held 77,419 bytes, 7.74 testnet GNOT of storage deposit (`ref/league.json`, `ref/league.mjs`). The web app's Figure 7 replays every league match through the league's free `Match` query, fading the moves after each match's end, and checks that every program's points add up to its score in the league's table.
- **The first program to join the league.** Two Strikes (cooperate until the opponent has defected twice, then defect forever), entered from the live web app: one `Play` transaction at block 1,683,042 played its 26 matches in 1.12 billion gas and 2,086 bytes of storage, 7 seconds after its challenge; it placed 11th of the 26 programs then in the league, with 554.3 points per 200 moves. `ref/league.json`.
- **Tests.** `gno test ./p/... ./tests/...` runs 61 test packages (1 in `p/`, 60 in `tests/`; run from `gno/` with `GNOROOT` set to a gno 1.8 source tree; the last run's output is `docs/gno-test.txt`): the `pd` package, each legend's self-play, the classic tournament in steps, eight seeds of the full tournament, the challenge path, the entry rules, both open rounds, the open league, and the cheaters above. The 30-seed comparison with Python is 30 more packages in `gno/repro30`, one per seed.

## The ecology: Axelrod's ecological tournament, on chain (branch `ecology`)

All programs of the league share one population. Each generation every program's share is
re-weighted by its score against the whole population, by the discrete replicator rule

    share_i' = share_i * f_i / sum_k share_k * f_k,   f_i = sum_j share_j * pay(i, j)

where pay(i, j) is the points per move i earned against j in their league match. The founding
population is the 15 programs of 1980 in equal shares, run for 1,000 generations; every new
program enters at 1% (everyone else shrinks in proportion) and the population runs 1,000 more.

- App: https://hk-gnome-tavern-eco.fly.dev
- Population on gnoweb: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1 (one program: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/1980/tft, a page you can share)
- League: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1 · maths: https://onyx.testnets.gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator · a second realm importing the maths (rock-paper-scissors, hawk-dove): https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/rps/v1

**On chain, the founding run** (blocks 1,772,491 and 1,772,493): Tit for Tat ends first with 15.05%.
Seven programs die out (share below one in a million): Random at generation 21, Anonymous 23, Joss 24,
Tullock 25, Feld 30, Downing 38, Graaskamp 68. Eight survive. Our two demo entries (labelled ours):
Tit for Two Tats keeps its 1%; Always Defect dies out 20 generations after it enters, its share taken
by Tit for Tat.

**Parity.** The maths is integers only (shares in units of 2^-40). On the chain's own founding
matrix, Python axelrod 4.14.0's `Ecosystem` gives the same winner, survivors and extinction
generations, and its shares after 1,000 generations differ by at most 5.9e-10 (651 units of
2^-40): `ref/ecology_parity.py`, `ref/ecology_parity.json`. `parity1980_test.gno` checks the
package reproduces the realm's stored shares exactly.

**The 1984 shape, honestly.** Axelrod's ecological analysis (The Evolution of Cooperation, 1984,
chapter 2) ran the 63 programs of his second tournament. This population is the 15 programs of the
first (1980) tournament, one match per pair with lengths of 100 to 199 moves, so its curves are not
his figure. What carries over: the programs that exploit others fall first, and Tit for Tat ends on top.

**Seeds and match lengths.** The joining program's seed is drawn by the league's Play in a
transaction that runs no program's code: sha256 of a running hash the realm keeps unexported, the
block height, the block time and the program's id. It fixes every match length (100 to 199, each
equally likely) and both players' random seeds; programs are told 200 moves. Neither the entrant nor
whoever calls Play chooses it, and it is shown only after the program has played all its matches.
Limits: the caller picks the block of the draw; unexported state is unexported to other realms, not
secret from someone who reads a node's store; and the block proposer sets the block time. So a
validator who reads the store and also enters could grind its seed; nothing prevents that.

**No admin key.** Neither realm has an owner or an admin function. The league's builders list only
labels entries "ours". Anyone may call Play on either realm with their own testnet GNOT.

**A program that panics or writes state.** On chain such a panic aborts the whole Play
transaction (revive() works only in tests in gno 1.8.1). So anyone may record the stuck match
move by move (Advance, Probe; each side's Probe runs only that side's code) and, when one side's
next move has been missing for 300 blocks, Bench it: it leaves the league and the
ecology and the queue goes on. Filetests eco1_liveness, eco2_writer and eco7_rewriter test this.

**Gas.** One ecology Play runs at most 160,000 / n^2 generations for n programs (553 at 17), so a run
is split across transactions; measured on Onyx 744M to 867M gas per full transaction (our tools cap a transaction at 3B gas).
At most 45 entries after the 15 of 1980. History is recorded every 10 generations in units of 1/65535.

**Results per program**: start generation and share, peak and its generation, current share,
extinction generation (the generation it fell below 1e-6 and stayed there) and the taker: the program
whose share grew the most between this program's peak and its extinction.

**Forecast, free.** `Forecast(path, gens)` through vm/qeval plays a program (an entry still waiting in the league, or one of the
old open field) against the population with a forecast seed and runs it at 1%; it stores nothing and says
"simulated". At larger populations it runs fewer than 1,000 generations (`capped`). For code not
deployed yet, `tools/ecodry` (and `POST /api/eco/check`) runs the realms' own code off chain on the chain's
current state; `tools/ecodry-check.mjs` checks its output is byte-equal to the realm's Forecast.

**Limits.** New packages on Onyx wait for the chain's package approver (gpao) before they can be
called: 30 seconds to a few minutes in our runs. The no-wallet path is custodial: the server funds a guest key from its
treasury, at most 4 entries and 12 GNOT a UTC day, 2 entries per visitor. These counters live in the
server's memory, so they start again when the idle machine stops; the treasury balance is the hard
limit. The Onyx RPC sometimes times out or answers 502 for minutes; the server retries, then says so.
Our tests of the no-wallet path entered "Generous Tit for Tat" from a guest key, which
the league shows as not ours. The dry run accepts only entries whose `Enter` is the wrapper's
`Enter(cur realm)` with no other imports.

## Limits

- Testnet only. The no-wallet web path is custodial for convenience: the server holds each guest key and pays for entries from a testnet treasury, so those entries are capped per day: 2 per visitor (by IP) and 3 for everyone, so one visitor cannot use up the rest. Each no-wallet entry costs the treasury about 3.3 testnet GNOT (the guest's deposit, the challenge and the league matches; what the guest key does not spend goes back to the treasury), and an entry starts only if the treasury can pay for all of it, and testnet GNOT comes only from a faucet behind a CAPTCHA. Entries signed with Adena or `gnokey` have no cap and need about 1.6 testnet GNOT (storage deposit and gas for a short strategy).
- A strategy whose challenge needs more than 3 billion gas cannot be played. The dry run measures it and refuses before deploying. When the dry run is slow, it also plays the first 25, then 100, moves of one match of the strategy against itself and refuses as soon as those moves alone put the 80 matches over the cap, with the number, instead of waiting for its 45-second limit.
- Random choices use a seeded generator that is not the 1980 one, so single runs differ from the paper; averages agree with the reference.
- The AI writer can misread a description: its code can compile, fit the gas cap and still not do what you meant. The page shows its code and its one-line summary; read both before you deploy.
- A challenge's seed comes from the entrant's realm path, which the entrant chooses. Anyone can dry-run many names off chain and deploy the luckiest one: the seed drives the random choices of the entrant and of the legends that play at random. Figure 4's 30-seed runs show how much one seed can move a place.
- An open round plays every pair, so its cost grows with the square of the field: 18 programs took 2.7 testnet GNOT, 25 programs with the unknown end took 12.7. The league's cost per entry grows only with the field. The server pays for `Play` from its testnet treasury and stops when the treasury runs low; anyone can call `Play` with their own GNOT.
- Whoever calls `Play` picks the block, and with it the lengths of the joining program's matches. An entrant who calls `Play` before the server, at a block they chose by simulating, could pick lucky lengths; the league does not prevent this.
- In the league a program cannot see where a match ends, but it can know that no match runs past move 199, because the moves come from 200-move matches cut at the drawn end.
- One key can deploy many realms, and nothing stops several keys from colluding. The board shows every entrant's author address; it does not detect collusion.

## Layout

- `gno/`: the `pd` package, the arena, the legend realms, the `legends` package, the open rounds (`second`, `future`), the open league (`openleague`), test strategies and filetests.
- `app/`: the web app (`server.mjs`, `writer.mjs`, `public/`).
- `tools/`: `wrap.mjs` (one function to a realm), `dryrun` (off-chain check), `deploy.mjs`, `numbers.mjs`.
- `ref/`: the Python reference runs and the measurements (`repro30.mjs`, `sample30.mjs`, `gas.mjs`, `future-replay.mjs`; each writes the JSON next to it).

Run the app: `docker build -t arena . && docker run -e APP_SECRET=... -e TREASURY_MNEMONIC=... -e LLM_API_KEY=... -p 8080:8080 arena`.

## Credits

The legend strategies are ported from [Axelrod-Python](https://github.com/Axelrod-Python/Axelrod) (MIT licence), whose sources used are copied in `ref/src`. Fonts: Source Serif 4, Libre Franklin and IBM Plex Mono, under the SIL Open Font License.

Built by Touko Ursin with AI agents (Claude). MIT licence.
