// Package noisycrash is a test entry of the noisy league: it panics on its 41st move, so the league must bench it.
package noisycrash

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league"
)

type strategy struct{}

func (strategy) Name() string { return "Crash at 40" }

func (strategy) NewPlayer(turns int, seed uint64) pd.Player { return player{} }

type player struct{}

func (player) Move(mine, theirs []pd.Move) pd.Move {
	if len(mine) == 40 {
		panic("crash at move 41")
	}
	return pd.C
}

func Enter(cur realm) int { return league.Enter(cross(cur), strategy{}) }
