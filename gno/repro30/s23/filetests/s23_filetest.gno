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
	arena.Start(cross(cur), 200, 5, 23)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519960
// Grofman 514293
// Shubik 507906
// Tit For Tat 507546
// Tideman and Chieruzzi 502346
// Nydegger 498893
// Grudger (Friedman) 489106
// Davis 486280
// Graaskamp 449906
// Downing 432973
// Feld 381453
// Tullock 353400
// Joss 348186
// Random 342546
// Anonymous 331560
