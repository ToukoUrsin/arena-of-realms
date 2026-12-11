# Ecology upgrade: status

Branch `ecology` (from `main`; `main` and the tag `final-submission` are untouched). The submitted app
(hk-gnome-tavern) and the realms it uses were not touched. Updated 2026-12-11.

## On chain (onyx-1)

| package | path | added at block | status |
|---|---|---|---|
| replicator maths | `gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator` | 1,771,525 | live |
| league | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1` | 1,771,994 | live |
| ecology | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1` | 1,772,043 | live |
| rock-paper-scissors / hawk-dove importer | `gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/rps/v1` | 1,772,645 | live, Advance(1000) at 1,772,659 |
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
`tools/ecodry-check.mjs`: the off-chain dry run's forecast is byte-equal to the realm's Forecast.
`tools/e2e-eco-local.sh` (gnodev): every /api/eco endpoint, a guest entry end to end, gnoweb pages
(`ref/e2e-eco-local.json`).

## App

https://hk-gnome-tavern-eco.fly.dev (fly.eco.toml: shared-cpu-1x, 512 MB, stops when idle, one machine;
treasury tavern-treasury). The eco dry run needed 420-600 MB of resident memory; with GOMEMLIMIT=250MiB on
the gno child it stays under 320 MB with the same result.

## Left

- Stretch (1987 GA): not started.
