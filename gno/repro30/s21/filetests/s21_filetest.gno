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
	arena.Start(cross(cur), 200, 5, 21)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519973
// Shubik 510613
// Tit For Tat 509680
// Grofman 509666
// Nydegger 502400
// Tideman and Chieruzzi 502373
// Grudger (Friedman) 489186
// Davis 488213
// Graaskamp 448253
// Downing 436840
// Feld 380373
// Tullock 358226
// Joss 347080
// Random 331746
// Anonymous 328200
