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
	arena.Start(cross(cur), 200, 5, 5)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 520586
// Shubik 513080
// Grofman 512453
// Tit For Tat 509133
// Tideman and Chieruzzi 502506
// Nydegger 500720
// Grudger (Friedman) 487960
// Davis 486440
// Graaskamp 452093
// Downing 433533
// Feld 385600
// Tullock 350533
// Joss 345133
// Anonymous 336426
// Random 330720

// Gas:
// 8483415106
