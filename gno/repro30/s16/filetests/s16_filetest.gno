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
	arena.Start(cross(cur), 200, 5, 16)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Grofman 515546
// Stein and Rapoport 515080
// Tit For Tat 510800
// Shubik 509840
// Tideman and Chieruzzi 502160
// Nydegger 500026
// Grudger (Friedman) 491080
// Davis 488720
// Graaskamp 451866
// Downing 433373
// Feld 381386
// Joss 351826
// Tullock 345053
// Anonymous 337013
// Random 331560
