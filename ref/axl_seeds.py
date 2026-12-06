
import axelrod as axl, json, numpy as np
def main():
    players = [s() for s in axl.axelrod_first_strategies]
    names = [str(p) for p in players]
    out = {"names": names, "seeds": {}}
    for seed in range(1, 21):
        t = axl.Tournament(players, turns=200, repetitions=5, seed=seed)
        r = t.play(progress_bar=False, processes=1)
        pm = np.array(r.payoff_matrix)  # mean per-turn payoff i vs j
        out["seeds"][seed] = {"ranked": r.ranked_names, "per_match": [float(x) for x in pm.mean(axis=1) * 200]}
    json.dump(out, open("ref/axl_seeds.json", "w"), indent=1)
if __name__ == "__main__":
    main()
