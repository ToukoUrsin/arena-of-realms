// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/copycat"
)

func main(cur realm) {
	testing.SetHeight(4242)
	println(copycat.Enter(cross(cur)))
	println(arena.EntrantJSON("gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/copycat"))
	e := arena.Entrants()[0]
	println(e.Name, e.Path, e.Author, e.Height, e.Legend)
}

// Output:
// 0
// {"name":"Copycat","path":"gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/copycat","author":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","height":4242,"legend":0,"challenged":false}
// Copycat gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/copycat g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5 4242 0

// Gas:
// 3503837

// Storage:
// gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena: 2342
// gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/copycat: 12
// gno.land/r/tavern/main: 0
