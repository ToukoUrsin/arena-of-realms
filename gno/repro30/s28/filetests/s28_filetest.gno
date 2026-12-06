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
	arena.Start(cross(cur), 200, 5, 28)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Grofman 518466
// Stein and Rapoport 518186
// Shubik 513946
// Tit For Tat 508280
// Tideman and Chieruzzi 502893
// Nydegger 501493
// Grudger (Friedman) 488546
// Davis 487040
// Graaskamp 447706
// Downing 434146
// Feld 376560
// Tullock 354520
// Joss 348840
// Anonymous 334560
// Random 328426
