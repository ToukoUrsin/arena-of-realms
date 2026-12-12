// PKGPATH: gno.land/r/tavern/main
package main

import (
	"chain"
	"encoding/hex"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck"
	checked "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders"
	"gno.land/r/tavern/ecoalld"
	"gno.land/r/tavern/ecotf2t"
)

var (
	poster     = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")
	challenger = address("g1lg0wqt27v8challengerxxxxxxxxxxxxxxxxx")
	reader     = address("g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7")
	realmAddr  = chain.PackageAddress("gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology")
)

func league(cur realm) {
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
}

func as(a address, send int64, f func()) {
	testing.SetRealm(testing.NewUserRealm(a))
	if send > 0 {
		testing.SetOriginSend(chain.Coins{{Denom: "ugnot", Amount: send}})
		testing.IssueCoins(realmAddr, chain.Coins{{Denom: "ugnot", Amount: send}})
	} else {
		testing.SetOriginSend(nil)
	}
	f()
}

func catch(f func()) string {
	switch r := revive(f).(type) {
	case nil:
		return "ok"
	case string:
		return "panic: " + r
	case error:
		return "panic: " + r.Error()
	}
	return "panic"
}

func csv(p [][]byte) string {
	s := make([]string, len(p))
	for i := range p {
		s[i] = hex.EncodeToString(p[i])
	}
	return strings.Join(s, ",")
}

func record(cur realm, id int) string {
	out := ""
	r := ""
	as(reader, 0, func() { r = catch(func() { out = finalleaders.Record(cross(cur), id) }) })
	if r == "ok" {
		return out
	}
	return r
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(poster))
	league(cur)
	ecoalld.Enter(cross(cur))
	ecotf2t.Enter(cross(cur))
	league(cur)

	// claim 0: a replay (not a population run)
	fr, lr, _ := checked.Prepare("clean", "replay", "gno.land/r/tavern/ecoalld")
	as(poster, 1000000, func() { checked.PostReplay(cross(cur), "clean", "gno.land/r/tavern/ecoalld", fr, lr, "") })
	// claim 1: the population's founding run, honest
	f0, l0, _ := checked.Prepare("clean", "population", "")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f0, l0, "") })
	// claim 2: the next run, wrong in its last checkpoint; claim 3 built on it
	f1, _, s1 := checked.Prepare("clean", "population", "")
	bad := []byte(f1)
	if bad[2] == '0' {
		bad[2] = '1'
	} else {
		bad[2] = '0'
	}
	_, l1, _ := checked.Prepare("clean", "population", "")
	lv := strings.Split(l1, ",")
	b, _ := hex.DecodeString(string(bad))
	lv[len(lv)-1] = hex.EncodeToString(claimcheck.Leaf(len(lv)-1, b))
	l1bad := strings.Join(lv, ",")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", string(bad), l1bad, "TEST: deliberately wrong claim") })
	f2, l2, _ := checked.Prepare("clean", "population", "")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f2, l2, "") })

	println("open:", finalleaders.What(1))
	println("record while open:", record(cur, 1))

	// strike claim 2 at its last interval (the true state at checkpoint 39, the claimed leaf 40)
	st := strings.Split(s1, ",")
	lb := claimcheck.Hexes(l1bad)
	res := ""
	as(challenger, 0, func() {
		res = checked.Check(cross(cur), 2, 39, st[39], csv(claimcheck.Proof(lb, 39)), hex.EncodeToString(lb[40]), csv(claimcheck.Proof(lb, 40)))
	})
	println("challenge of claim 2:", res)

	testing.SkipHeights(checked.Window)
	println("after the window:")
	println("  replay:", record(cur, 0))
	println("  final:", record(cur, 1))
	println("  again:", record(cur, 1))
	println("  struck:", record(cur, 2))
	println("  void:", record(cur, 3))
	println("  no such claim:", record(cur, 9))
	println("count:", finalleaders.Count())
	println(finalleaders.Render(""))
}

// Output:
// open: claim 1 is open until block 457: it can still be struck, so it is not recorded yet
// record while open: panic: finalleaders: claim 1 is open until block 457: it can still be struck, so it is not recorded yet
// challenge of claim 2: struck
// after the window:
//   replay: panic: finalleaders: claim 0 is a replay of 1980, not a population run
//   final: clean world, generation 1000: Shubik (1980/shubik) leads with 14.87%, by claim 1 (Final)
//   again: panic: finalleaders: claim 1 is recorded already
//   struck: panic: finalleaders: claim 2 was struck at block 157: a challenge showed interval 39 wrong
//   void: panic: finalleaders: claim 3 is void: it is built on struck claim 2
//   no such claim: panic: claimcheck: no claim 9
// count: 1
// # Leaders, from Final claims only
//
// This realm reads the population claims of [checked/ecology](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology) (bonded, checked by [p/claimcheck](/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck)) through typed cross-realm calls, and records a world's leader only when the claim is **Final**: its 300-block window passed and nothing struck it. An Open claim waits; a Struck or Void one is refused. It was deployed from a second key of the builders, not the key that posts the claims. Anyone may call `Record(id)`.
//
// - clean world, generation 1000: Shubik (1980/shubik) leads with 14.87%, by claim 1 (Final); recorded at block 457
