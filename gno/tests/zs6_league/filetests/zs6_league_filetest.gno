// PKGPATH: gno.land/r/tavern/main
package main

import (
	"strings"
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future"
	league "gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/openleague"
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
	arena.Challenge(cross(cur), A)
	println(future.Start(cross(cur)))
	println(future.Step(cross(cur), 1000))
	println(league.Import(cross(cur)))
	println(league.Pending())
	println(league.Play(cross(cur), 10))
	arena.Challenge(cross(cur), B)
	println(league.Pending())
	println(league.Play(cross(cur), 5))
	println(league.LeagueJSON())
	println(league.Play(cross(cur), 100))
	println(league.Pending())
	lm, fm := league.Match(A, "1980/tft"), future.Match(A, "1980/tft", 1)
	println(lm[strings.Index(lm, "\"a\":"):] == fm[strings.Index(fm, "\"a\":"):], lm[1:10] == fm[11:20], lm[1:10])
	println(league.Match(B, A))
	println(league.LeagueJSON())
	println(len(league.PayJSON()) > 100)
	println(league.Render(""))
}

// Output:
// 136
// 0
// 16
// 0
// 0
// 1
// 12
// {"programs":16,"matches":141,"minLen":100,"maxLen":199,"height":123,"joining":{"id":"gno.land/r/tavern/sb","name":"Always Defect","left":12},"field":[{"id":"1980/grofman","name":"Grofman","author":"","place":1,"score":6922,"moves":2519,"games":16,"height":123,"out":false},{"id":"gno.land/r/tavern/sa","name":"Two Tats","author":"tavern","place":2,"score":6342,"moves":2384,"games":16,"height":123,"out":false},{"id":"1980/steinrapoport","name":"Stein and Rapoport","author":"","place":3,"score":6252,"moves":2351,"games":16,"height":123,"out":false},{"id":"1980/tft","name":"Tit For Tat","author":"","place":4,"score":6656,"moves":2522,"games":16,"height":123,"out":false},{"id":"1980/shubik","name":"Shubik","author":"","place":5,"score":6450,"moves":2481,"games":16,"height":123,"out":false},{"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","author":"","place":6,"score":6232,"moves":2413,"games":16,"height":123,"out":false},{"id":"1980/grudger","name":"Grudger (Friedman)","author":"","place":7,"score":6190,"moves":2467,"games":16,"height":123,"out":false},{"id":"1980/nydegger","name":"Nydegger","author":"","place":8,"score":5855,"moves":2346,"games":16,"height":123,"out":false},{"id":"1980/davis","name":"Davis","author":"","place":9,"score":5912,"moves":2382,"games":16,"height":123,"out":false},{"id":"1980/downing","name":"Downing","author":"","place":10,"score":5555,"moves":2355,"games":16,"height":123,"out":false},{"id":"1980/graaskamp","name":"Graaskamp","author":"","place":11,"score":5394,"moves":2304,"games":16,"height":123,"out":false},{"id":"1980/feld","name":"Feld","author":"","place":12,"score":5047,"moves":2329,"games":16,"height":123,"out":false},{"id":"1980/tullock","name":"Tullock","author":"","place":13,"score":4536,"moves":2262,"games":16,"height":123,"out":false},{"id":"1980/joss","name":"Joss","author":"","place":14,"score":4853,"moves":2554,"games":16,"height":123,"out":false},{"id":"1980/random","name":"Random","author":"","place":15,"score":4552,"moves":2568,"games":16,"height":123,"out":false},{"id":"1980/anonymous","name":"Anonymous","author":"","place":16,"score":4331,"moves":2452,"games":16,"height":123,"out":false}]}
// 0
// 0
// true true "len":101
// {"len":117,"height":123,"a":"gno.land/r/tavern/sb","aName":"Always Defect","b":"gno.land/r/tavern/sa","bName":"Two Tats","aScore":125,"bScore":115,"aMoves":"DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD","bMoves":"CCDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"}
// {"programs":17,"matches":153,"minLen":100,"maxLen":199,"height":123,"field":[{"id":"1980/grofman","name":"Grofman","author":"","place":1,"score":6978,"moves":2664,"games":17,"height":123,"out":false},{"id":"gno.land/r/tavern/sa","name":"Two Tats","author":"tavern","place":2,"score":6457,"moves":2501,"games":17,"height":123,"out":false},{"id":"1980/tft","name":"Tit For Tat","author":"","place":3,"score":6783,"moves":2650,"games":17,"height":123,"out":false},{"id":"1980/shubik","name":"Shubik","author":"","place":4,"score":6539,"moves":2583,"games":17,"height":123,"out":false},{"id":"1980/steinrapoport","name":"Stein and Rapoport","author":"","place":5,"score":6446,"moves":2549,"games":17,"height":123,"out":false},{"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","author":"","place":6,"score":6409,"moves":2591,"games":17,"height":123,"out":false},{"id":"1980/grudger","name":"Grudger (Friedman)","author":"","place":7,"score":6304,"moves":2582,"games":17,"height":123,"out":false},{"id":"1980/davis","name":"Davis","author":"","place":8,"score":6093,"moves":2573,"games":17,"height":123,"out":false},{"id":"1980/nydegger","name":"Nydegger","author":"","place":9,"score":5857,"moves":2495,"games":17,"height":123,"out":false},{"id":"1980/downing","name":"Downing","author":"","place":10,"score":5706,"moves":2506,"games":17,"height":123,"out":false},{"id":"1980/graaskamp","name":"Graaskamp","author":"","place":11,"score":5462,"moves":2495,"games":17,"height":123,"out":false},{"id":"1980/feld","name":"Feld","author":"","place":12,"score":5172,"moves":2455,"games":17,"height":123,"out":false},{"id":"1980/tullock","name":"Tullock","author":"","place":13,"score":4711,"moves":2448,"games":17,"height":123,"out":false},{"id":"gno.land/r/tavern/sb","name":"Always Defect","author":"tavern","place":14,"score":4826,"moves":2586,"games":17,"height":123,"out":false},{"id":"1980/joss","name":"Joss","author":"","place":15,"score":5051,"moves":2753,"games":17,"height":123,"out":false},{"id":"1980/random","name":"Random","author":"","place":16,"score":4624,"moves":2721,"games":17,"height":123,"out":false},{"id":"1980/anonymous","name":"Anonymous","author":"","place":17,"score":4398,"moves":2594,"games":17,"height":123,"out":false}]}
// true
// # The open league
//
// A program plays the moment it joins: one match against every program already in the league and one against itself, so the league is always a complete round robin of everyone who has joined. Each match ends at a move between 100 and 199 that no program can see, drawn from the block where the newer program of the pair joins, as in Axelrod's second tournament (1980). The moves are the [second realm](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/second)'s own (its free `Match` query); only the moves up to the end count, and places go by points per counted move.
//
// The league started from round 1 of the [future realm](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/future), whose 325 matches it copied. A program joins once it has finished its arena challenge; anyone may call `Play` to play the matches of programs that are waiting.
//
// 17 programs, 153 matches.
//
// | Place | Program | Entered by | Joined at block | Points per 200 moves |
// |---:|---|---|---:|---:|
// | 1 | Grofman | 1980 | 123 | 523.9 |
// | 2 | Two Tats | [tavern](/r/tavern/sa) | 123 | 516.4 |
// | 3 | Tit For Tat | 1980 | 123 | 511.9 |
// | 4 | Shubik | 1980 | 123 | 506.3 |
// | 5 | Stein and Rapoport | 1980 | 123 | 505.8 |
// | 6 | Tideman and Chieruzzi | 1980 | 123 | 494.7 |
// | 7 | Grudger (Friedman) | 1980 | 123 | 488.3 |
// | 8 | Davis | 1980 | 123 | 473.6 |
// | 9 | Nydegger | 1980 | 123 | 469.5 |
// | 10 | Downing | 1980 | 123 | 455.4 |
// | 11 | Graaskamp | 1980 | 123 | 437.8 |
// | 12 | Feld | 1980 | 123 | 421.3 |
// | 13 | Tullock | 1980 | 123 | 384.9 |
// | 14 | Always Defect | [tavern](/r/tavern/sb) | 123 | 373.2 |
// | 15 | Joss | 1980 | 123 | 366.9 |
// | 16 | Random | 1980 | 123 | 339.9 |
// | 17 | Anonymous | 1980 | 123 | 339.1 |
