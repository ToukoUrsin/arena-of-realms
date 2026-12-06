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
	println(arena.Duel(cross(cur), "gno.land/r/g1veezsurahl9p54frzw6pj39f7ueapha8g9zqyx/steinrapoport", "gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft", 200))
}

// Output:
// Stein and Rapoport 600 - 595 Tit For Tat

// Gas:
// 22678448
