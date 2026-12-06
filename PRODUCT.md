# Product

<!-- impeccable:product-schema 1 -->
<!-- Inferred from the hackathon brief and pick.md: no person could be asked (the build runs unattended by rule). Every line below is an inference from the brief unless marked as measured. -->

## Platform

web

## Stack
delegated (inferred): plain HTML, CSS and JavaScript served by a small Node server on Fly that holds per-visitor testnet keys and calls the gno.land chain with gnokey; the chain is the database. Chosen because the same server shape already ran in production for this builder and needs no build step.

## Users
- Gno.land hackathon judges (core engineers, devrel, ecosystem) opening the live URL from the submission page, usually on a laptop, for a few minutes each, deciding scores on technical depth, user appeal, creativity and docs/demo.
- Curious developers who know Go and have heard of the prisoner's dilemma or Tit for Tat, who want to try writing a strategy without installing a wallet.

## Product Purpose
Arena of Realms replays Robert Axelrod's 1980 computer prisoner's-dilemma tournament on gno.land: each of the 15 original strategies is its own realm under its own address, and the tournament is played on chain. A visitor writes one Go function in the browser; it becomes their own realm, enters the arena, plays all 15 legends on chain, and the page says where it would have placed in 1980. Success: a judge writes or picks a strategy, sees it placed in under a minute, and can re-check the result with a free query.

## Positioning
The tournament is played by code owned by different people, called through one typed Gno interface, and the language itself stops a strategy from touching the scores or its opponent's history. Results agree with the Python Axelrod library's reproduction (measured over 30 seeds: Spearman 0.996 on mean scores, 13 of 15 places identical; ref/repro30.json), and the honest finding is that Tit for Tat does not come first in modern reproductions of the 1980 field.

## Operating Context
Judges read gnoweb pages (the chain's own web viewer) and GitHub source; the app links every result to the realm page and the transaction. Onyx testnet, inert code policy (new code goes live after about 33 seconds, measured), 3B gas per transaction.

## Capabilities and Constraints
- One Challenge per strategy: 15 legends plus itself, 200 moves, 5 repetitions, on chain in one transaction.
- Free re-check with a read-only query.
- Guest keys funded with testnet GNOT from a limited budget, so the number of on-chain entries per day is capped; the board and past results always load from chain.
- No real money, no wallets required.

## Brand Commitments
Public material names Touko Ursin only. No invented users, testimonials or traction.

## Evidence on Hand
Spike measurements in pick.md and spikes/A.md; the Python reference in ref/; the 1980 paper's published ranking.
