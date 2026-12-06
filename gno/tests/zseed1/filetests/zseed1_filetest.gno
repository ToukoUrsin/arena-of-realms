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
	arena.Start(cross(cur), 200, 5, 1)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519053
// Tit For Tat 511506
// Grofman 508693
// Shubik 508506
// Tideman and Chieruzzi 501226
// Nydegger 499520
// Grudger (Friedman) 489480
// Davis 485066
// Graaskamp 457813
// Downing 433000
// Feld 380640
// Tullock 361226
// Joss 346733
// Anonymous 335626
// Random 333373

// Gas:
// 8478970317
