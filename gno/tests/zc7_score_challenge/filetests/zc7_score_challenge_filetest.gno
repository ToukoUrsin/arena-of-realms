// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g12fsykjw2js9atxnq4tdn87xk0w07sz3rvpvssr/cheatscore"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	cheatscore.Enter(cross(cur))
	println(arena.Challenge(cross(cur), "gno.land/r/g12fsykjw2js9atxnq4tdn87xk0w07sz3rvpvssr/cheatscore"))
}

// Error:
// cannot directly modify readonly tainted object (use a method or crossing function): e<VPBlock(2,0)>.Score

// Gas:
// 14487450
