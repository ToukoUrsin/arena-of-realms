package ruletable1

import (
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
)

// histories plays table t against the opponent's moves theirs (C/D letters), seed 1.
func playAgainst(t string, theirs string) string {
	r := pd.NewRand(1)
	var mine, th []pd.Move
	out := ""
	for i := 0; i <= len(theirs); i++ {
		m := move(t, mine, th, r)
		out += m.String()
		if i == len(theirs) {
			break
		}
		mine = append(mine, m)
		if theirs[i] == 'D' {
			th = append(th, D)
		} else {
			th = append(th, C)
		}
	}
	return out
}

func TestKnownTables(t *testing.T) {
	cases := []struct{ name, table, theirs, want string }{
		{"tft", "10000101,00000101", "CDDCCD", "CCDDCCD"},
		{"grim", "10000101,00001111", "CCDCCC", "CCCDDDD"},
		{"tf2t", "10000101,10000202,00000202", "CDCDDCC", "CCCCCDCC"},
		// Pavlov (win-stay, lose-shift): C after CC and DD, D after CD and DC
		{"pavlov", "10000110,00000110", "CDDCCDD", "CCDCCCDC"},
		{"alld", "00000000", "CCCC", "DDDDD"},
	}
	for _, c := range cases {
		if e := Check(c.table); e != "" {
			t.Fatalf("%s: Check: %s", c.name, e)
		}
		if got := playAgainst(c.table, c.theirs); got != c.want {
			t.Fatalf("%s: got %s want %s", c.name, got, c.want)
		}
	}
}

func TestCheckRejects(t *testing.T) {
	for _, bad := range []string{"", "1000010", "10000101,", "10010101", "1000010x", "10000102", "10000101;00000101", "10000101,00000101,00000101,00000101,00000101,00000101,00000101,00000101,00000101,00000101,00000101"} {
		if Check(bad) == "" {
			t.Fatalf("Check(%q) passed", bad)
		}
	}
}

// The player that keeps its state makes the same moves as a replay of the whole match, random states included.
func TestPlayerMatchesReplay(t *testing.T) {
	for _, tb := range []string{"10000101,00000101", "10001212,00001212,05001212", "10000101,10000202,00000202", "07000110,03000110"} {
		table = tb
		for seed := uint64(1); seed <= 5; seed++ {
			pl := strategy{}.NewPlayer(200, seed)
			r := pd.NewRand(seed)
			opp := pd.NewRand(seed + 100)
			var mine, th []pd.Move
			for i := 0; i < 150; i++ {
				a := pl.Move(mine, th)
				b := move(tb, mine, th, r)
				if a != b {
					t.Fatalf("table %s seed %d move %d: player %s, replay %s", tb, seed, i, a, b)
				}
				mine = append(mine, a)
				th = append(th, pd.Choose(opp, 0.6))
			}
		}
	}
	table = ""
}

// A random state draws once a move, with the player's own generator: 30% C over many moves.
func TestRandomState(t *testing.T) {
	r := pd.NewRand(7)
	c := 0
	var mine, th []pd.Move
	for i := 0; i < 2000; i++ {
		if move("03000000", mine, th, r) == C {
			c++
		}
	}
	if c < 520 || c > 680 {
		t.Fatalf("30%% state cooperated %d of 2000", c)
	}
}
