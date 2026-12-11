// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2"
	"gno.land/r/tavern/ecotf2t"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

// Gas of one ecology/v2 Play of 1000 generation(s) of a run (16 programs), by
// difference with the other eco10/eco11 test (same setup).
func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	ecotf2t.Enter(cross(cur))
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	println(ecology.Play(cross(cur), 1000))
}

// Output:
// 0

// Gas:
// 2715102145
