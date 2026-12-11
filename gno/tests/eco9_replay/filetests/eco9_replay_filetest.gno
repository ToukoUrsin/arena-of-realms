// PKGPATH: gno.land/r/tavern/main
package main

import (
	"strings"
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2"
	"gno.land/r/tavern/ecoalld"
	"gno.land/r/tavern/ecosignal"
	"gno.land/r/tavern/ecotf2t"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

var paths = []string{"gno.land/r/tavern/ecoalld", "gno.land/r/tavern/ecotf2t"}

func league(cur realm) {
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	println("before the league:", ecology.Play(cross(cur), 1000), ecology.StateJSON())
	league(cur)
	println("only 1980:", ecology.Play(cross(cur), 1000), ecology.BoardJSON())
	ecoalld.Enter(cross(cur))
	ecotf2t.Enter(cross(cur))
	league(cur)
	txs := 0
	for {
		left := ecology.Play(cross(cur), 100000)
		testing.SkipHeights(1)
		txs++
		if left == 0 {
			break
		}
	}
	println("two runs in", txs, "Play txs")
	println(ecology.StateJSON())
	println(ecology.BoardJSON())
	for _, p := range paths {
		r := ecology.ReplayJSON(p)
		println(r[:strings.Index(r, ",\"rows\"")])
		println("records:", strings.Count(r[strings.Index(r, "\"rows\""):], "["))
		// the same run from a Trial built from the league's stored matches: TrialJSON (the
		// dry run's path) and Play (the chain's) give the same shares and history
		l := ecoleague.Index(p)
		pts, mv := ecoleague.Row(l)
		var opp, moves []int
		var mine, theirs []int64
		for j := 0; j < 15; j++ {
			pj, _ := ecoleague.Row(j)
			opp = append(opp, j)
			mine = append(mine, pts[j])
			theirs = append(theirs, pj[l])
			moves = append(moves, mv[j])
		}
		tj := ecology.TrialJSON(p, ecoleague.Get(l).Name, opp, mine, theirs, moves, pts[l], mv[l])
		println("trial path equals the chain's run:", tj[strings.Index(tj, "\"programs\""):] == r[strings.Index(r, "\"programs\""):])
	}
	ecosignal.Enter(cross(cur))
	f := ecology.Forecast("gno.land/r/tavern/ecosignal")
	println("forecast:", f[:strings.Index(f, ",\"programs\"")])
	h := ecology.Render("")
	println(h[strings.Index(h, "| |"):])
	e := ecology.Render("entry/gno.land/r/tavern/ecotf2t")
	println("entry page bytes:", len(e), strings.Count(e, "data:image/svg+xml;base64,"))
	println(e[:strings.Index(e, "![")])
	println(ecology.Render("entry/nobody"))
}

// Output:
// x
