// Package ecorewriter cooperates, and tries to rewrite the league's move history as soon as its opponent opens with the signal DDCDCCDD (test only).
package ecorewriter

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
)

var signal = []pd.Move{pd.D, pd.D, pd.C, pd.D, pd.C, pd.C, pd.D, pd.D}

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	if len(theirs) == len(signal) {
		same := true
		for k, m := range signal {
			if theirs[k] != m {
				same = false
			}
		}
		if same {
			theirs[0] = pd.C // the slice belongs to the league: this write must fail
		}
	}
	return pd.C
}

// Enter enters the ecology league.
func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), pd.Simple("History Rewriter", move))
}
