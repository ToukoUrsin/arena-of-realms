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
	arena.Start(cross(cur), 200, 5, 20)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 517026
// Grofman 510280
// Shubik 508586
// Tit For Tat 507946
// Nydegger 501280
// Tideman and Chieruzzi 500173
// Grudger (Friedman) 488413
// Davis 485506
// Graaskamp 461960
// Downing 437933
// Feld 387053
// Tullock 353533
// Joss 352533
// Random 333586
// Anonymous 332653
