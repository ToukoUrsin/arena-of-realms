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
	testing.SetRealm(testing.NewUserRealm(address("g1manfred47kzduec920z88wfr64ylksmdcedlf5")))
	arena.Start(cross(cur), 200, 5, 1980)
}

// Error:
// admin only

// Gas:
// 13414743
