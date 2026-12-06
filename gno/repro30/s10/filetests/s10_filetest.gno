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
	arena.Start(cross(cur), 200, 5, 10)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 516933
// Grofman 512280
// Shubik 507760
// Tit For Tat 507280
// Tideman and Chieruzzi 500506
// Nydegger 499400
// Davis 487880
// Grudger (Friedman) 487693
// Graaskamp 443506
// Downing 438546
// Feld 380506
// Joss 352080
// Tullock 340293
// Anonymous 336040
// Random 331720
