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
	arena.Start(cross(cur), 200, 5, 2)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 519600
// Grofman 516480
// Shubik 507960
// Tit For Tat 507933
// Tideman and Chieruzzi 502933
// Nydegger 500213
// Grudger (Friedman) 489186
// Davis 486280
// Graaskamp 453893
// Downing 425266
// Feld 380426
// Tullock 353320
// Joss 352066
// Anonymous 344840
// Random 342133

// Gas:
// 8472764482
