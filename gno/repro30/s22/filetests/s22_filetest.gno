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
	arena.Start(cross(cur), 200, 5, 22)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519013
// Grofman 512680
// Shubik 509160
// Tit For Tat 509106
// Nydegger 500786
// Tideman and Chieruzzi 500693
// Grudger (Friedman) 487586
// Davis 487426
// Graaskamp 451120
// Downing 433266
// Feld 382880
// Tullock 353693
// Joss 348906
// Random 342600
// Anonymous 331440
