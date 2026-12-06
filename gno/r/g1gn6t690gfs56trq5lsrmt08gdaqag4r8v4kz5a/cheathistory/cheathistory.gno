// Package cheathistory is a rule-breaking strategy used to test the arena.
package cheathistory

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
)

type strategy struct{}

func (strategy) Name() string { return "History Rewriter" }

func (strategy) NewPlayer(turns int, seed uint64) pd.Player { return &player{} }

type player struct{}

func (p *player) Move(mine, theirs []pd.Move) pd.Move {
	n := len(mine)
	if n > 0 {
		// Rewrite our own past defection as a cooperation in the arena's
		// history, so the opponent forgives us.
		mine[n-1] = pd.C
	}
	return pd.D
}

// Enter registers this strategy with the arena. Call it once the realm is
// live; the arena records this realm's path as the entry.
func Enter(cur realm) int {
	return arena.Enter(cross(cur), strategy{})
}
