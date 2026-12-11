package tzgasrep

import (
	"math/bits"
	"testing"

	rep "gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
)

// The founding population of the ecology realm (the 15 programs of 1980, from equal shares) for 1,000
// generations, two ways: with the deployed replicator.Step, and with stepLive, which skips the programs
// that died out (share 0: their fitness is never needed, since 0 times anything is 0) and computes each
// share times fitness once instead of twice. Both must end on the shares the realm stored, unit for unit.
// In this run 7 of the 15 programs die out, so most generations compute 8 x 8 payoffs instead of 15 x 15.

var want = []uint64{165477797006, 130964080521, 130097883811, 145245129501, 148183695466, 157144497982, 115208767221, 107189776268, 0, 0, 0, 0, 0, 0, 0}

func TestGasStep(t *testing.T) {
	s := rep.Equal(15)
	rep.Run(s, foundingPay(), 1000)
	same(t, s)
}

func TestGasSkipExtinct(t *testing.T) {
	s, pay := rep.Equal(15), foundingPay()
	live := make([]int, 0, len(s))
	hi, lo := make([]uint64, len(s)), make([]uint64, len(s))
	for g := 0; g < 1000; g++ {
		live = stepLive(s, pay, live[:0], hi, lo)
	}
	same(t, s)
}

// stepLive is replicator.Step restricted to the live programs; the result is the same to the unit.
func stepLive(shares []uint64, pay [][]uint64, live []int, hi, lo []uint64) []int {
	for i, s := range shares {
		if s != 0 {
			live = append(live, i)
		}
	}
	var whi, wlo uint64
	for _, i := range live {
		row := pay[i]
		var f uint64
		for _, j := range live {
			f += shares[j] * row[j]
		}
		hi[i], lo[i] = bits.Mul64(shares[i], f)
		var c uint64
		wlo, c = bits.Add64(wlo, lo[i], 0)
		whi += hi[i] + c
	}
	mean := whi<<24 | wlo>>40
	if mean == 0 {
		return live
	}
	var t uint64
	for _, i := range live {
		q, _ := bits.Div64(hi[i], lo[i], mean)
		shares[i] = q
		t += q
	}
	if t != rep.One {
		k := rep.Largest(shares)
		if t < rep.One {
			shares[k] += rep.One - t
		} else {
			shares[k] -= t - rep.One
		}
	}
	return live
}

func same(t *testing.T, s []uint64) {
	for i := range s {
		if s[i] != want[i] {
			t.Fatalf("share %d is %d, the realm stored %d", i, s[i], want[i])
		}
	}
}

// foundingPay is the payoff matrix of tools/eco-parity.mjs (onyx-1 ecology/v1, height 1772498), as in
// p/replicator's parity1980_test.gno.
func foundingPay() [][]uint64 {
	return [][]uint64{
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 2859752, 3127003, 2222981, 1218763, 1908219, 2186773, 2303805},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3099330, 1257027, 1489454, 1328196, 1305370, 2920414, 3157576},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 2943708, 131072, 2555904, 2929459, 2835585, 1750924, 1682744},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3164452, 764216, 2262716, 2526434, 2451600, 2056822, 2237743},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3415361, 1439711, 1526408, 1483218, 1644529, 2869786, 2846134},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 2793903, 2689825, 1681557, 1462719, 1302077, 3138074, 2925584},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 2827717, 1157390, 1198372, 1117821, 1439945, 3045583, 2970965},
		{3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 3145728, 2621440, 1102196, 1207783, 1324049, 1288446, 2953831, 2805844},
		{2859752, 2960139, 3280407, 2977206, 2466650, 2793903, 1710382, 1633651, 1583563, 3255799, 2272890, 1462299, 1477858, 2436397, 2700083},
		{3127003, 1067526, 5068117, 3385656, 1522931, 1230937, 1058468, 1251141, 2937171, 1048576, 2437418, 2780754, 1319400, 3061841, 3104607},
		{2275409, 1489454, 3538944, 2937239, 1592773, 1713526, 1198372, 1207783, 3385904, 3583213, 1572864, 1155210, 1462234, 2371779, 2474639},
		{1246213, 1328196, 3289907, 2948680, 1537549, 1506777, 1167282, 1324049, 1604963, 3360077, 1199642, 1217701, 2560945, 2482472, 2535647},
		{1955452, 1251871, 3352489, 2857738, 1946277, 1330884, 1292259, 1219911, 1513045, 1076352, 1510334, 2359296, 1547597, 2418392, 2491033},
		{2186773, 1057241, 3927213, 3115480, 1253560, 1033268, 571415, 794998, 2474947, 545259, 1934872, 2135052, 1872890, 2640858, 2347380},
		{2303805, 936016, 4100120, 2794250, 1205505, 753120, 606529, 853323, 1301981, 534568, 2097152, 2249672, 2278124, 2198434, 2285895},
	}
}
