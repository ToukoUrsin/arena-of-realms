"""Parity of the on-chain founding run with Python axelrod 4.14.0.

Reads a payoff matrix and the exact founding shares of the ecology realm
(gno.land/r/<admin>/ecology/v1: MatrixJSON and FoundingJSON). Runs axelrod's
Ecosystem (axelrod/ecosystem.py, payoff standard deviations 0, which is the
discrete replicator rule) from equal shares for the same number of generations.
Prints the largest absolute difference between the two share vectors, and the
shape of the Python run: who grows, who rises then collapses, who dies.

Input: a JSON file {"source": ..., "matrix": MatrixJSON, "founding": FoundingJSON}
made by tools/eco-parity-input.mjs (from chain) or taken from a gno test.
Run: pip install axelrod==4.14.0 && python3 -I ref/ecology_parity.py INPUT.json
"""
import json
import sys
import types

import axelrod as axl

EXTINCT_BELOW = 1e-6  # the realm's ExtinctBelow: One/1,000,000


def main(path):
    with open(path) as f:
        inp = json.load(f)
    m, fnd = inp["matrix"], inp["founding"]
    if m["ids"] != fnd["ids"]:
        raise SystemExit("matrix and founding ids differ")
    pay_one, one, gens = m["payOne"], fnd["one"], fnd["gens"]
    n = len(m["ids"])
    res = types.SimpleNamespace(
        num_players=n,
        payoff_matrix=[[p / pay_one for p in row] for row in m["pay"]],
        payoff_stddevs=[[0.0] * n for _ in range(n)],
    )
    eco = axl.Ecosystem(res)
    eco.reproduce(gens)
    hist = eco.population_sizes
    last = hist[-1]
    chain = [s / one for s in fnd["shares"]]
    diffs = [abs(a - b) for a, b in zip(last, chain)]
    progs = []
    for k, pid in enumerate(m["ids"]):
        curve = [row[k] for row in hist]
        peak = max(curve)
        peak_gen = curve.index(peak)
        extinct = next((g for g, s in enumerate(curve) if s < EXTINCT_BELOW), None)
        start = curve[0]
        if extinct is not None:
            shape = "rises then dies" if peak_gen > 0 else "dies"
        elif last[k] > start:
            shape = "grows"
        elif peak_gen > 0:
            shape = "rises then falls"
        else:
            shape = "shrinks"
        progs.append({
            "id": pid,
            "python": last[k],
            "chain": chain[k],
            "absDiff": diffs[k],
            "peak": peak,
            "peakGen": peak_gen,
            "extinctGen": extinct,
            "shape": shape,
        })
    order = sorted(range(n), key=lambda k: -last[k])
    out = {
        "axelrod": axl.__version__,
        "source": inp.get("source"),
        "gens": gens,
        "programs": n,
        "start": "equal shares",
        "extinctBelow": EXTINCT_BELOW,
        "maxAbsDiff": max(diffs),
        "maxAbsDiffUnits": max(abs(round(a * one) - s) for a, s in zip(last, fnd["shares"])),
        "unit": "share units of 2**-40",
        "winner": m["ids"][order[0]],
        "survivors": [m["ids"][k] for k in order if progs[k]["extinctGen"] is None],
        "dead": sorted(
            ({"id": p["id"], "extinctGen": p["extinctGen"], "peakGen": p["peakGen"]} for p in progs if p["extinctGen"] is not None),
            key=lambda d: d["extinctGen"],
        ),
        "perProgram": progs,
    }
    print(json.dumps(out, indent=1))


main(sys.argv[1])
