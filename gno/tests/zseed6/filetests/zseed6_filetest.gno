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
	arena.Start(cross(cur), 200, 5, 6)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Grofman 519573
// Stein and Rapoport 516253
// Shubik 509680
// Tit For Tat 509360
// Tideman and Chieruzzi 501706
// Nydegger 501173
// Grudger (Friedman) 487533
// Davis 487266
// Graaskamp 449280
// Downing 432426
// Feld 386906
// Joss 351093
// Tullock 345413
// Random 343613
// Anonymous 328813

// Gas:
// 8456766253
