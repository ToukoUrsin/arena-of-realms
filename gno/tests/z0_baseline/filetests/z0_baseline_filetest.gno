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
	arena.Start(cross(cur), 200, 0, 1980)
	println(arena.ClassicText())
}

// Gas:
// 15066468

// Output:
// Tit For Tat 0
// Tideman and Chieruzzi 0
// Nydegger 0
// Grofman 0
// Shubik 0
// Stein and Rapoport 0
// Grudger (Friedman) 0
// Davis 0
// Graaskamp 0
// Downing 0
// Feld 0
// Joss 0
// Tullock 0
// Anonymous 0
// Random 0
