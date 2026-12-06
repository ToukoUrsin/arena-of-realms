// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g12fsykjw2js9atxnq4tdn87xk0w07sz3rvpvssr/cheatscore"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	cheatscore.Enter(cross(cur))
	println(arena.Duel(cross(cur), "gno.land/r/g12fsykjw2js9atxnq4tdn87xk0w07sz3rvpvssr/cheatscore", "gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft", 200))
}

// Error:
// cannot directly modify readonly tainted object (use a method or crossing function): e<VPBlock(2,0)>.Score

// Gas:
// 13959973
