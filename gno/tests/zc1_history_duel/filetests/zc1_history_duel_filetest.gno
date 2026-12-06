// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g1gn6t690gfs56trq5lsrmt08gdaqag4r8v4kz5a/cheathistory"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	cheathistory.Enter(cross(cur))
	println(arena.Duel(cross(cur), "gno.land/r/g1gn6t690gfs56trq5lsrmt08gdaqag4r8v4kz5a/cheathistory", "gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft", 200))
}

// Error:
// cannot directly modify readonly tainted object (use a method or crossing function): mine<VPBlock(2,1)>[n<VPBlock(2,4)> - (const (1 int))]

// Gas:
// 14035527
