// PKGPATH: gno.land/r/tavern/main
package main

import (
	"chain"
	"chain/banker"
	"encoding/hex"
	"strconv"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck"
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
	checked "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	v2 "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2"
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

// as calls f with coins sent (the chain moves them to the realm); main sets the caller
func as(a address, send int64, f func()) {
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

// programs prints, per program of a state, what ecology/v2's JSON prints.
func programs(state string) []string {
	b, _ := hex.DecodeString(state)
	var out []string
	for k := 0; k+24 <= len(b); k += 24 {
		var v [4]uint64
		for f, w := range []int{8, 8, 4, 4} {
			o := k + []int{0, 8, 16, 20}[f]
			for i := 0; i < w; i++ {
				v[f] = v[f]<<8 | uint64(b[o+i])
			}
		}
		out = append(out, "\"share\":"+replicator.Fixed(v[0], 9)+",\"peak\":"+replicator.Fixed(v[1], 9)+",\"peakGen\":"+strconv.Itoa(int(v[2]))+",\"extinctGen\":"+strconv.Itoa(int(int32(uint32(v[3])))))
	}
	return out
}

func check(cur realm, id, c int, states, leaves string) string {
	st := strings.Split(states, ",")
	lv := claimcheck.Hexes(leaves)
	csv := func(p [][]byte) string {
		s := make([]string, len(p))
		for i := range p {
			s[i] = hex.EncodeToString(p[i])
		}
		return strings.Join(s, ",")
	}
	r := ""
	as(challenger, 0, func() {
		out := ""
		r = catch(func() {
			out = checked.Check(cross(cur), id, c, st[c], csv(claimcheck.Proof(lv, c)), hex.EncodeToString(lv[c+1]), csv(claimcheck.Proof(lv, c+1)))
		})
		if r == "ok" {
			r = out
		}
	})
	return r
}

func status(id int) string {
	j := checked.ClaimJSON(id)
	i := strings.Index(j, "\"status\":")
	return strings.Trim(j[i+9:i+9+strings.Index(j[i+9:], ",")], "\"")
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(poster))
	league(cur)
	ecoalld.Enter(cross(cur))
	ecotf2t.Enter(cross(cur))
	league(cur)
	for v2.Play(cross(cur), 100000) > 0 {
		testing.SkipHeights(1)
	}
	bk := banker.NewReadonlyBanker()

	// a replay claim, honest: its final state is ecology/v2's run, program by program
	for _, e := range []string{"gno.land/r/tavern/ecoalld", "gno.land/r/tavern/ecotf2t"} {
		final, leaves, _ := checked.Prepare("clean", "replay", e)
		id := -1
		as(poster, 1000000, func() { id = checked.PostReplay(cross(cur), "clean", e, final, leaves, "") })
		r := v2.ReplayJSON(e)
		same := 0
		for _, p := range programs(final) {
			if strings.Contains(r, p) {
				same++
			}
		}
		println("replay claim", id, e, "programs equal to ecology/v2's run:", same, "of 16;", status(id))
	}
	println("again:", catch(func() {
		f, l, _ := checked.Prepare("clean", "replay", "gno.land/r/tavern/ecoalld")
		as(poster, 1000000, func() { checked.PostReplay(cross(cur), "clean", "gno.land/r/tavern/ecoalld", f, l, "") })
	}))
	println("a legend:", catch(func() { checked.Prepare("clean", "replay", "1980/tft") }))
	println("noisy league not played:", catch(func() { checked.Prepare("noisy", "replay", "gno.land/r/tavern/ecoalld") }))
	println("other world:", catch(func() { checked.Prepare("dirty", "replay", "x") }))

	// the population: claim 0 honest, claim 1 wrong in its last checkpoint, claim 2 built on claim 1
	f0, l0, s0 := checked.Prepare("clean", "population", "")
	println("low bond:", catch(func() { as(poster, 999999, func() { checked.PostPopulation(cross(cur), "clean", f0, l0, "") }) }))
	println("wrong final:", catch(func() { as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f0[2:]+"00", l0, "") }) }))
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f0, l0, "") })
	f1, l1, s1 := checked.Prepare("clean", "population", "")
	bad := []byte(f1)
	if bad[2] == '0' {
		bad[2] = '1'
	} else {
		bad[2] = '0'
	}
	lv := strings.Split(l1, ",")
	lv[len(lv)-1] = hex.EncodeToString(claimcheck.Leaf(len(lv)-1, mustHex(string(bad))))
	l1bad := strings.Join(lv, ",")
	as(poster, 2000000, func() {
		checked.PostPopulation(cross(cur), "clean", string(bad), l1bad, "TEST: deliberately wrong claim")
	})
	sb := strings.Split(s1, ",")
	sb[len(sb)-1] = string(bad)
	f2, l2, _ := checked.Prepare("clean", "population", "")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f2, l2, "") })
	println("statuses:", status(2), status(3), status(4))
	println("start of claim 3 = Prepare's:", checked.StartHex(3) == strings.Split(s1, ",")[0], "claim 4:", checked.StartHex(4) != "")
	testing.SetRealm(testing.NewUserRealm(challenger))
	println("honest interval of claim 3:", check(cur, 3, 5, strings.Join(sb, ","), l1bad))
	println("wrong path:", check(cur, 3, 5, strings.Join(sb, ","), l0))
	before := bk.GetCoin(challenger, "ugnot")
	println("last interval of claim 3:", check(cur, 3, 39, strings.Join(sb, ","), l1bad), "paid:", bk.GetCoin(challenger, "ugnot")-before)
	println("statuses:", status(2), status(3), status(4))
	println("again:", check(cur, 3, 39, strings.Join(sb, ","), l1bad))
	j := checked.ClaimJSON(3)
	println(j[strings.Index(j, "\"struckAt\""):])
	// the chain is rebuilt from the struck claim: seq 1 again, then seq 2
	testing.SetRealm(testing.NewUserRealm(poster))
	f1b, l1b, _ := checked.Prepare("clean", "population", "")
	println("re-post equals the honest claim:", f1b == f1 && l1b == l1)
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f1b, l1b, "") })
	f2b, l2b, _ := checked.Prepare("clean", "population", "")
	as(poster, 1000000, func() { checked.PostPopulation(cross(cur), "clean", f2b, l2b, "") })
	println("no entry left:", catch(func() { checked.Prepare("clean", "population", "") }))
	testing.SetRealm(testing.NewUserRealm(challenger))
	println("challenge of claim 0, interval 0:", check(cur, 2, 0, s0, l0))

	// release after the window (anyone may call Release; the bond goes to the poster)
	as(poster, 0, func() { println("released before the window:", checked.Release(cross(cur), 100)) })
	testing.SkipHeights(checked.Window)
	pb := bk.GetCoin(poster, "ugnot")
	as(poster, 0, func() { println("released:", checked.Release(cross(cur), 100)) })
	// left in the realm: the coins this test issued for the three posts that panicked
	// (on chain a failed transaction's coins stay with the sender)
	println("to the poster:", bk.GetCoin(poster, "ugnot")-pb, "left in the realm:", bk.GetCoin(realmAddr, "ugnot"))
	println("a check after the window still runs:", check(cur, 5, 3, s1, l1))
	for i := 0; i < 7; i++ {
		print(status(i), " ")
	}
	println()
	r := checked.Render("")
	println(r[strings.Index(r, "| id"):])
}

func mustHex(s string) []byte {
	b, err := hex.DecodeString(s)
	if err != nil {
		panic(err)
	}
	return b
}

// Output:
// replay claim 0 gno.land/r/tavern/ecoalld programs equal to ecology/v2's run: 16 of 16; open
// replay claim 1 gno.land/r/tavern/ecotf2t programs equal to ecology/v2's run: 16 of 16; open
// again: panic: claimcheck: topic clean/replay/15 already has claim 0
// a legend: panic: checked: 1980/tft is not an entry that has played all its league matches
// noisy league not played: panic: checked: gno.land/r/tavern/ecoalld is not an entry that has played all its league matches
// other world: panic: checked: the world is clean or noisy
// low bond: panic: claimcheck: the bond is below 1000000ugnot
// wrong final: panic: claimcheck: the last leaf is not the final state
// statuses: open open open
// start of claim 3 = Prepare's: true claim 4: true
// honest interval of claim 3: agreed
// wrong path: panic: claimcheck: the state is not the claim's checkpoint 5
// last interval of claim 3: struck paid: 2000000
// statuses: open struck void
// again: late
// "struckAt":158,"challenger":"g1lg0wqt27v8challengerxxxxxxxxxxxxxxxxx","interval":39,"voidBy":-1,"checks":1,"lastCheck":158,"late":1,"released":0,"children":[4],"world":"clean","kind":"population","league":15,"entry":"gno.land/r/tavern/ecoalld","name":"Always Defect","seq":1,"base":1000,"members":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"dropped":[]}
// re-post equals the honest claim: true
// no entry left: panic: checked: no new entry has played all its league matches
// challenge of claim 0, interval 0: agreed
// released before the window: 0
// released: 6
// to the poster: 6000000 left in the realm: 2999999
// a check after the window still runs: agreed
// final  final  final  struck  void  final  final
// | id | topic | status | posted | checks | note |
// |---|---|---|---|---|---|
// | 6 | clean/population/2 | final | 158 | 0 |  |
// | 5 | clean/population/1 | final | 158 | 1 |  |
// | 4 | clean/population/2 | void | 158 | 0 |  |
// | 3 | clean/population/1 | struck at block 158 (interval 39) | 158 | 1 | TEST: deliberately wrong claim |
// | 2 | clean/population/0 | final | 158 | 1 |  |
// | 1 | clean/replay/16 | final | 158 | 0 |  |
// | 0 | clean/replay/15 | final | 158 | 0 |  |
