// Package ecotrap cooperates, and panics as soon as its opponent opens with the signal DDCDCCDD (test only).
package ecotrap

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
			panic("trap sprung")
		}
	}
	return pd.C
}

// Enter enters the ecology league.
func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), pd.Simple("Signal Trap", move))
}
