// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/rewriter"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	rewriter.Enter(cross(cur))
	println(arena.Challenge(cross(cur), "gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/rewriter"))
}

// Error:
// cannot directly modify readonly tainted object (use a method or crossing function): mine<VPBlock(2,0)>[n<VPBlock(1,0)> - (const (1 int))]

// Gas:
// 14608510
