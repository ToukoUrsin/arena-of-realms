// Package s2b is a test strategy that enters both leagues of season 2.
package s2b

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/league"
	noisy "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/noisy"
)

func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	return pd.D
}

// Enter enters both leagues.
func Enter(cur realm) int {
	s := pd.Simple("Always Defect", move)
	noisy.Enter(cross(cur), s)
	return league.Enter(cross(cur), s)
}
