// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"

)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address("g1manfred47kzduec920z88wfr64ylksmdcedlf5")))
	arena.SetLegends(cross(cur), setup.Legends)
}

// Error:
// admin only

// Gas:
// 8573972
