
import axelrod as axl, json, inspect, sys
def main():
 print("axelrod", axl.__version__)
 players = [s() for s in axl.axelrod_first_strategies]
 print("players", [str(p) for p in players])
 res = {}
 tour = axl.Tournament(players, turns=200, repetitions=5, seed=1)
 rs = tour.play(progress_bar=False, processes=1)
 res["ranked_names"] = rs.ranked_names
 import numpy as np
 res["names"] = [str(p) for p in players]
 res["normalised_scores_mean"] = {str(players[i]): float(np.mean(rs.normalised_scores[i])) for i in range(len(players))}
 res["scores_mean_per_200"] = {}
 # average score per match (over opponents, excluding self) per 200 turns
 for i,p in enumerate(players):
     tot=[]
     for j in range(len(players)):
         if i==j: continue
         tot.append(np.mean([sum(x) for x in [rs.match_lengths[r][i][j:j+1] for r in range(5)]]) if False else 0)
 res["payoff_matrix"] = [[float(x) for x in row] for row in rs.payoff_matrix]
 # reported-rank order
 res["reported_order"] = [str(s()) for s in axl.axelrod_first_strategies]
 # multiple seeds ranking stability
 ranks=[]
 for seed in range(1,21):
     t=axl.Tournament(players, turns=200, repetitions=5, seed=seed)
     r=t.play(progress_bar=False, processes=1)
     ranks.append(r.ranked_names)
 res["ranks_20_seeds"]=ranks
 json.dump(res, open("ref/axl_first.json","w"), indent=1)
 # dump source of the module for porting
 import axelrod.strategies.axelrod_first as af
 open("ref/axelrod_first.py","w").write(inspect.getsource(af))
 import axelrod.strategies.titfortat as tft
 import axelrod.strategies.rand as rnd
 open("ref/rand.py","w").write(inspect.getsource(rnd))
 import axelrod.strategy_transformers as st
 open("ref/strategy_transformers.py","w").write(inspect.getsource(st))
 print(json.dumps({"ranked": rs.ranked_names, "norm": res["normalised_scores_mean"]}, indent=1))

if __name__ == "__main__":
    main()
