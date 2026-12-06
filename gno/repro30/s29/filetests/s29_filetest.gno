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
	arena.Start(cross(cur), 200, 5, 29)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 521653
// Grofman 511080
// Shubik 508720
// Tit For Tat 508626
// Tideman and Chieruzzi 503560
// Nydegger 499800
// Grudger (Friedman) 489826
// Davis 488493
// Graaskamp 450573
// Downing 433160
// Feld 381760
// Tullock 351053
// Joss 350400
// Anonymous 334440
// Random 332733
