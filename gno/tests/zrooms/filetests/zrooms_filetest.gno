// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms"
)

var teacher = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(teacher))
	id := rooms.Create(cross(cur), "ECON 101 week 5")
	println(id)
	println(rooms.Join(cross(cur), id, "gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good"))
	println(rooms.JoinMany(cross(cur), id, "gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good, gno.land/r/g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/two\ngno.land/r/g1cccccccccccccccccccccccccccccccccccccc/three"))
	println(rooms.RoomJSON(id))
	println(rooms.RoomsJSON())
}

// Output:
// econ-101-week-5-1
// 1
// 3
// {"id":"econ-101-week-5-1","name":"ECON 101 week 5","creator":"g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq","height":123,"entries":["gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good","gno.land/r/g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/two","gno.land/r/g1cccccccccccccccccccccccccccccccccccccc/three"]}
// [{"id":"econ-101-week-5-1","name":"ECON 101 week 5","entries":3}]
