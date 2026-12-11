// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"
	
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

// Gas of one ecology Play of 101 generation(s) at n = 15, by difference with
// the other eco5/eco6 test (same setup).
func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	ecology.Play(cross(cur), 101)
	g, _ := ecology.Gen()
	println(g)
}

// Output:
// 101
