// Package ecotf2t is a test entry: Tit for Two Tats.
package ecotf2t

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	n := len(theirs)
	if n >= 2 && theirs[n-1] == pd.D && theirs[n-2] == pd.D {
		return pd.D
	}
	return pd.C
}

func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), pd.Simple("Tit for Two Tats", move))
}
