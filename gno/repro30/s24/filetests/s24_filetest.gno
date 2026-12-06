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
	arena.Start(cross(cur), 200, 5, 24)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 521493
// Tit For Tat 508813
// Shubik 508666
// Grofman 507840
// Tideman and Chieruzzi 501386
// Nydegger 501000
// Davis 490013
// Grudger (Friedman) 488706
// Graaskamp 451080
// Downing 434720
// Feld 393093
// Tullock 362053
// Joss 350026
// Random 336626
// Anonymous 329120
