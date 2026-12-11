"""Expected shares for the replicator package's parity test (p/.../replicator).

Runs Python axelrod 4.14.0's Ecosystem (axelrod/ecosystem.py) on two small
fixed payoff matrices given in the package's integer units (a payoff of 1 is
2**20), from equal shares, and prints each share after G generations as an
integer out of 2**40 (rounded to nearest), the unit the package uses.
Run: pip install axelrod==4.14.0 && python3 -I ref/replicator_vectors.py
"""
import json
import types

import axelrod as axl

PAY_ONE = 2**20
ONE = 2**40

CASES = {
    # four prisoner's dilemma programs, points per move (times 2**20): the
    # shape of Tit for Tat, Grudger, a coin flip and Always Defect
    "pd4": {
        "gens": 150,
        "pay": [
            [3 * PAY_ONE, 3 * PAY_ONE, 2 * PAY_ONE + 262144, 1 * PAY_ONE - 5243],
            [3 * PAY_ONE, 3 * PAY_ONE, 1 * PAY_ONE + 700001, 1 * PAY_ONE - 5243],
            [2 * PAY_ONE + 262144, 3 * PAY_ONE + 1, 2 * PAY_ONE + 262144, 1 * PAY_ONE // 2],
            [1 * PAY_ONE + 20972, 1 * PAY_ONE + 20972, 3 * PAY_ONE, 1 * PAY_ONE],
        ],
        "population": [1, 1, 3, 2],
    },
    # rock, paper, scissors under weak selection: tie 1, win 1.25, loss 0.75
    "rps3": {
        "gens": 400,
        "pay": [
            [PAY_ONE, 3 * PAY_ONE // 4, 5 * PAY_ONE // 4],
            [5 * PAY_ONE // 4, PAY_ONE, 3 * PAY_ONE // 4],
            [3 * PAY_ONE // 4, 5 * PAY_ONE // 4, PAY_ONE],
        ],
        "population": [5, 3, 2],
    },
}


def run(case):
    n = len(case["pay"])
    res = types.SimpleNamespace(
        num_players=n,
        payoff_matrix=[[p / PAY_ONE for p in row] for row in case["pay"]],
        payoff_stddevs=[[0.0] * n for _ in range(n)],
    )
    eco = axl.Ecosystem(res, population=case.get("population"))
    eco.reproduce(case["gens"])
    last = eco.population_sizes[-1]
    return {"gens": case["gens"], "float": last, "units": [round(x * ONE) for x in last]}


out = {"axelrod": axl.__version__, "cases": {k: run(c) for k, c in CASES.items()}}
print(json.dumps(out, indent=1))
