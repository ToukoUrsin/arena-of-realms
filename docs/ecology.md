# The ecology in detail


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

