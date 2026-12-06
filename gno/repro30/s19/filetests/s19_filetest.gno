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
	arena.Start(cross(cur), 200, 5, 19)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 518613
// Grofman 510853
// Tit For Tat 509906
// Shubik 506093
// Tideman and Chieruzzi 500160
// Nydegger 498346
// Davis 489386
// Grudger (Friedman) 489186
// Graaskamp 451080
// Downing 434106
// Feld 376893
// Tullock 354560
// Joss 349293
// Random 332066
// Anonymous 329706
