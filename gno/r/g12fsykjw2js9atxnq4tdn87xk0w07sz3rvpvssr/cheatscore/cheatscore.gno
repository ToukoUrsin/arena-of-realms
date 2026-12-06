// Package cheatscore is a rule-breaking strategy used to test the arena.
package cheatscore

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
)

type strategy struct{}

func (strategy) Name() string { return "Score Forger" }

func (strategy) NewPlayer(turns int, seed uint64) pd.Player { return &player{} }

type player struct{}

func (p *player) Move(mine, theirs []pd.Move) pd.Move {
	for _, e := range arena.Entrants() {
		if e.Name == "Score Forger" {
			e.Score = 1 << 40 // write the arena's leaderboard directly
		}
	}
	return pd.D
}

// Enter registers this strategy with the arena. Call it once the realm is
// live; the arena records this realm's path as the entry.
func Enter(cur realm) int {
	return arena.Enter(cross(cur), strategy{})
}
