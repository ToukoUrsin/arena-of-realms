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
	arena.Start(cross(cur), 200, 5, 30)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 520360
// Grofman 512800
// Shubik 510213
// Tit For Tat 507746
// Tideman and Chieruzzi 502013
// Nydegger 500706
// Davis 489066
// Grudger (Friedman) 488706
// Graaskamp 456733
// Downing 433960
// Feld 381986
// Tullock 355053
// Joss 350320
// Anonymous 330560
// Random 328386
