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
	arena.Start(cross(cur), 200, 5, 26)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519840
// Shubik 513386
// Grofman 512306
// Tit For Tat 509106
// Tideman and Chieruzzi 499946
// Nydegger 498546
// Grudger (Friedman) 488866
// Davis 487200
// Graaskamp 452666
// Downing 439053
// Feld 377920
// Tullock 360840
// Joss 348573
// Random 330253
// Anonymous 329200
