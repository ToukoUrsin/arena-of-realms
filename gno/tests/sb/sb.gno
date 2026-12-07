// Package sb is a test strategy that enters the arena and the open round.
package sb

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	return pd.D
}

// Enter enters both.
func Enter(cur realm) int {
	s := pd.Simple("Always Defect", move)
	second.Enter(cross(cur), s)
	return arena.Enter(cross(cur), s)
}
