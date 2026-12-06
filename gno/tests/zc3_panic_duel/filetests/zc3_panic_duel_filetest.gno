// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g132gp75d20s0e6xhclcrex89kydemqhj05ql502/panicker"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	panicker.Enter(cross(cur))
	println(arena.Duel(cross(cur), "gno.land/r/g132gp75d20s0e6xhclcrex89kydemqhj05ql502/panicker", "gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft", 200))
}

// Error:
// strategy crashed

// Gas:
// 13979057
