// PKGPATH: gno.land/r/tavern/main
package main

import (
	"chain"
	"encoding/hex"
	"strconv"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck"
	claims "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/claims"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/league"
	noisy "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/noisy"
	"gno.land/r/tavern/s2a"
	"gno.land/r/tavern/s2b"
)

var (
	poster     = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")
	challenger = address("g1lg0wqt27v8challengerxxxxxxxxxxxxxxxxx")
	realmAddr  = chain.PackageAddress("gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/season2/claims")
)

func play(cur realm) {
	for league.Left() > 0 {
		league.Play(cross(cur), 300)
		testing.SkipHeights(1)
	}
	for noisy.Left() > 0 {
		noisy.Play(cross(cur), 300)
		testing.SkipHeights(1)
	}
}

func as(send int64, f func()) {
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
	as(0, func() {
		out := ""
		r = catch(func() {
			out = claims.Check(cross(cur), id, c, st[c], csv(claimcheck.Proof(lv, c)), hex.EncodeToString(lv[c+1]), csv(claimcheck.Proof(lv, c+1)))
		})
		if r == "ok" {
			r = out
		}
	})
	return r
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(poster))
	println("enter as a user:", catch(func() { league.Enter(cross(cur), nil) }))
	play(cur)
	println("the 1980 programs joined:", league.Done(), noisy.Done(), "field", len(league.Live()), len(noisy.Live()))
	println("no entry yet:", catch(func() { claims.Prepare("clean", "replay", "gno.land/r/tavern/s2a") }))
	s2a.Enter(cross(cur))
	s2b.Enter(cross(cur))
	println("enter twice:", catch(func() { s2a.Enter(cross(cur)) }))
	play(cur)
	a, b := league.Index("gno.land/r/tavern/s2a"), league.Index("gno.land/r/tavern/s2b")
	pa, na := league.Pair(a, b)
	pb, nb := league.Pair(b, a)
	println("s2a vs s2b, clean:", pa, pb, na == nb, "noisy games moves:", func() int { _, n := noisy.Pair(a, b); return n }() > 4*league.MinLen)
	println("match replays agree:", strings.Contains(league.MatchJSON("gno.land/r/tavern/s2a", "gno.land/r/tavern/s2b"), "\"agrees\":true"), strings.Contains(noisy.MatchJSON("gno.land/r/tavern/s2b", "1980/tft"), "\"agrees\":true"))

	for _, w := range []string{"clean", "noisy"} {
		f0, l0, s0 := claims.Prepare(w, "population", "")
		id0 := -1
		as(1000000, func() { id0 = claims.PostPopulation(cross(cur), w, f0, l0, "") })
		f1, l1, s1 := claims.Prepare(w, "population", "")
		id1 := -1
		as(1000000, func() { id1 = claims.PostPopulation(cross(cur), w, f1, l1, "") })
		println(w, "start of claim 1 = its first checkpoint:", claims.StartHex(id1) == strings.Split(s1, ",")[0], strings.Contains(claims.ClaimJSON(id1), "\"members\":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]"))
		println(w, "check claim 0 interval 7:", check(cur, id0, 7, s0, l0), "claim 1 interval 39:", check(cur, id1, 39, s1, l1))
		fr, lr, sr := claims.Prepare(w, "replay", "gno.land/r/tavern/s2b")
		idr := -1
		as(1000000, func() { idr = claims.PostReplay(cross(cur), w, "gno.land/r/tavern/s2b", fr, lr, "") })
		println(w, "replay claim", idr, "check interval 3:", check(cur, idr, 3, sr, lr))
		f2, l2, _ := claims.Prepare(w, "population", "")
		id2 := -1
		as(1000000, func() { id2 = claims.PostPopulation(cross(cur), w, f2, l2, "") })
		println(w, "claim", id2, "admits s2b:", strings.Contains(claims.ClaimJSON(id2), "\"entry\":\"gno.land/r/tavern/s2b\""))
		println(w, "no next entry:", catch(func() { claims.Prepare(w, "population", "") }))
	}
	println(strings.Contains(claims.Render(""), "Season 2"), strings.Contains(league.Render(""), "season 2"), strings.Contains(noisy.Render("m/gno.land/r/tavern/s2a"), "in the field"))
	println("league size", strconv.Itoa(league.Size()))
}

// Output:
// enter as a user: panic: enter from your strategy realm: call its Enter function
// the 1980 programs joined: 15 15 field 15 15
// no entry yet: panic: claims: gno.land/r/tavern/s2a is not an entry that has played all its league matches
// enter twice: panic: already entered: gno.land/r/tavern/s2a
// s2a vs s2b, clean: 133 143 true noisy games moves: true
// match replays agree: true true
// clean start of claim 1 = its first checkpoint: true true
// clean check claim 0 interval 7: agreed claim 1 interval 39: agreed
// clean replay claim 2 check interval 3: agreed
// clean claim 3 admits s2b: true
// clean no next entry: panic: claims: no new entry has played all its league matches
// noisy start of claim 1 = its first checkpoint: true true
// noisy check claim 0 interval 7: agreed claim 1 interval 39: agreed
// noisy replay claim 6 check interval 3: agreed
// noisy claim 7 admits s2b: true
// noisy no next entry: panic: claims: no new entry has played all its league matches
// true true true
// league size 17
