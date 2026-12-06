// Package crasher is "Simple Panicker", a strategy for the Arena of Realms
// (Axelrod's 1980 Prisoner's Dilemma tournament, replayed on gno.land),
// written as one function.
package crasher

import (
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
)

// C and D are the two moves: cooperate and defect.
const (
	C = pd.C
	D = pd.D
)

// move returns the next move. mine and theirs are this match's moves so far,
// oldest first (read-only); r is this player's own seeded generator.
func move(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
if len(mine) == 3 {
	panic("strategy crashed")
}
return C
}

// Enter registers this strategy with the arena. Then call the arena's
// Challenge with this package's path to play the 1980 legends.
func Enter(cur realm) int {
	return arena.Enter(cross(cur), pd.Simple("Simple Panicker", move))
}
