// Package noisycopycat is a test entry of the noisy league: Tit for Tat by another name (nice: never defects first).
package noisycopycat

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league"
)

type strategy struct{}

func (strategy) Name() string { return "Copycat" }

func (strategy) NewPlayer(turns int, seed uint64) pd.Player { return player{} }

type player struct{}

func (player) Move(mine, theirs []pd.Move) pd.Move {
	if len(theirs) == 0 {
		return pd.C
	}
	return theirs[len(theirs)-1]
}

func Enter(cur realm) int { return league.Enter(cross(cur), strategy{}) }
