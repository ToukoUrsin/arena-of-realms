// Package sa is a test strategy that enters the arena and the open round.
package sa

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	n := len(theirs)
	if n >= 2 && theirs[n-1] == pd.D && theirs[n-2] == pd.D {
		return pd.D
	}
	return pd.C
}

// Enter enters both.
func Enter(cur realm) int {
	s := pd.Simple("Two Tats", move)
	second.Enter(cross(cur), s)
	return arena.Enter(cross(cur), s)
}
