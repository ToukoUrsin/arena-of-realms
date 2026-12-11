// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"
	
	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1"
	"gno.land/r/tavern/ecoalld"
	"gno.land/r/tavern/ecosignal"
	"gno.land/r/tavern/ecotrap"
)

var user = address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(user))
	println("start:", ecoleague.Size(), ecoleague.Done(), ecoleague.Left())
	txs := 0
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
		txs++
	}
	println("1980 joined in", txs, "Play txs:", ecoleague.Done(), "of", ecoleague.Size())
	println("enter:", ecotrap.Enter(cross(cur)), ecosignal.Enter(cross(cur)), ecoalld.Enter(cross(cur)))
	println("again:", revive(func() { ecotrap.Enter(cross(cur)) }))
	ecoleague.Play(cross(cur), 200)
	println("same block:", ecoleague.Play(cross(cur), 200))
	testing.SkipHeights(1)
	println("trap joins, left:", ecoleague.Play(cross(cur), 200), ecoleague.Get(15).Joined != 0)
	ecoleague.Play(cross(cur), 200)
	testing.SkipHeights(1)
	println("signal vs 1980, left:", ecoleague.Play(cross(cur), 15))
	println("signal vs trap:", revive(func() { ecoleague.Play(cross(cur), 1) }))
	println("advance:", ecoleague.Advance(cross(cur), 8))
	println("probe signal:", ecoleague.Probe(cross(cur), 1))
	println("probe trap:", revive(func() { ecoleague.Probe(cross(cur), 0) }))
	println("bench too early:", revive(func() { ecoleague.Bench(cross(cur), 0) }))
	testing.SkipHeights(ecoleague.BenchAfter)
	println(ecoleague.Bench(cross(cur), 0))
	txs = 0
	for ecoleague.Left() > 0 {
		ecoleague.Play(cross(cur), 200)
		testing.SkipHeights(1)
		txs++
	}
	println("queue empty after", txs, "more Play txs; done:", ecoleague.Done())
	for i := 15; i < ecoleague.Size(); i++ {
		in := ecoleague.Get(i)
		println(in.ID, "joined:", in.Joined != 0, "benched:", in.Benched != 0, in.Why)
	}
	pts, mv := ecoleague.Row(17)
	println("alld vs trap (benched):", pts[15], mv[15], "alld vs signal:", pts[16], mv[16])
	println(ecoleague.LeagueJSON())
}

// Output:
// start: 15 0 120
// 1980 joined in 30 Play txs: 15 of 15
// enter: 15 16 17
// again: already entered: gno.land/r/tavern/ecotrap
// same block: 51
// trap joins, left: 35 true
// signal vs 1980, left: 20
// signal vs trap: trap sprung
// advance: 8
// probe signal: 8
// probe trap: trap sprung
// bench too early: not benchable now: see StuckJSON
// gno.land/r/tavern/ecotrap benched: did not make move 9 of its match with Signal (gno.land/r/tavern/ecosignal) within 300 blocks of its opponent's
// queue empty after 3 more Play txs; done: 18
// gno.land/r/tavern/ecotrap joined: true benched: true did not make move 9 of its match with Signal (gno.land/r/tavern/ecosignal) within 300 blocks of its opponent's
// gno.land/r/tavern/ecosignal joined: true benched: false
// gno.land/r/tavern/ecoalld joined: true benched: false
// alld vs trap (benched): 0 0 alld vs signal: 163 151
// {"size":18,"done":18,"matches":169,"left":0,"minLen":100,"maxLen":199,"told":200,"benchAfter":300,"maxEntries":45,"height":458,"standings":[{"i":4,"id":"1980/shubik","name":"Shubik","author":"","legend":5,"ours":false,"entered":123,"drawn":131,"joined":132,"benched":0,"why":"","seed":"43ef6dd432a8d279d08eb3e60770011c2da4e802d9ca8222d083e8bb6c738365","place":1,"score":6539,"moves":2658,"games":17},{"i":5,"id":"1980/steinrapoport","name":"Stein and Rapoport","author":"","legend":6,"ours":false,"entered":123,"drawn":133,"joined":134,"benched":0,"why":"","seed":"da1ead9753e0054cd306ef7b06f6aebd4e51850cf338036e61fba515025c8315","place":2,"score":5754,"moves":2379,"games":17},{"i":1,"id":"1980/tidemanchieruzzi","name":"Tideman and Chieruzzi","author":"","legend":2,"ours":false,"entered":123,"drawn":125,"joined":126,"benched":0,"why":"","seed":"0a4850100f5f43a0c0bc98111d22adf6e5476b4262cd32da37e0ed4119fd71c9","place":3,"score":6219,"moves":2585,"games":17},{"i":2,"id":"1980/nydegger","name":"Nydegger","author":"","legend":3,"ours":false,"entered":123,"drawn":127,"joined":128,"benched":0,"why":"","seed":"3f1f51e5ffaf091bc98fdb54852c4fbda2596952fea8f0bc987f2278ff19007b","place":4,"score":5748,"moves":2399,"games":17},{"i":3,"id":"1980/grofman","name":"Grofman","author":"","legend":4,"ours":false,"entered":123,"drawn":129,"joined":130,"benched":0,"why":"","seed":"beb0d7bd59457aa4274884ffea7e0bde21ab5a8012726dcc8d136eab885ef4cd","place":5,"score":6215,"moves":2604,"games":17},{"i":6,"id":"1980/grudger","name":"Grudger (Friedman)","author":"","legend":7,"ours":false,"entered":123,"drawn":135,"joined":136,"benched":0,"why":"","seed":"fadcf3252fd6fa0093457afb5e5645a90416d15487bba7aa34b68ab271355489","place":6,"score":5797,"moves":2522,"games":17},{"i":0,"id":"1980/tft","name":"Tit For Tat","author":"","legend":1,"ours":false,"entered":123,"drawn":123,"joined":124,"benched":0,"why":"","seed":"7e73acdd3e73a3e0ea5f1aae0342e9f5d7b4ff7d3fc41f1cd880adf373e22f08","place":7,"score":6216,"moves":2709,"games":17},{"i":7,"id":"1980/davis","name":"Davis","author":"","legend":8,"ours":false,"entered":123,"drawn":137,"joined":138,"benched":0,"why":"","seed":"e23ca81b4eb17a0ee6a438747dbf8bb5a0005fba4dd253e268944e2f8ac44072","place":8,"score":5965,"moves":2638,"games":17},{"i":9,"id":"1980/downing","name":"Downing","author":"","legend":10,"ours":false,"entered":123,"drawn":141,"joined":142,"benched":0,"why":"","seed":"331129f957d40c928a7a065ec5340b437d0620a92fa95b34e8aa1c9710ec8229","place":9,"score":5176,"moves":2450,"games":17},{"i":8,"id":"1980/graaskamp","name":"Graaskamp","author":"","legend":9,"ours":false,"entered":123,"drawn":139,"joined":140,"benched":0,"why":"","seed":"fed42ac5f1d1566ea8d00a33dce25bc241842e8e6f497115b5c5c2e1c10c8fa8","place":10,"score":5389,"moves":2614,"games":17},{"i":17,"id":"gno.land/r/tavern/ecoalld","name":"Always Defect","author":"tavern","legend":0,"ours":false,"entered":153,"drawn":456,"joined":457,"benched":0,"why":"","seed":"5b59d3be4895f49987dc90ad90720c5798bf876012bf932c6b5c283072a64704","place":11,"score":4808,"moves":2692,"games":17},{"i":10,"id":"1980/feld","name":"Feld","author":"","legend":11,"ours":false,"entered":123,"drawn":143,"joined":144,"benched":0,"why":"","seed":"6e487345d65a432513280a02ed2e9352247600d6a7bc89d04bad76bba275d375","place":12,"score":4417,"moves":2609,"games":17},{"i":12,"id":"1980/tullock","name":"Tullock","author":"","legend":13,"ours":false,"entered":123,"drawn":147,"joined":148,"benched":0,"why":"","seed":"8b6b4be77b58842c7aea6f0c5c2d5b40856c524d6bb2227e451f3abaec48a308","place":13,"score":3996,"moves":2385,"games":17},{"i":14,"id":"1980/random","name":"Random","author":"","legend":15,"ours":false,"entered":123,"drawn":151,"joined":152,"benched":0,"why":"","seed":"f20a6c7a352c7721186258ccc82ac0cc21f3c63d839abf2acf3d740dac63c478","place":14,"score":4152,"moves":2491,"games":17},{"i":11,"id":"1980/joss","name":"Joss","author":"","legend":12,"ours":false,"entered":123,"drawn":145,"joined":146,"benched":0,"why":"","seed":"a087fc9811c87dc28b1ca705b2525dbd264199673cc4a5513d5bb33243e4cd53","place":15,"score":3912,"moves":2394,"games":17},{"i":13,"id":"1980/anonymous","name":"Anonymous","author":"","legend":14,"ours":false,"entered":123,"drawn":149,"joined":150,"benched":0,"why":"","seed":"266b55810ac0853653868fff1d5929b3d85befa2f0156bf2bef27e3aa5f6807f","place":16,"score":4523,"moves":2770,"games":17},{"i":16,"id":"gno.land/r/tavern/ecosignal","name":"Signal","author":"tavern","legend":0,"ours":false,"entered":153,"drawn":154,"joined":455,"benched":0,"why":"","seed":"2eb1cea18bb17c1da6eb2589fffedb7c1718e7f6d2314a322aa4466e5981c9a9","place":17,"score":3693,"moves":2556,"games":17}],"benched":[{"i":15,"id":"gno.land/r/tavern/ecotrap","name":"Signal Trap","author":"tavern","legend":0,"ours":false,"entered":153,"drawn":153,"joined":154,"benched":455,"why":"did not make move 9 of its match with Signal (gno.land/r/tavern/ecosignal) within 300 blocks of its opponent's","seed":"1429d6cae39133233c962520adbc29726c8f70a339a6934ea0ad555f0f6565a6"}],"queue":[]}
