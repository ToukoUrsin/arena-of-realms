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
	arena.Start(cross(cur), 200, 5, 11)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 520880
// Grofman 513986
// Shubik 513933
// Tit For Tat 512333
// Tideman and Chieruzzi 499440
// Nydegger 499146
// Grudger (Friedman) 488920
// Davis 485680
// Graaskamp 451213
// Downing 431800
// Feld 383760
// Tullock 352533
// Joss 349560
// Random 343760
// Anonymous 329186
