// Package s2a is a test strategy that enters both leagues of season 2.
package s2a

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/league"
	noisy "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/noisy"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	n := len(theirs)
	if n >= 2 && theirs[n-1] == pd.D && theirs[n-2] == pd.D {
		return pd.D
	}
	return pd.C
}

// Enter enters both leagues.
func Enter(cur realm) int {
	s := pd.Simple("Two Tats", move)
	noisy.Enter(cross(cur), s)
	return league.Enter(cross(cur), s)
}
