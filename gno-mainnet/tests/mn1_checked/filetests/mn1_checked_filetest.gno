// PKGPATH: gno.land/r/tavern/main
package main

import (
	"chain"
	"chain/banker"
	"encoding/hex"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck"
	checked "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/tavern/ecoalld"
	"gno.land/r/tavern/ecotf2t"
)

var (
	poster     = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")
	challenger = address("g1lg0wqt27v8challengerxxxxxxxxxxxxxxxxx")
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

func status(id int) string {
	j := checked.ClaimJSON(id)
	i := strings.Index(j, "\"status\":")
	return strings.Trim(j[i+9:i+9+strings.Index(j[i+9:], ",")], "\"")
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(poster))
	league(cur)
	println("league founded:", ecoleague.Done(), "members")
	println("the noisy world:", catch(func() { checked.Prepare("noisy", "population", "") }))
	println("old open field:", catch(func() { ecoleague.Forecast("gno.land/r/someone/elsewhere") }))

	// claim 0: the founding run, honest
	f0, l0, s0 := checked.Prepare("clean", "population", "")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f0, l0, "") })
	println("claim 0:", status(0), "start is the founding state:", checked.StartHex(0) == strings.Split(s0, ",")[0])

	// two entries; claim 1 is wrong in its last checkpoint, claim 2 is built on it
	ecotf2t.Enter(cross(cur))
	ecoalld.Enter(cross(cur))
	testing.SetRealm(testing.NewUserRealm(poster))
	league(cur)
	f1, l1, s1 := checked.Prepare("clean", "population", "")
	bad := []byte(f1)
	if bad[2] == '0' {
		bad[2] = '1'
	} else {
		bad[2] = '0'
	}
	lv := strings.Split(l1, ",")
	b, _ := hex.DecodeString(string(bad))
	lv[len(lv)-1] = hex.EncodeToString(claimcheck.Leaf(len(lv)-1, b))
	l1bad := strings.Join(lv, ",")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", string(bad), l1bad, "TEST: deliberately wrong claim") })
	f2, l2, _ := checked.Prepare("clean", "population", "")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f2, l2, "") })
	println("statuses:", status(0), status(1), status(2))

	st := strings.Split(s1, ",")
	lb := claimcheck.Hexes(l1bad)
	bk := banker.NewReadonlyBanker()
	before := bk.GetCoin(challenger, "ugnot")
	res := ""
	as(challenger, 0, func() {
		res = checked.Check(cross(cur), 1, 39, st[39], csv(claimcheck.Proof(lb, 39)), hex.EncodeToString(lb[40]), csv(claimcheck.Proof(lb, 40)))
	})
	println("challenge of claim 1, interval 39:", res, "paid:", bk.GetCoin(challenger, "ugnot")-before)
	println("statuses:", status(0), status(1), status(2))
	j := checked.ClaimJSON(1)
	println("claim 1 struck by:", j[strings.Index(j, "\"challenger\""):strings.Index(j, "\"interval\"")], "main realm got:", bk.GetCoin(chain.PackageAddress("gno.land/r/tavern/main"), "ugnot"))

	testing.SkipHeights(checked.Window)
	pb := bk.GetCoin(poster, "ugnot")
	as(poster, 0, func() { println("released:", checked.Release(cross(cur), 100)) })
	println("returned to the poster:", bk.GetCoin(poster, "ugnot")-pb)
	println("statuses after the window:", status(0), status(1), status(2))
}

// Output:
// league founded: 15 members
// the noisy world: panic: checked: this build has one world, clean (the noisy world runs on Onyx only)
// old open field: panic: not entered in this league: gno.land/r/someone/elsewhere
// claim 0: open start is the founding state: true
// statuses: open open open
// challenge of claim 1, interval 39: struck paid: 0
// statuses: open struck void
// claim 1 struck by: "challenger":"g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq", main realm got: 0
// released: 2
// returned to the poster: 2000000
// statuses after the window: final struck void
