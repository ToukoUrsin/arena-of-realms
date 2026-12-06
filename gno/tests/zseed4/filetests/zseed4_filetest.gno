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
	arena.Start(cross(cur), 200, 5, 4)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 518186
// Grofman 512920
// Tit For Tat 511533
// Shubik 510893
// Tideman and Chieruzzi 501360
// Nydegger 499066
// Grudger (Friedman) 489480
// Davis 487760
// Graaskamp 454226
// Downing 429853
// Feld 384040
// Tullock 355066
// Joss 346586
// Anonymous 339840
// Random 338080

// Gas:
// 8483693530
