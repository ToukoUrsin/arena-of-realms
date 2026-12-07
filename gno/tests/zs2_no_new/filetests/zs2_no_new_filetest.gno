// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second"
	"gno.land/r/tavern/sa"
	"gno.land/r/tavern/sb"
	"gno.land/r/tavern/setup"
)

const (
	A = "gno.land/r/tavern/sa"
	B = "gno.land/r/tavern/sb"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	sa.Enter(cross(cur))
	sb.Enter(cross(cur))
	arena.Challenge(cross(cur), A)
	second.Start(cross(cur))
	second.Step(cross(cur), 1000)
	second.Start(cross(cur))
}

// Error:
// no new entrant since the last round
