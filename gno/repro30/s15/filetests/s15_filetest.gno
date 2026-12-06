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
	arena.Start(cross(cur), 200, 5, 15)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 523653
// Grofman 516546
// Tit For Tat 512333
// Shubik 507333
// Nydegger 502080
// Tideman and Chieruzzi 500813
// Davis 490040
// Grudger (Friedman) 486760
// Graaskamp 444106
// Downing 436600
// Feld 377773
// Joss 348266
// Tullock 347693
// Random 330826
// Anonymous 328946
