// PKGPATH: gno.land/r/tavern/main
package main

import (
	"encoding/base64"
	"strings"
	"testing"
	
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1"
	"gno.land/r/tavern/ecoalld"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	println("before:", revive(func() { ecology.Play(cross(cur), 10) }))
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	txs := 0
	for {
		left := ecology.Play(cross(cur), 100000)
		testing.SkipHeights(1)
		txs++
		if left == 0 {
			break
		}
	}
	g, t := ecology.Gen()
	println("founding run:", g, "of", t, "in", txs, "Play txs")
	println(ecology.FoundingJSON())
	println(ecology.MatrixJSON())
	ecoalld.Enter(cross(cur))
	f := ecology.Forecast("gno.land/r/tavern/ecoalld", 0)
	println("forecast:", f[:strings.Index(f, ",\"matches\"")])
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
	txs = 0
	for {
		left := ecology.Play(cross(cur), 100000)
		testing.SkipHeights(1)
		txs++
		if left == 0 {
			break
		}
	}
	g, t = ecology.Gen()
	println("after alld:", g, "of", t, "in", txs, "Play txs")
	println(ecology.StateJSON())
	p := ecology.ProgJSON("gno.land/r/tavern/ecoalld")
	println(p[:strings.Index(p, ",\"curve\"")])
	h := ecology.HistoryJSON(50)
	println("history bytes:", len(h), len(ecology.HistoryJSON(1)))
	r := ecology.Render("")
	println("render bytes:", len(r), strings.HasPrefix(r, "# Ecology"), strings.Count(r, "data:image/svg+xml;base64,"))
	println(svgOf(r)[:120])
	rp := ecology.Render("prog/gno.land/r/tavern/ecoalld")
	println("prog page bytes:", len(rp))
	println(rp[:strings.Index(rp, "![")])
	println(rp[strings.Index(rp, "- Entered"):])
	println(ecology.Render("prog/nobody"))
}

// svgOf decodes the first SVG image of a page.
func svgOf(page string) string {
	i := strings.Index(page, "base64,") + 7
	j := strings.Index(page[i:], ")")
	b, err := base64.StdEncoding.DecodeString(page[i : i+j])
	if err != nil {
		panic(err)
	}
	s := string(b)
	if !strings.HasPrefix(s, "<svg") || !strings.HasSuffix(s, "</svg>") {
		panic("not an svg")
	}
	return s
}

// Output:
// before: the population starts once the 15 programs of 1980 have played all their league matches: call the league's Play
// founding run: 1000 of 1000 in 2 Play txs
// {"one":1099511627776,"gens":1000,"done":true,"ids":["1980/tft","1980/tidemanchieruzzi","1980/nydegger","1980/grofman","1980/shubik","1980/steinrapoport","1980/grudger","1980/davis","1980/graaskamp","1980/downing","1980/feld","1980/joss","1980/tullock","1980/anonymous","1980/random"],"shares":[150399397028,134470532811,125914982957,139323803125,163510749609,161932247000,114656880509,109303034737,0,0,0,0,0,0,0]}
// {"payOne":1048576,"ids":["1980/tft","1980/tidemanchieruzzi","1980/nydegger","1980/grofman","1980/shubik","1980/steinrapoport","1980/grudger","1980/davis","1980/graaskamp","1980/downing","1980/feld","1980/joss","1980/tullock","1980/anonymous","1980/random"],"pay":[[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,2813252,3125301,1424269,1254546,1493081,2380783,2328194],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,3094577,1260864,1255986,1216348,1852823,3092769,2925747],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,2938772,100824,2450965,2978698,2927707,1801083,1383776],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,3152765,497538,2312484,2571845,2594414,1891181,2229194],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,3709835,1410153,1838021,1501664,1893545,2947745,2580265],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,2819700,2733787,1478761,1272630,1739682,3016672,3049675],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,2440082,1126510,1576582,1135474,1451874,2994047,3138545],[3145728,3145728,3145728,3145728,3145728,3145728,3145728,3145728,2247776,1102812,1432333,1406182,1462014,3337073,2643104],[2855877,2966702,3283698,2941642,2017513,2863757,1549782,1494655,1952520,3263779,1344031,1801921,1441059,2695419,2922260],[3125301,1067874,5108447,3439971,1482469,1235821,1055660,1253470,2916569,1048576,2712829,2834269,1342780,3305680,2833754],[1452305,1255986,3608902,2640164,1928415,1512369,1576582,1432333,1459895,3386227,1358954,1175419,1469878,2394812,2578150],[1285753,1216348,3257081,2926093,1501664,1272630,1164440,1406182,2107332,3301457,1217701,1251788,1360549,2273946,2462934],[1521574,1700118,3291075,2837641,2046250,1779401,1227819,1312217,1470349,1078750,1469878,1273889,1819587,2330168,2489476],[2380783,789079,3990756,2983448,1334551,731314,619912,696499,1247998,521325,2022736,2121537,2359296,2286653,2173877],[2328194,945918,4263063,2850573,1372481,808444,553016,953250,1145984,623946,2337651,2219079,2097152,2397658,2318237]]}
// forecast: {"forecast":true,"note":"simulated, not on chain: forecast seed, nothing stored","id":"gno.land/r/tavern/ecoalld","name":"Always Defect","source":"league","fromGen":1000,"gens":1000,"capped":false,"entryShare":0.010000,"share":0.000000000,"peak":0.010000000,"peakGen":0,"extinctGen":20,"taker":"1980/steinrapoport"
// after alld: 2000 of 2000 in 2 Play txs
// {"gen":2000,"target":2000,"left":0,"started":true,"plays":4,"foundingGens":1000,"runGens":1000,"every":10,"entryShare":0.010000,"extinctBelow":0.000001,"budget":160000,"maxGensPerPlay":625,"leagueDone":16,"leagueSize":16,"programs":[{"k":0,"league":0,"id":"1980/tft","name":"Tit For Tat","author":"","legend":1,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.137044044,"shareExact":150681519906,"peak":0.137044044,"peakGen":1043,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":1,"league":1,"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","author":"","legend":2,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.122528502,"shareExact":134721513135,"peak":0.122528502,"peakGen":1043,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":2,"league":2,"id":"1980/nydegger","name":"Nydegger","author":"","legend":3,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.113738977,"shareExact":125057328264,"peak":0.114519010,"peakGen":103,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":3,"league":3,"id":"1980/grofman","name":"Grofman","author":"","legend":4,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.126278624,"shareExact":138844815285,"peak":0.126714261,"peakGen":105,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":4,"league":4,"id":"1980/shubik","name":"Shubik","author":"","legend":5,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.148870531,"shareExact":163684879803,"peak":0.148870531,"peakGen":1048,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":5,"league":5,"id":"1980/steinrapoport","name":"Stein and Rapoport","author":"","legend":6,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.147525347,"shareExact":162205833909,"peak":0.147525347,"peakGen":1043,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":6,"league":6,"id":"1980/grudger","name":"Grudger (Friedman)","author":"","legend":7,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.104474703,"shareExact":114871150846,"peak":0.104474703,"peakGen":1042,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":7,"league":7,"id":"1980/davis","name":"Davis","author":"","legend":8,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.099539272,"shareExact":109444586628,"peak":0.099539272,"peakGen":1042,"extinctGen":-1,"taker":"","benchedGen":-1,"enteredHeight":153},{"k":8,"league":8,"id":"1980/graaskamp","name":"Graaskamp","author":"","legend":9,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066949046,"peakGen":1,"extinctGen":57,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":9,"league":9,"id":"1980/downing","name":"Downing","author":"","legend":10,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066666667,"peakGen":0,"extinctGen":37,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":10,"league":10,"id":"1980/feld","name":"Feld","author":"","legend":11,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066666667,"peakGen":0,"extinctGen":26,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":11,"league":11,"id":"1980/joss","name":"Joss","author":"","legend":12,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066666667,"peakGen":0,"extinctGen":22,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":12,"league":12,"id":"1980/tullock","name":"Tullock","author":"","legend":13,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066666667,"peakGen":0,"extinctGen":26,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":13,"league":13,"id":"1980/anonymous","name":"Anonymous","author":"","legend":14,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066666667,"peakGen":0,"extinctGen":20,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":14,"league":14,"id":"1980/random","name":"Random","author":"","legend":15,"ours":false,"startGen":0,"startShare":0.066666667,"share":0.000000000,"shareExact":0,"peak":0.066666667,"peakGen":0,"extinctGen":22,"taker":"1980/shubik","benchedGen":-1,"enteredHeight":153},{"k":15,"league":15,"id":"gno.land/r/tavern/ecoalld","name":"Always Defect","author":"tavern","legend":0,"ours":false,"startGen":1000,"startShare":0.010000000,"share":0.000000000,"shareExact":0,"peak":0.010000000,"peakGen":1000,"extinctGen":1020,"taker":"1980/steinrapoport","benchedGen":-1,"enteredHeight":157}]}
// {"program":{"k":15,"league":15,"id":"gno.land/r/tavern/ecoalld","name":"Always Defect","author":"tavern","legend":0,"ours":false,"startGen":1000,"startShare":0.010000000,"share":0.000000000,"shareExact":0,"peak":0.010000000,"peakGen":1000,"extinctGen":1020,"taker":"1980/steinrapoport","benchedGen":-1,"enteredHeight":157},"unit":65535
// history bytes: 919 13177
// render bytes: 43042 true 17
// <svg xmlns="http://www.w3.org/2000/svg" width="838" height="446" viewBox="0 0 838 446" font-family="sans-serif" font-siz
// prog page bytes: 2853
// # Always Defect
//
// [gno.land/r/tavern/ecoalld](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/gno.land/r/tavern/ecoalld) in the [ecology](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1).
//
//
// - Entered at generation 1000 with 1.000%
// - Peak 1.000% at generation 1000
// - Now (generation 2000) 0.000%
// - Extinct (below 0.0001%) from generation 1020
// - Who took its share: [Stein and Rapoport](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/1980/steinrapoport) (the program whose share grew the most from this one's peak to its extinction)
//
// Share this page: the path `/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/gno.land/r/tavern/ecoalld` on a gnoweb of this chain.
//
// # Not in the population
//
// No program "nobody" in the population yet. [Back](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1)
