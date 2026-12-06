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
	arena.Start(cross(cur), 200, 5, 27)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 521080
// Grofman 514120
// Tit For Tat 507386
// Shubik 507226
// Nydegger 500560
// Tideman and Chieruzzi 499026
// Grudger (Friedman) 489506
// Davis 487480
// Graaskamp 453880
// Downing 436680
// Feld 387786
// Tullock 350653
// Joss 345160
// Anonymous 328480
// Random 325800
