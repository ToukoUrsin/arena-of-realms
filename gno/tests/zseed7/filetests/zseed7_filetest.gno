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
	arena.Start(cross(cur), 200, 5, 7)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 522346
// Grofman 511800
// Tit For Tat 508626
// Shubik 507840
// Tideman and Chieruzzi 503840
// Nydegger 500293
// Grudger (Friedman) 488866
// Davis 487800
// Graaskamp 448800
// Downing 435133
// Feld 380320
// Joss 352346
// Tullock 351960
// Random 332506
// Anonymous 329933

// Gas:
// 8477715135
