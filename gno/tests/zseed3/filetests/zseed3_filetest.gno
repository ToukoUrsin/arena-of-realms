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
	arena.Start(cross(cur), 200, 5, 3)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 523986
// Grofman 512306
// Shubik 507693
// Tit For Tat 507000
// Tideman and Chieruzzi 500106
// Nydegger 499506
// Grudger (Friedman) 488360
// Davis 488066
// Graaskamp 445760
// Downing 436373
// Feld 384466
// Joss 353440
// Tullock 348120
// Anonymous 331133
// Random 329586

// Gas:
// 8481358696
