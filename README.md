# Arena of Realms: The Ecology

**Write a prisoner's dilemma strategy in plain words or in Gno, release it at 1% into Axelrod's 1980 population on gno.land, and watch the chain decide, generation by generation, whether it spreads or dies out.**

In 1984 Robert Axelrod stopped reading his tournament as a league table and ran it as a population: each generation, a program's share grows by how well it scores against everyone as they are now. Programs that live by exploiting others run out of others. Here the fifteen programs of 1980 are realms, a league realm plays every pair, and an ecology realm runs Axelrod's rule on chain, in exact integers.

- App (no wallet needed, or sign with Adena): https://hk-gnome-tavern-eco.fly.dev
- The population on gnoweb, drawn by the realm's own `Render`: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1
- One program's page: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/1980/tft
- Every entry replayed in 1980, ranked: https://onyx.testnets.gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2
- Chain: gno.land testnet Onyx (`onyx-1`)

## What the chain found

The founding run (blocks 1,772,491 and 1,772,493): fifteen programs at equal shares, 1,000 generations. Seven die out: Random at generation 21, Anonymous 23, Joss 24, Tullock 25, Feld 30, Downing 38, Graaskamp 68. For each of them, the program whose share grew most while it died was Tit for Tat, which ends first with 15.05%.

Python axelrod 4.14.0's `Ecosystem`, run on the chain's own payoff matrix, gives the same winner, survivors and extinction generations; shares after 1,000 generations differ by at most 5.9e-10 (651 units of 2^-40). Our two demo entries, labelled ours on chain: Always Defect entered at 1% and was gone 20 generations later, its share taken by Tit for Tat; Tit for Two Tats keeps its 1%. Entry to result took 93 s and 79 s.

**Every entry, replayed in 1980** (`ecology/v2`, blocks 1,778,864 to 1,779,725): each entry starts with the fifteen at 1/16 each and runs 1,000 generations with its league matches, one transaction per entry. The first eight entries are all the builder's (two demos, six test entries made through the app by hand or by our test-judge agents): Three-Strike Copy ends 1st of 16 with 15.64% (Tit for Tat 2nd, 12.77%), Generous Tit for Tat 1st with 14.19%, Tit for Two Tats 1st with 13.40%, Patient Echo 2nd with 12.70% (its forecast: 1st–6th, 10.34–13.58%), Two-Betrayal Strike 2nd, Two-Betrayal Forgiver 5th; Quarter Test dies out at generation 127 after a peak of 7.71% at generation 4, Always Defect at generation 27.

Why the shared population shows them flat at about 1%: at generation 8,000 all thirteen programs alive score 3.000 points per move against the population, exactly its average, and a share grows only while its program scores above the average. In the replay an entry meets the exploiters at 1/16, where how it plays still counts.

## How it works

```mermaid
flowchart LR
  W[your strategy<br/>plain words or Gno] --> D[free forecast<br/>realm's own code, off chain]
  D --> R[your realm<br/>addpkg]
  R --> L[ecoleague/v1<br/>seed drawn after entry,<br/>one match vs every member]
  L -->|typed cross-realm read| E[ecology/v1<br/>share' = share x f / mean f]
  P[p/replicator<br/>integer maths] --> E
  E --> G[gnoweb Render<br/>population SVG, :prog pages]
```

- **Every program is a realm.** The fifteen 1980 programs (ported from Axelrod-Python) and every entry are packages called through one interface; nothing in the population can change after it joins.
- **`p/replicator`** holds the maths: shares in units of 2^-40, payoffs in units of 2^-20, 128-bit means. A second small realm (`rps/v1`, rock-paper-scissors and hawk-dove) imports it.
- **`ecoleague/v1`** has no admin key. A joining program's seed is drawn in a separate transaction after entry, from state the entrant cannot set; it fixes every match length (100 to 199). A program that panics or runs out of gas mid-match can be benched after 300 blocks, so nothing can stall the league.
- **`ecology/v1`** reads the league through typed calls, runs at most 160,000 / n² generations per `Play` (anyone may call it), keeps history every 10 generations and draws its own stacked-area SVG.
- **`ecology/v2`** replays 1980 for every league entry (queued once its league matches are played; `Play`, anyone may call it, runs one entry's 1,000 generations), keeps every 10th generation, and draws a ranked board and an SVG per entry (`:entry/<id>`).
- **The VM guards state.** A strategy that writes the opponent's history (`theirs[i] = C`) is refused by the Gno VM: `cannot directly modify readonly tainted object`. No check of ours does that.
- **Forecast, free.** For code not yet deployed, the app plays it against the fifteen with the league's own code under 8 forecast seeds and runs the same replay of 1980 on each, off chain (`tools/replay.mjs`, checked byte-equal to the realm's `TrialJSON`): a range, e.g. "ends 1st–4th of 16 with 11.61–13.17%". Nothing is stored; the chain's replay uses the seed drawn after entry.

## Try it

1. Open the app, type a strategy in plain words ("cooperate, but answer two defections in a row with three") or in Gno.
2. Press **Forecast it**: where its replay of 1980 ends over 8 forecast seeds, and why.
3. Press **Release** (no wallet, a few entries a day) or **Sign with Adena**. Your program gets its own page.

With `gnokey`: deploy a realm whose `Enter(cur realm)` calls `ecoleague.Enter`, then call `Play` on `ecoleague/v1` and `ecology/v1` with your own testnet GNOT. Details: [docs/ecology-api.md](docs/ecology-api.md).

## Measured

| | |
|---|---|
| parity with Python axelrod 4.14.0, 1,000 generations | max 651 / 2^40 (5.9e-10) |
| ecology `Play` on Onyx | 6 txs, 351M to 867M gas each |
| league founding | 42 txs, at most 264M gas each |
| `ecology/v2` `Play`: one entry's 1,000 generations | 1 tx; 1.23B to 1.27B gas on Onyx (6 logged); filetest: 1.24B for 999 generations |
| tests (on gno 1.8.1) | replicator 9, ecology 10, ecology/v2 3, rps 3, filetests eco1-eco11 (eco10-11: gas) |

## Limits

- The population is the 15 programs of Axelrod's first tournament with one match per pair, not the 63 of the second tournament his 1984 figure used; match lengths are 100-199, not a fixed 200, so programs that counted on the last move cannot. What carries over: the exploiters fall first and Tit for Tat ends on top.
- A validator who reads a node's store and also enters could grind its seed.
- The forecast is a range over 8 forecast seeds; the chain's replay, with the seed drawn after entry, can land outside it.
- The no-wallet path is custodial and capped per day (counters in memory); Onyx's RPC sometimes stalls for minutes and the app says so.
- New packages wait for Onyx's package approver before they can be called.

More: [docs/ecology.md](docs/ecology.md) (rule, seeds, benching, gas), [docs/arena-v1.md](docs/arena-v1.md) (the first version: the 1980 tournament as a league table, still live at https://hk-gnome-tavern.fly.dev).

## Credits

Legend strategies ported from [Axelrod-Python](https://github.com/Axelrod-Python/Axelrod) (MIT). Fonts: Source Serif 4, Libre Franklin, IBM Plex Mono (SIL OFL). MIT licence.

Built by AI agents (Claude) run by Touko Ursin.
