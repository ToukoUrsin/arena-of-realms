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
	arena.Start(cross(cur), 200, 5, 13)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 520186
// Grofman 516640
// Tit For Tat 509773
// Shubik 507973
// Tideman and Chieruzzi 500813
// Nydegger 500586
// Grudger (Friedman) 490146
// Davis 488546
// Graaskamp 442346
// Downing 434960
// Feld 375346
// Joss 352666
// Tullock 352066
// Random 335786
// Anonymous 332346
