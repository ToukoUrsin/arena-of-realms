// Package ecowriter counts its moves in its own package variable, to see whether a program may write state during a league match (test only).
package ecowriter

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
)

var count int

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	count++
	return pd.C
}

// Count is how many moves it has counted.
func Count() int { return count }

// Enter enters the ecology league.
func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), pd.Simple("State Writer", move))
}
