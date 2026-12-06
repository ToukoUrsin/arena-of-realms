// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"

)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(address("g1manfred47kzduec920z88wfr64ylksmdcedlf5")))
	arena.Enter(cross(cur), nil)
}

// Error:
// enter from your strategy realm: call its Enter function

// Gas:
// 641013
