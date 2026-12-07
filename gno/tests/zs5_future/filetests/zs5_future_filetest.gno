// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future"
	"gno.land/r/tavern/sa"
	"gno.land/r/tavern/sb"
	"gno.land/r/tavern/setup"
)

const (
	A = "gno.land/r/tavern/sa"
	B = "gno.land/r/tavern/sb"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	sa.Enter(cross(cur))
	sb.Enter(cross(cur))
	println(future.Waiting())
	arena.Challenge(cross(cur), A)
	println(future.Waiting())
	println(future.Start(cross(cur)))
	println(future.Step(cross(cur), 100))
	println(future.Step(cross(cur), 1000))
	println(future.RoundJSON(0))
	println(future.Match(A, "1980/tft", 1))
	println(future.Match("1980/tft", A, 1))
	println(future.Waiting())
	arena.Challenge(cross(cur), B)
	println(future.Waiting())
	println(future.Start(cross(cur)))
	println(future.Step(cross(cur), 1000))
	println(future.Match(A, B, 2))
	println(future.PayJSON(1), len(future.PayJSON(0)) > 100)
	println(future.Render(""))
}

// Output:
// 15
// 16
// 136
// 36
// 0
// {"round":1,"rounds":1,"seed":"874ead74358e5893","minLen":100,"maxLen":199,"startHeight":123,"doneHeight":123,"played":136,"total":136,"done":true,"field":[{"id":"1980/grofman","name":"Grofman","author":"","place":1,"score":6922,"moves":2519,"games":16,"out":false},{"id":"gno.land/r/tavern/sa","name":"Two Tats","author":"tavern","place":2,"score":6342,"moves":2384,"games":16,"out":false},{"id":"1980/steinrapoport","name":"Stein and Rapoport","author":"","place":3,"score":6252,"moves":2351,"games":16,"out":false},{"id":"1980/tft","name":"Tit For Tat","author":"","place":4,"score":6656,"moves":2522,"games":16,"out":false},{"id":"1980/shubik","name":"Shubik","author":"","place":5,"score":6450,"moves":2481,"games":16,"out":false},{"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","author":"","place":6,"score":6232,"moves":2413,"games":16,"out":false},{"id":"1980/grudger","name":"Grudger (Friedman)","author":"","place":7,"score":6190,"moves":2467,"games":16,"out":false},{"id":"1980/nydegger","name":"Nydegger","author":"","place":8,"score":5855,"moves":2346,"games":16,"out":false},{"id":"1980/davis","name":"Davis","author":"","place":9,"score":5912,"moves":2382,"games":16,"out":false},{"id":"1980/downing","name":"Downing","author":"","place":10,"score":5555,"moves":2355,"games":16,"out":false},{"id":"1980/graaskamp","name":"Graaskamp","author":"","place":11,"score":5394,"moves":2304,"games":16,"out":false},{"id":"1980/feld","name":"Feld","author":"","place":12,"score":5047,"moves":2329,"games":16,"out":false},{"id":"1980/tullock","name":"Tullock","author":"","place":13,"score":4536,"moves":2262,"games":16,"out":false},{"id":"1980/joss","name":"Joss","author":"","place":14,"score":4853,"moves":2554,"games":16,"out":false},{"id":"1980/random","name":"Random","author":"","place":15,"score":4552,"moves":2568,"games":16,"out":false},{"id":"1980/anonymous","name":"Anonymous","author":"","place":16,"score":4331,"moves":2452,"games":16,"out":false}]}
// {"round":1,"len":101,"a":"gno.land/r/tavern/sa","aName":"Two Tats","b":"1980/tft","bName":"Tit For Tat","aScore":303,"bScore":303,"aMoves":"CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC","bMoves":"CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC"}
// {"round":1,"len":101,"a":"1980/tft","aName":"Tit For Tat","b":"gno.land/r/tavern/sa","bName":"Two Tats","aScore":303,"bScore":303,"aMoves":"CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC","bMoves":"CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC"}
// 0
// 1
// 153
// 0
// {"round":2,"len":180,"a":"gno.land/r/tavern/sa","aName":"Two Tats","b":"gno.land/r/tavern/sb","bName":"Always Defect","aScore":178,"bScore":188,"aMoves":"CCDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD","bMoves":"DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"}
// null true
// # The open round, with an unknown end
//
// Every match of the [second realm](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second) lasts exactly 200 moves, so a program that counts moves can betray on the last ones and never be paid back (Stein and Rapoport, a 1980 program, defects on the last two). Axelrod's own second tournament (1980) ended each match at a random move for that reason. Here every match ends at a move between 100 and 199, each equally likely, drawn from the seed of the block that starts the round, after the field is closed. The moves are the second realm's own (its free `Match` query); only the moves up to the end count. Places go by points per move.
//
// The field is the second realm's: the 15 programs of 1980 and every entrant that has finished its arena challenge. Anyone may `Start` a round when there are new entrants and play it with `Step`.
//
// ## Round 2
//
// 17 programs, 153 matches, blocks 123 to 123, seed 874eae74358e5a46.
//
// | Place | Program | Entered by | Points per 200 moves |
// |---:|---|---|---:|
// | 1 | Grofman | 1980 | 532.6 |
// | 2 | Stein and Rapoport | 1980 | 520.2 |
// | 3 | Two Tats | [tavern](/r/tavern/sa) | 515.2 |
// | 4 | Shubik | 1980 | 506.5 |
// | 5 | Tit For Tat | 1980 | 506.2 |
// | 6 | Tideman and Chieruzzi | 1980 | 495.6 |
// | 7 | Grudger (Friedman) | 1980 | 494.8 |
// | 8 | Nydegger | 1980 | 480.5 |
// | 9 | Davis | 1980 | 470.6 |
// | 10 | Graaskamp | 1980 | 445.3 |
// | 11 | Downing | 1980 | 430.1 |
// | 12 | Feld | 1980 | 393.7 |
// | 13 | Tullock | 1980 | 389.2 |
// | 14 | Joss | 1980 | 377.9 |
// | 15 | Always Defect | [tavern](/r/tavern/sb) | 354.4 |
// | 16 | Random | 1980 | 350.6 |
// | 17 | Anonymous | 1980 | 350.2 |
//
// 0 new program(s) waiting for the next round.
