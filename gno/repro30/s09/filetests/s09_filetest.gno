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
	arena.Start(cross(cur), 200, 5, 9)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 524320
// Grofman 512146
// Tit For Tat 506946
// Shubik 505626
// Tideman and Chieruzzi 501013
// Nydegger 500640
// Grudger (Friedman) 490040
// Davis 487706
// Graaskamp 442893
// Downing 435906
// Feld 375320
// Tullock 350573
// Joss 346706
// Random 332000
// Anonymous 329933
