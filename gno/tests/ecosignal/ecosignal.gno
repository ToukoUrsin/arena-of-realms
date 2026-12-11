// Package ecosignal opens with DDCDCCDD and then plays tit for tat (test only).
package ecosignal

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
)

var signal = []pd.Move{pd.D, pd.D, pd.C, pd.D, pd.C, pd.C, pd.D, pd.D}

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	if len(mine) < len(signal) {
		return signal[len(mine)]
	}
	return theirs[len(theirs)-1]
}

// Enter enters the ecology league.
func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), pd.Simple("Signal", move))
}
