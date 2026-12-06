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
	arena.Start(cross(cur), 200, 5, 18)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Grofman 519773
// Stein and Rapoport 514866
// Tit For Tat 510506
// Shubik 506000
// Nydegger 501333
// Tideman and Chieruzzi 500840
// Grudger (Friedman) 487826
// Davis 484040
// Graaskamp 446986
// Downing 435866
// Feld 378160
// Tullock 351946
// Joss 347213
// Anonymous 330826
// Random 330600
