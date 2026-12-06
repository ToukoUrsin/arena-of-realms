// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"

)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	setup.EnterAll(cross(cur))
	for _, e := range arena.Entrants() {
		println(e.Legend, e.Name)
	}
}

// Output:
// 1 Tit For Tat
// 2 Tideman and Chieruzzi
// 3 Nydegger
// 4 Grofman
// 5 Shubik
// 6 Stein and Rapoport
// 7 Grudger (Friedman)
// 8 Davis
// 9 Graaskamp
// 10 Downing
// 11 Feld
// 12 Joss
// 13 Tullock
// 14 Anonymous
// 15 Random

// Gas:
// 13000399
