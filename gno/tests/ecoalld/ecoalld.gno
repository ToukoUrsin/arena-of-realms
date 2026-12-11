// Package ecoalld always defects (test only).
package ecoalld

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	return pd.D
}

// Enter enters the ecology league.
func Enter(cur realm) int {
	return ecoleague.Enter(cross(cur), pd.Simple("Always Defect", move))
}
