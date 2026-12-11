// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"
	
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/tavern/ecowriter"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	ecowriter.Enter(cross(cur))
	ecoleague.Play(cross(cur), 200)
	testing.SkipHeights(1)
	println("writer plays:", revive(func() { ecoleague.Play(cross(cur), 1) }))
	println("count:", ecowriter.Count())
	println(ecoleague.StuckJSON())
}

// Output:
// writer plays: undefined
// count: 108
// {"joining":"gno.land/r/tavern/ecowriter","opponent":"1980/tidemanchieruzzi","drawn":153,"since":154,"recorded":0,"moves":["",""],"next":[false,false],"benchFrom":[0,754]}
