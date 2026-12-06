
import axelrod as axl, json, numpy as np
def one(seed):
    players = [s() for s in axl.axelrod_first_strategies]
    t = axl.Tournament(players, turns=200, repetitions=5, seed=seed)
    r = t.play(progress_bar=False, processes=1)
    pm = np.array(r.payoff_matrix)
    return seed, {"ranked": r.ranked_names, "per_match": [float(x) for x in pm.mean(axis=1) * 200]}
if __name__ == "__main__":
    names = [str(s()) for s in axl.axelrod_first_strategies]
    res = {}
    for s in range(1, 31):
        res[s] = one(s)[1]
        print("seed", s, flush=True)
    json.dump({"axelrod": axl.__version__, "names": names, "seeds": {str(k): res[k] for k in sorted(res)}}, open("axl_seeds30.json", "w"), indent=1)
    print("done", axl.__version__)
