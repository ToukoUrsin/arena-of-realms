// PKGPATH: gno.land/r/tavern/main
package main

import (
	"chain"
	"chain/banker"
	"crypto/sha256"
	"encoding/hex"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain"
)

var (
	poster     = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")
	challenger = address("g1lg0wqt27v8challengerxxxxxxxxxxxxxxxxx")
	realmAddr  = chain.PackageAddress("gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/hashchain")
)

// run hashes 1,000 times from sha256(seed), going wrong at step bad (0: never),
// and returns the checkpoint states and leaves (every 100 hashes).
func run(seed string, bad int) ([]string, string) {
	h := sha256.Sum256([]byte(seed))
	s := h[:]
	states := []string{hex.EncodeToString(s)}
	leaves := []string{hex.EncodeToString(claimcheck.Leaf(0, s))}
	for i := 1; i <= 1000; i++ {
		x := sha256.Sum256(s)
		s = x[:]
		if i == bad {
			s[0] ^= 1
		}
		if i%100 == 0 {
			states = append(states, hex.EncodeToString(s))
			leaves = append(leaves, hex.EncodeToString(claimcheck.Leaf(i/100, s)))
		}
	}
	return states, strings.Join(leaves, ",")
}

func path(leaves string, c int) string {
	p := claimcheck.Proof(claimcheck.Hexes(leaves), c)
	out := make([]string, len(p))
	for i := range p {
		out[i] = hex.EncodeToString(p[i])
	}
	return strings.Join(out, ",")
}

func check(cur realm, id, c int, states []string, leaves string) string {
	return hashchain.Check(cross(cur), id, c, states[c], path(leaves, c), strings.Split(leaves, ",")[c+1], path(leaves, c+1))
}

func main(cur realm) {
	bk := banker.NewReadonlyBanker()
	testing.SetRealm(testing.NewUserRealm(poster))
	good, gl := run("tavern", 0)
	bad, bl := run("arena", 457) // hash 457 is wrong: interval 4
	testing.IssueCoins(realmAddr, chain.Coins{{Denom: "ugnot", Amount: 200000}})
	testing.SetOriginSend(chain.Coins{{Denom: "ugnot", Amount: 100000}})
	g := hashchain.Post(cross(cur), "tavern", 1000, 100, good[10], gl)
	w := hashchain.Post(cross(cur), "arena", 1000, 100, bad[10], bl)
	println("same seed while open:", revive(func() { hashchain.Post(cross(cur), "tavern", 1000, 100, good[10], gl) }))
	println("wrong start:", revive(func() { hashchain.Post(cross(cur), "tavern3", 1000, 100, good[10], gl) }))
	testing.SetRealm(testing.NewUserRealm(challenger))
	for c := 0; c < 10; c++ {
		print(check(cur, g, c, good, gl), " ")
	}
	println()
	for c := 0; c < 4; c++ {
		print(check(cur, w, c, bad, bl), " ")
	}
	println()
	println("interval 4 of the wrong claim:", check(cur, w, 4, bad, bl), "challenger got:", bk.GetCoin(challenger, "ugnot"))
	testing.SkipHeights(hashchain.Window)
	hashchain.Release(cross(cur), g)
	println("poster got back:", bk.GetCoin(poster, "ugnot"), "realm keeps:", bk.GetCoin(realmAddr, "ugnot"))
	println(hashchain.ClaimJSON(w))
	println(hashchain.Render(""))
}

// Output:
// same seed while open: claimcheck: topic sha256/34a7065a2e12eb81 already has claim 0
// wrong start: claimcheck: leaf 0 is not the start state
// agreed  agreed  agreed  agreed  agreed  agreed  agreed  agreed  agreed  agreed
// agreed  agreed  agreed  agreed
// interval 4 of the wrong claim: struck challenger got: 100000
// poster got back: 100000 realm keeps: 0
// {"id":1,"topic":"sha256/572e31f55b6ac1b1","note":"","status":"struck","poster":"g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq","bond":100000,"posted":123,"until":423,"steps":1000,"every":100,"points":11,"start":"ff3ef74747b39fa6472e7d76ead164016afcff36949e0270c64ce73895ebd67a","root":"7594b9d03a58c43ad824ea5dc0bdad7f1edf2569cfe387c41ce4803e9c33c445","final":"4b8dab2e2716827e715449ab4b3bd8b65a61497c296e7be3eb43e39b7e772ce6","parent":-1,"struckAt":123,"challenger":"g1lg0wqt27v8challengerxxxxxxxxxxxxxxxxx","interval":4,"voidBy":-1,"checks":4,"lastCheck":123,"late":0,"released":0,"children":[]}
// # Hash chains
//
// Claims about iterated sha256, checked by claimcheck on challenge: 2 so far. See ClaimJSON(id).
