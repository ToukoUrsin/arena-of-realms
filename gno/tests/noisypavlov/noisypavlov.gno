// Package noisypavlov is a test entry of the noisy league: Pavlov (Nowak and Sigmund 1993): repeat the last move after 3 or 5 points, switch after 0 or 1 (nice).
package noisypavlov

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league"
)

type strategy struct{}

func (strategy) Name() string { return "Win-Stay Lose-Shift" }

func (strategy) NewPlayer(turns int, seed uint64) pd.Player { return player{} }

type player struct{}

func (player) Move(mine, theirs []pd.Move) pd.Move {
	n := len(mine)
	if n == 0 {
		return pd.C
	}
	if theirs[n-1] == pd.C {
		return mine[n-1]
	}
	return mine[n-1].Flip()
}

func Enter(cur realm) int { return league.Enter(cross(cur), strategy{}) }
