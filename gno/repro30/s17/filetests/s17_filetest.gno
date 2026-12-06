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
	arena.Start(cross(cur), 200, 5, 17)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Grofman 518733
// Stein and Rapoport 518680
// Tit For Tat 508853
// Shubik 505386
// Tideman and Chieruzzi 502920
// Nydegger 498440
// Grudger (Friedman) 488680
// Davis 486813
// Graaskamp 445013
// Downing 438626
// Feld 390640
// Joss 345413
// Tullock 341760
// Random 330733
// Anonymous 330546
