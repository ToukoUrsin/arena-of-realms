// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g1gn6t690gfs56trq5lsrmt08gdaqag4r8v4kz5a/cheathistory"
	"gno.land/r/g12fsykjw2js9atxnq4tdn87xk0w07sz3rvpvssr/cheatscore"
	"gno.land/r/g132gp75d20s0e6xhclcrex89kydemqhj05ql502/panicker"
)

func main(cur realm) {
	cheathistory.Enter(cross(cur))
	cheatscore.Enter(cross(cur))
	panicker.Enter(cross(cur))
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	arena.Start(cross(cur), 200, 1, 1980)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 523066
// Grofman 522800
// Shubik 512333
// Tit For Tat 502733
// Nydegger 502400
// Tideman and Chieruzzi 502266
// Grudger (Friedman) 489666
// Davis 485533
// Graaskamp 443933
// Downing 433466
// Feld 395866
// Joss 358133
// Tullock 345533
// Anonymous 341333
// Random 327800

// Gas:
// 1716155632
