// PKGPATH: gno.land/r/tavern/main
package main

import (
	"strings"
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2"
	"gno.land/r/tavern/ecoalld"
	"gno.land/r/tavern/ecosignal"
	"gno.land/r/tavern/ecotf2t"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

var paths = []string{"gno.land/r/tavern/ecoalld", "gno.land/r/tavern/ecotf2t"}

func league(cur realm) {
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
	}
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	println("before the league:", ecology.Play(cross(cur), 1000), ecology.StateJSON())
	league(cur)
	println("only 1980:", ecology.Play(cross(cur), 1000), ecology.BoardJSON())
	ecoalld.Enter(cross(cur))
	ecotf2t.Enter(cross(cur))
	league(cur)
	txs := 0
	for {
		left := ecology.Play(cross(cur), 100000)
		testing.SkipHeights(1)
		txs++
		if left == 0 {
			break
		}
	}
	println("two runs in", txs, "Play txs")
	println(ecology.StateJSON())
	println(ecology.BoardJSON())
	for _, p := range paths {
		r := ecology.ReplayJSON(p)
		println(r[:strings.Index(r, ",\"rows\"")])
		println("records:", strings.Count(r[strings.Index(r, "\"rows\""):], "["))
		// the same run from a Trial built from the league's stored matches: TrialJSON (the
		// dry run's path) and Play (the chain's) give the same shares and history
		l := ecoleague.Index(p)
		pts, mv := ecoleague.Row(l)
		var opp, moves []int
		var mine, theirs []int64
		for j := 0; j < 15; j++ {
			pj, _ := ecoleague.Row(j)
			opp = append(opp, j)
			mine = append(mine, pts[j])
			theirs = append(theirs, pj[l])
			moves = append(moves, mv[j])
		}
		tj := ecology.TrialJSON(p, ecoleague.Get(l).Name, opp, mine, theirs, moves, pts[l], mv[l])
		println("trial path equals the chain's run:", tj[strings.Index(tj, "\"programs\""):] == r[strings.Index(r, "\"programs\""):])
	}
	ecosignal.Enter(cross(cur))
	f := ecology.Forecast("gno.land/r/tavern/ecosignal")
	println("forecast:", f[:strings.Index(f, ",\"programs\"")])
	h := ecology.Render("")
	println(h[strings.Index(h, "| |"):])
	e := ecology.Render("entry/gno.land/r/tavern/ecotf2t")
	println("entry page bytes:", len(e), strings.Count(e, "data:image/svg+xml;base64,"))
	println(e[:strings.Index(e, "![")])
	println(ecology.Render("entry/nobody"))
}

// Output:
// before the league: 0 {"runs":0,"finished":0,"left":0,"plays":0,"size":16,"gens":1000,"every":10,"budget":256000,"gensPerPlay":1000,"extinctBelow":0.000001,"leagueDone":0,"queued":0}
// only 1980: 0 {"size":16,"gens":1000,"left":0,"entries":[],"queue":[]}
// two runs in 2 Play txs
// {"runs":2,"finished":2,"left":0,"plays":2,"size":16,"gens":1000,"every":10,"budget":256000,"gensPerPlay":1000,"extinctBelow":0.000001,"leagueDone":17,"queued":17}
// {"size":16,"gens":1000,"left":0,"entries":[{"place":1,"id":"gno.land/r/tavern/ecotf2t","name":"Tit for Two Tats","author":"tavern","ours":false,"league":16,"benched":false,"queued":157,"finished":158,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":3,"of":16,"share":0.126643305,"peak":0.126643305,"peakGen":122,"extinctGen":-1,"tft":{"share":0.120005052,"rank":4,"peak":0.120005052,"peakGen":120},"winner":4},{"place":2,"id":"gno.land/r/tavern/ecoalld","name":"Always Defect","author":"tavern","ours":false,"league":15,"benched":false,"queued":157,"finished":157,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":11,"of":16,"share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":27,"tft":{"share":0.139689299,"rank":3,"peak":0.139689299,"peakGen":101},"winner":5}],"queue":[]}
// {"id":"gno.land/r/tavern/ecoalld","name":"Always Defect","author":"tavern","ours":false,"league":15,"benched":false,"queued":157,"finished":157,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":11,"of":16,"share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":27,"tft":{"share":0.139689299,"rank":3,"peak":0.139689299,"peakGen":101},"winner":5,"programs":[{"k":0,"id":"1980/tft","name":"Tit For Tat","share":0.139689299,"peak":0.139689299,"peakGen":101,"extinctGen":-1,"rank":3},{"k":1,"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","share":0.124748811,"peak":0.124748811,"peakGen":102,"extinctGen":-1,"rank":4},{"k":2,"id":"1980/nydegger","name":"Nydegger","share":0.105986022,"peak":0.105986022,"peakGen":101,"extinctGen":-1,"rank":7},{"k":3,"id":"1980/grofman","name":"Grofman","share":0.122139821,"peak":0.122139821,"peakGen":103,"extinctGen":-1,"rank":5},{"k":4,"id":"1980/shubik","name":"Shubik","share":0.149201900,"peak":0.149201900,"peakGen":106,"extinctGen":-1,"rank":2},{"k":5,"id":"1980/steinrapoport","name":"Stein and Rapoport","share":0.149842661,"peak":0.149842661,"peakGen":114,"extinctGen":-1,"rank":1},{"k":6,"id":"1980/grudger","name":"Grudger (Friedman)","share":0.106915749,"peak":0.106915749,"peakGen":94,"extinctGen":-1,"rank":6},{"k":7,"id":"1980/davis","name":"Davis","share":0.101475737,"peak":0.101484810,"peakGen":21,"extinctGen":-1,"rank":8},{"k":8,"id":"1980/graaskamp","name":"Graaskamp","share":0.000000000,"peak":0.062740296,"peakGen":1,"extinctGen":56,"rank":9},{"k":9,"id":"1980/downing","name":"Downing","share":0.000000000,"peak":0.062627046,"peakGen":1,"extinctGen":35,"rank":10},{"k":10,"id":"1980/feld","name":"Feld","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":25,"rank":13},{"k":11,"id":"1980/joss","name":"Joss","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":22,"rank":14},{"k":12,"id":"1980/tullock","name":"Tullock","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":26,"rank":12},{"k":13,"id":"1980/anonymous","name":"Anonymous","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":20,"rank":16},{"k":14,"id":"1980/random","name":"Random","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":21,"rank":15},{"k":15,"id":"gno.land/r/tavern/ecoalld","name":"Always Defect","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":27,"rank":11}],"unit":65535,"every":10
// records: 102
// trial path equals the chain's run: true
// {"id":"gno.land/r/tavern/ecotf2t","name":"Tit for Two Tats","author":"tavern","ours":false,"league":16,"benched":false,"queued":157,"finished":158,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":3,"of":16,"share":0.126643305,"peak":0.126643305,"peakGen":122,"extinctGen":-1,"tft":{"share":0.120005052,"rank":4,"peak":0.120005052,"peakGen":120},"winner":4,"programs":[{"k":0,"id":"1980/tft","name":"Tit For Tat","share":0.120005052,"peak":0.120005052,"peakGen":120,"extinctGen":-1,"rank":4},{"k":1,"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","share":0.107247867,"peak":0.107247867,"peakGen":123,"extinctGen":-1,"rank":6},{"k":2,"id":"1980/nydegger","name":"Nydegger","share":0.099166593,"peak":0.099166593,"peakGen":121,"extinctGen":-1,"rank":7},{"k":3,"id":"1980/grofman","name":"Grofman","share":0.110101259,"peak":0.110101259,"peakGen":123,"extinctGen":-1,"rank":5},{"k":4,"id":"1980/shubik","name":"Shubik","share":0.130329570,"peak":0.130329570,"peakGen":137,"extinctGen":-1,"rank":1},{"k":5,"id":"1980/steinrapoport","name":"Stein and Rapoport","share":0.129197553,"peak":0.129197553,"peakGen":121,"extinctGen":-1,"rank":2},{"k":6,"id":"1980/grudger","name":"Grudger (Friedman)","share":0.090767065,"peak":0.090767065,"peakGen":99,"extinctGen":-1,"rank":8},{"k":7,"id":"1980/davis","name":"Davis","share":0.086541737,"peak":0.086664503,"peakGen":16,"extinctGen":-1,"rank":9},{"k":8,"id":"1980/graaskamp","name":"Graaskamp","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":67,"rank":10},{"k":9,"id":"1980/downing","name":"Downing","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":43,"rank":11},{"k":10,"id":"1980/feld","name":"Feld","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":27,"rank":13},{"k":11,"id":"1980/joss","name":"Joss","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":26,"rank":14},{"k":12,"id":"1980/tullock","name":"Tullock","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":31,"rank":12},{"k":13,"id":"1980/anonymous","name":"Anonymous","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":24,"rank":16},{"k":14,"id":"1980/random","name":"Random","share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":25,"rank":15},{"k":15,"id":"gno.land/r/tavern/ecotf2t","name":"Tit for Two Tats","share":0.126643305,"peak":0.126643305,"peakGen":122,"extinctGen":-1,"rank":3}],"unit":65535,"every":10
// records: 102
// trial path equals the chain's run: true
// forecast: {"forecast":true,"note":"simulated, not on chain: forecast seed, nothing stored","id":"gno.land/r/tavern/ecosignal","name":"Signal","author":"","ours":false,"league":-1,"benched":false,"queued":0,"finished":0,"plays":0,"gen":1000,"gens":1000,"done":true,"rank":16,"of":16,"share":0.000000000,"peak":0.062500000,"peakGen":0,"extinctGen":19,"tft":{"share":0.132670270,"rank":4,"peak":0.132670270,"peakGen":105},"winner":4
// | | Entry | Ends | Share at gen 1000 | Peak (gen) | Extinct at gen | Tit for Tat ends |
// |---|---|---|---|---|---|---|
// | 1 | [Tit for Two Tats](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2:entry/gno.land/r/tavern/ecotf2t) | 3 of 16 | 12.66% | 12.66% (122) | - | 12.00% (4th) |
// | 2 | [Always Defect](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2:entry/gno.land/r/tavern/ecoalld) | 11 of 16 | 0.00% | 6.25% (0) | 27 | 13.97% (3rd) |
//
// The charts record every 10th generation, in 1/65535 of the population; the state keeps exact shares in 1/2^40.
//
// entry page bytes: 19837 1
// # Tit for Two Tats in 1980
//
// [gno.land/r/tavern/ecotf2t](/r/tavern/ecotf2t) against the 15 programs of 1980, all starting at 1/16. [All entries](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2)
//
// **Tit for Two Tats ends 3rd of 16 with 12.66%; Tit for Tat ends 4th with 12.00%.**
//
//
// # No run yet
//
// No run for "nobody" yet: it is queued once the entry has played all its league matches, and runs when someone calls Play. [Back](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v2)
