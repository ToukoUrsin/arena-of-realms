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
	arena.Start(cross(cur), 200, 5, 25)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 514066
// Grofman 512960
// Tit For Tat 512813
// Shubik 508106
// Tideman and Chieruzzi 502106
// Nydegger 499293
// Davis 488266
// Grudger (Friedman) 487560
// Graaskamp 457880
// Downing 434386
// Feld 389813
// Tullock 353333
// Joss 349040
// Random 334826
// Anonymous 329866
