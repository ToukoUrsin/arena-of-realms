// PKGPATH: gno.land/r/tavern/main
package main

import (
	"strings"
	"testing"

	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league"
	"gno.land/r/tavern/noisycopycat"
	"gno.land/r/tavern/noisycrash"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

func playAll(cur realm) {
	for league.Left() > 0 {
		league.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	println("start:", league.Size(), league.Done(), league.Left())
	playAll(cur)
	println("1980 joined:", league.Done(), "games left", league.Left())
	noisycopycat.Enter(cross(cur))
	league.Play(cross(cur), 1) // draws the seed
	testing.SkipHeights(1)
	// game 1 of Copycat against Tit for Tat, recorded by Advance and Probe only
	println("advance:", league.Advance(cross(cur), 60))
	n := 0
	for k := 0; k < 300; k++ {
		league.Probe(cross(cur), 0)
		n = league.Probe(cross(cur), 1)
		if strings.Contains(league.StuckJSON(), "\"game\":1") {
			break
		}
	}
	println("probed to the end of game 1:", n, "moves")
	playAll(cur)
	m := league.MatchJSON("gno.land/r/tavern/noisycopycat", "1980/tft")
	println("copycat vs tft agrees with a straight replay:", strings.Contains(m, "\"agrees\":true"), "misreads:", m[strings.Index(m, "],\"len\""):])
	noisycrash.Enter(cross(cur))
	league.Play(cross(cur), 1)
	testing.SkipHeights(1)
	println("play:", revive(func() { league.Play(cross(cur), 5) }))
	println("advance:", league.Advance(cross(cur), 40))
	println("probe 1980:", league.Probe(cross(cur), 0))
	println("probe crash:", revive(func() { league.Probe(cross(cur), 1) }))
	println("bench too early:", revive(func() { league.Bench(cross(cur), 1) }))
	testing.SkipHeights(league.BenchAfter)
	println(league.Bench(cross(cur), 1))
	println("left:", league.Left(), "done:", league.Done(), "of", league.Size())
	println("mark by a stranger:", revive(func() { league.Mark(cross(cur), "gno.land/r/tavern/noisycopycat") }))
	println("copycat ours:", league.Get(15).Ours)
	testing.SetRealm(testing.NewUserRealm(address("g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c")))
	league.Mark(cross(cur), "gno.land/r/tavern/noisycopycat")
	println("after the builder's Mark, copycat ours:", league.Get(15).Ours)
}

// Output:
// start: 15 0 600
// 1980 joined: 15 games left 0
// advance: 60
// probed to the end of game 1: 121 moves
// copycat vs tft agrees with a straight replay: true misreads: ],"len":689,"aScore":1822,"bScore":1817,"aMisread":4,"bMisread":7,"agrees":true}
// play: crash at move 41
// advance: 40
// probe 1980: 40
// probe crash: crash at move 41
// bench too early: not benchable now: see StuckJSON
// gno.land/r/tavern/noisycrash benched: did not make move 41 of game 1 of its match with Tit For Tat (1980/tft) within 300 blocks of its opponent's
// left: 0 done: 17 of 17
// mark by a stranger: only a key of this realm's builder may mark an entry as the builder's
// copycat ours: false
// after the builder's Mark, copycat ours: true
