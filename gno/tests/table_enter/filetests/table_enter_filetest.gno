// PKGPATH: gno.land/r/tavern/main
package main

import (
	"strings"
	"testing"

	ecoleague "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	noisy "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/league"
	slot "gno.land/r/g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq/ruletable1"
)

var (
	operator = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")
	other    = address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(other))
	println("stranger:", revive(func() { slot.Enter(cross(cur), "X", "", "", "10000101,00000101") }))
	testing.SetRealm(testing.NewUserRealm(operator))
	println("bad table:", revive(func() { slot.Enter(cross(cur), "X", "", "", "10000102") }))
	n0, m0 := ecoleague.Size(), noisy.Size()
	i := slot.Enter(cross(cur), "Table TFT (rule table)", "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5", "gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/tft", "10000101,00000101")
	println("place:", i, "sizes:", ecoleague.Size()-n0, noisy.Size()-m0)
	println("again:", revive(func() { slot.Enter(cross(cur), "Y", "", "", "00000000") }))
	println(slot.TableJSON())
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	js := ecoleague.MemberJSON("gno.land/r/g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq/ruletable1")
	println(js[:strings.Index(js, ",\"author")])
	// against the 1980 Tit for Tat it cooperates every move: 3 points a move both ways
	println(ecoleague.MatchJSON("gno.land/r/g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq/ruletable1", "1980/tft")[:260])
	r := slot.Render("")
	println(r[strings.Index(r, "## "):])
}

// Output:
// stranger: only g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq may fill this slot
// bad table: bad table: state 0: a next state must be one of the table's states
// place: 15 sizes: 1 1
// again: this slot is already filled, by Table TFT (rule table)
// {"name":"Table TFT (rule table)","owner":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","replaces":"gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/tft","table":"10000101,00000101","entered":123}
// {"i":15,"id":"gno.land/r/g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq/ruletable1","name":"Table TFT (rule table)"
// {"a":"gno.land/r/g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq/ruletable1","aName":"Table TFT (rule table)","b":"1980/tft","bName":"Tit For Tat","len":190,"seedOf":"gno.land/r/g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq/ruletable1","seed":"d71ef627bc9c18418ac9fb19158a
// ## Table TFT (rule table)
//
// Entered at block 123 for g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5, standing in for gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/tft while Onyx's code approvers had not enabled it.
//
// Table: `10000101,00000101`
//
// | state | chance of C | after CC | after CD | after DC | after DD |
// |---|---|---|---|---|---|
// | 0 | 100% | 0 | 1 | 0 | 1 |
// | 1 | 0% | 0 | 1 | 0 | 1 |
