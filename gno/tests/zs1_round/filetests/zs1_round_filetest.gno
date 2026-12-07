// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second"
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
	println(second.Waiting())
	arena.Challenge(cross(cur), A)
	arena.Challenge(cross(cur), B)
	println(second.Waiting())
	println(second.Start(cross(cur)))
	println(second.Step(cross(cur), 100))
	println(second.Step(cross(cur), 1000))
	println(second.RoundJSON(0))
	println(second.Match(A, B, 1))
	println(second.Match(B, A, 1))
	println(second.Match("1980/tft", A, 0))
	println(second.Waiting())
	println(second.Render(""))
	println(len(second.PayJSON(0)), second.PayJSON(2), second.RoundJSON(5))
}

// Output:
// 0
// 2
// 153
// 53
// 0
// {"round":1,"rounds":1,"seed":"4aba73fe8984fed3","startHeight":123,"doneHeight":123,"played":153,"total":153,"done":true,"field":[{"id":"1980/steinrapoport","name":"Stein and Rapoport","author":"","place":1,"score":8705,"games":17,"out":false},{"id":"gno.land/r/tavern/sa","name":"Two Tats","author":"tavern","place":2,"score":8693,"games":17,"out":false},{"id":"1980/shubik","name":"Shubik","author":"","place":3,"score":8420,"games":17,"out":false},{"id":"1980/tft","name":"Tit For Tat","author":"","place":4,"score":8395,"games":17,"out":false},{"id":"1980/grofman","name":"Grofman","author":"","place":5,"score":8378,"games":17,"out":false},{"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","author":"","place":6,"score":8364,"games":17,"out":false},{"id":"1980/grudger","name":"Grudger (Friedman)","author":"","place":7,"score":8176,"games":17,"out":false},{"id":"1980/nydegger","name":"Nydegger","author":"","place":8,"score":8101,"games":17,"out":false},{"id":"1980/davis","name":"Davis","author":"","place":9,"score":8094,"games":17,"out":false},{"id":"1980/graaskamp","name":"Graaskamp","author":"","place":10,"score":7480,"games":17,"out":false},{"id":"1980/downing","name":"Downing","author":"","place":11,"score":7392,"games":17,"out":false},{"id":"1980/feld","name":"Feld","author":"","place":12,"score":6343,"games":17,"out":false},{"id":"gno.land/r/tavern/sb","name":"Always Defect","author":"tavern","place":13,"score":6224,"games":17,"out":false},{"id":"1980/tullock","name":"Tullock","author":"","place":14,"score":6205,"games":17,"out":false},{"id":"1980/joss","name":"Joss","author":"","place":15,"score":5998,"games":17,"out":false},{"id":"1980/random","name":"Random","author":"","place":16,"score":5887,"games":17,"out":false},{"id":"1980/anonymous","name":"Anonymous","author":"","place":17,"score":5680,"games":17,"out":false}]}
// {"round":1,"a":"gno.land/r/tavern/sa","aName":"Two Tats","b":"gno.land/r/tavern/sb","bName":"Always Defect","aScore":198,"bScore":208,"aMoves":"CCDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD","bMoves":"DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"}
// {"round":1,"a":"gno.land/r/tavern/sb","aName":"Always Defect","b":"gno.land/r/tavern/sa","bName":"Two Tats","aScore":208,"bScore":198,"aMoves":"DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD","bMoves":"CCDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"}
// {"round":0,"a":"1980/tft","aName":"Tit For Tat","b":"gno.land/r/tavern/sa","bName":"Two Tats","aScore":600,"bScore":600,"aMoves":"CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC","bMoves":"CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC"}
// 0
// # The open round
//
// In 1980 Axelrod ran a second tournament: 62 entrants who had read the results of the first. Here every entrant plays every other entrant and the 15 programs of 1980, one 200-move match per pair, on chain. A strategy realm joins by calling this realm's `Enter` from its own `Enter` (the web app's realms do), and plays from the first round after its arena challenge. Anyone may `Start` a round when there are new entrants and play it with `Step`; the seed is fixed by the block that starts it.
//
// ## Round 1
//
// 17 programs, 153 matches, blocks 123 to 123, seed 4aba73fe8984fed3.
//
// | Place | Program | Entered by | Points per match |
// |---:|---|---|---:|
// | 1 | Stein and Rapoport | 1980 | 512.1 |
// | 2 | Two Tats | [tavern](/r/tavern/sa) | 511.4 |
// | 3 | Shubik | 1980 | 495.3 |
// | 4 | Tit For Tat | 1980 | 493.8 |
// | 5 | Grofman | 1980 | 492.8 |
// | 6 | Tideman and Chieruzzi | 1980 | 492.0 |
// | 7 | Grudger (Friedman) | 1980 | 480.9 |
// | 8 | Nydegger | 1980 | 476.5 |
// | 9 | Davis | 1980 | 476.1 |
// | 10 | Graaskamp | 1980 | 440.0 |
// | 11 | Downing | 1980 | 434.8 |
// | 12 | Feld | 1980 | 373.1 |
// | 13 | Always Defect | [tavern](/r/tavern/sb) | 366.1 |
// | 14 | Tullock | 1980 | 365.0 |
// | 15 | Joss | 1980 | 352.8 |
// | 16 | Random | 1980 | 346.3 |
// | 17 | Anonymous | 1980 | 334.1 |
//
// 0 new entrant(s) waiting for the next round.
//
// 1486 null null
