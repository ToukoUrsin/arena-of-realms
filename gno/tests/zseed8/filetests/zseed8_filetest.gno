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
	arena.Start(cross(cur), 200, 5, 8)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519360
// Tit For Tat 512026
// Shubik 510773
// Grofman 509866
// Tideman and Chieruzzi 500280
// Nydegger 499893
// Grudger (Friedman) 491266
// Davis 489026
// Graaskamp 444946
// Downing 434000
// Feld 388440
// Joss 346880
// Tullock 343893
// Random 342960
// Anonymous 328026

// Gas:
// 8467510396
