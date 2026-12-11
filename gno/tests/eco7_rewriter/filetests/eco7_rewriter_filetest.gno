// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"
	
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/tavern/ecorewriter"
	"gno.land/r/tavern/ecosignal"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	ecorewriter.Enter(cross(cur))
	ecosignal.Enter(cross(cur))
	for ecoleague.Done() < 16 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	ecoleague.Play(cross(cur), 200)
	testing.SkipHeights(1)
	println("signal vs 1980, left:", ecoleague.Play(cross(cur), 15))
	println("signal vs rewriter:", revive(func() { ecoleague.Play(cross(cur), 1) }))
	ecoleague.Advance(cross(cur), 8)
	ecoleague.Probe(cross(cur), 1)
	println("probe rewriter:", revive(func() { ecoleague.Probe(cross(cur), 0) }))
	testing.SkipHeights(ecoleague.BenchAfter)
	println(ecoleague.Bench(cross(cur), 0))
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	println("done:", ecoleague.Done(), "signal joined:", ecoleague.Get(16).Joined != 0)
}

// Output:
// signal vs 1980, left: 2
// signal vs rewriter: cannot directly modify readonly tainted object (use a method or crossing function): theirs<VPBlock(3,1)>[(const (0 int))]
// probe rewriter: cannot directly modify readonly tainted object (use a method or crossing function): theirs<VPBlock(3,1)>[(const (0 int))]
// gno.land/r/tavern/ecorewriter benched: did not make move 9 of its match with Signal (gno.land/r/tavern/ecosignal) within 300 blocks of its opponent's
// done: 17 signal joined: true
