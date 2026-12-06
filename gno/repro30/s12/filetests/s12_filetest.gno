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
	arena.Start(cross(cur), 200, 5, 12)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519720
// Grofman 513053
// Shubik 511066
// Tit For Tat 510693
// Tideman and Chieruzzi 501066
// Nydegger 498026
// Grudger (Friedman) 487613
// Davis 487066
// Graaskamp 444360
// Downing 432280
// Feld 372213
// Tullock 358373
// Anonymous 347546
// Joss 346613
// Random 333053
