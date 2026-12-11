# Ecology upgrade: status

Branch `ecology` (from `main`; `main` and the tag `final-submission` are untouched).
Nothing on Onyx has been changed by this branch. The realms the submitted app uses keep working as they are.

## Blocker: testnet GNOT (checked 2026-12-11)

Balances on onyx-1 (bank/balances):

| key | address | balance |
|---|---|---|
| tavern (admin and deploy key) | g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c | 0 |
| tavern2 | g1qnmntc3ld8az3ndq0snvszmg62f5gktflfdf5y | 0 |
| tavern-treasury | g147d0z668v6fdul728uj3zxv5ct6yvxuna84xfd | 0 |
| legend-* keys, arena-test-alld, adena-e2e | | 0 |
| arena-treasury | g18vm2deasghxn0xzzecqy6ge74fgyxq07qv22ec | 1.407658 GNOT |

arena-treasury is the treasury of the submitted app (hk-gnome-tavern, guest path). It is not spent here,
so the submitted version keeps working. No faucet route was tried (the faucet needs a CAPTCHA).

**Exact need.** Send testnet GNOT to these addresses:

| to | amount | for |
|---|---|---|
| tavern g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c | **20 GNOT** (minimum) | the 4 packages and both founding runs (table below) |
| tavern g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c | +7 GNOT | 2 demo entries labelled as ours |
| tavern-treasury g147d0z668v6fdul728uj3zxv5ct6yvxuna84xfd | +18 GNOT | treasury of the new app hk-gnome-tavern-eco: about 5 capped guest entries |

The total for everything is 45 GNOT; 20 GNOT is enough to deploy and run the founding population.

How the estimate is made: storage costs 100 ugnot per byte (the storageFee/storageDelta of every call in deploy-log.jsonl).
A stored package takes about 1.27 times its source size (p/legends: 16,497 source bytes, 20,942 stored per vm/qstorage).
Gas costs 1 ugnot per 1,000 gas wanted, and gas wanted is set at gas used ×1.1.

| step | gas (measured in gno tests) | storage | GNOT |
|---|---|---|---|
| addpkg p/replicator (6,935 B source) | ~25M | ~9 KB | 0.95 |
| addpkg r/ecoleague/v1 (31,972 B) | ~30M | ~47 KB | 4.8 |
| addpkg r/ecology/v1 (31,863 B) | ~30M | ~41 KB | 4.2 |
| addpkg r/rps/v1 (7,354 B, init runs 400 generations) | ~60M | ~13 KB | 1.4 |
| league founding: 30 Play txs (draws plus 105 matches) | 1.78B in total | ~6.5 KB | 2.6 |
| ecology founding: 1,000 generations in 2 Play txs | 1.38B | ~30 KB | 4.5 |
| margin for failed or retried txs | | | 1.5 |
| **minimum** | | | **20** |
| each further entry: addpkg (~0.5), Enter, draw and 15 matches (~0.8), 1,000 generations at n=16 (~1.6B gas, 1.8) | | | ~3.5 |

Ready to run the moment the GNOT arrives (`tools/deploy-eco.mjs`, logging each spend to gno/deploy-log.jsonl).

## Done (all tests run through drun, none on the box)

- `p/<admin>/replicator`: exact integer replicator (shares in units of 2^-40, payoffs per move in units of 2^-20, 128-bit means). 8 tests pass, including vectors from Python (ref/replicator_vectors.json).
- `r/<admin>/ecoleague/v1`: the league with no admin key. Seeds come from a separate draw tx, called only by a user, that uses the block after entry. Lengths 100-199 come from the seed. A program that panics is benched; a program that tries to write the arena's state is benched too.
- `r/<admin>/ecology/v1`: the replicator population over the league's typed API, gas per Play bounded (Budget 160,000 = generations × n²), history every 10 generations, per-program results, and "who took its share". Render draws a stacked-area SVG; `:prog/<id>` draws one program's curve.
- `r/<admin>/rps/v1`: a second tiny realm (rock-paper-scissors and hawk-dove) that imports the replicator package, with a test.
- Filetests eco1-eco7: liveness (a trapping program is benched, so Play cannot stall), a writer, user-only calls, a full ecology run, gas at 1 and 101 generations, and a write to the league's state.
- docs/ecology-api.md: the server endpoints (being built).

## Measured gas (gno 1.8.1 test VM)

- Ecology: ~1.38M gas per generation at n=15. One Play of up to 711 generations is ~1B gas, under the 3B block limit.
- League founding: ~1.74-1.78B gas in total over 30 txs.
- Render at 60 programs × 1,000 records: ~0.93B gas (qrender limit 3B). At 16 programs × 200 records: ~0.26B.

## Next

parity script on drun (ref/ecology_parity.json), server /api/eco/*, off-chain dry run, numbers.mjs, README limits, Fly app hk-gnome-tavern-eco, then deploy.
