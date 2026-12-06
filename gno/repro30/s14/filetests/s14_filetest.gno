// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"

)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	arena.Start(cross(cur), 200, 5, 14)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519653
// Grofman 518373
// Tit For Tat 511853
// Shubik 509880
// Tideman and Chieruzzi 500733
// Nydegger 497346
// Davis 488666
// Grudger (Friedman) 488200
// Graaskamp 454613
// Downing 433120
// Feld 389773
// Tullock 352760
// Joss 351560
// Random 339613
// Anonymous 334520
