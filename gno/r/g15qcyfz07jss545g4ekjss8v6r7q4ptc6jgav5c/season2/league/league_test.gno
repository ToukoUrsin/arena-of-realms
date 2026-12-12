package league

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
)

var (
	tft  = pd.Simple("tft", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
		if len(theirs) == 0 {
			return pd.C
		}
		return theirs[len(theirs)-1]
	})
	allC = pd.Simple("allc", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.C })
	allD = pd.Simple("alld", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.D })
	coin = pd.Simple("coin", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.Choose(r, 0.5) })
	grim = pd.Simple("grim", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
		for _, m := range theirs {
			if m == pd.D {
				return pd.D
			}
		}
		return pd.C
	})
)

var height int64 = 1000

// joinNext plays until the joining program has finished joining.
func joinNext() {
	d := done
	for done == d && done < len(members) {
		height++
		playAt(height, 100000)
	}
}

// A stored match: one row per joiner, sorted by the older member's index, read from either side.
func TestRowsAndPair(t *testing.T) {
	om, od := members, done
	defer func() { members, done = om, od }()
	members = []*member{{ID: "a"}, {ID: "b"}, {ID: "c"}}
	done = 3
	m := members[2]
	nextG = 0
	for g := 0; g < Games; g++ {
		nextG = g
		record(m, 0, 300, 597, 199)
	}
	for g := 0; g < Games; g++ {
		nextG = g
		record(m, 2, 450, 450, 150)
	}
	nextG = 0
	if len(m.row) != 2*CellBytes {
		t.Fatalf("row is %d bytes", len(m.row))
	}
	if p, n := pair(2, 0); p != int64(597*Games) || n != 199*Games {
		t.Fatalf("pair(2, 0) = %d, %d", p, n)
	}
	if p, n := pair(0, 2); p != int64(300*Games) || n != 199*Games {
		t.Fatalf("pair(0, 2) = %d, %d", p, n)
	}
	if p, n := pair(2, 2); p != int64(450*Games) || n != 150*Games {
		t.Fatalf("pair(2, 2) = %d, %d", p, n)
	}
	if p, n := pair(2, 1); p != 0 || n != 0 {
		t.Fatalf("pair(2, 1) = %d, %d: not played", p, n)
	}
}

func TestLenRange(t *testing.T) {
	hit := map[int]bool{}
	for k := 0; k < 3000; k++ {
		n := Len("len"+strconv.Itoa(k), 2, 9, k%Games)
		if n < MinLen || n > MaxLen {
			t.Fatalf("length %d", n)
		}
		hit[n] = true
	}
	if len(hit) != MaxLen-MinLen+1 {
		t.Fatalf("%d of %d lengths occur", len(hit), MaxLen-MinLen+1)
	}
}

// Without noise Tit for Tat against Always Defect loses only the first move; with noise the points are
// still those of the moves as played.
func TestPlay(t *testing.T) {
	n := 150
	pa, pb, ra, rb := play(tft, allD, "s", 0, 1, 0, n, true)
	if sa, sb := scoreOf(ra, rb); sa != pa || sb != pb {
		t.Fatal("the record scores differently")
	}
	if Noise == 0 && (pa != int64(n-1) || pb != int64(5+n-1)) {
		t.Fatalf("tft-alld: %d %d", pa, pb)
	}
	if playerSeed("s", 1, 2, 0, 0) == playerSeed("s", 1, 2, 0, 1) || Len("s", 1, 2, 0) != Len("s", 1, 2, 0) {
		t.Fatal("seeds")
	}
}

// The league with more entries than the field holds: every join plays the field and itself; the field
// never holds more than Field entries; the builder's entry retires first; every other retirement takes the
// entry with the fewest points per move against the field among those that may retire, never one of the
// Protect newest; all matches of the field are stored once and read the same from both sides.
func TestFieldAndRetirement(t *testing.T) {
	strats := []pd.Strategy{tft, allC, allD, coin, grim}
	for done < len(members) { // the 15 programs of 1980
		joinNext()
	}
	const entries = Field + 6
	for k := 0; k < entries; k++ {
		author := "g1test" + strconv.Itoa(k)
		if k == 2 {
			author = "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c" // a builder key
		}
		s := strats[k%len(strats)]
		add(&member{ID: "gno.land/r/" + author + "/e" + strconv.Itoa(k), Name: s.Name() + " " + strconv.Itoa(k), Author: author, Entered: height, strat: s})
	}
	firstRetired := ""
	for done < len(members) {
		i := done
		before := append([]int{}, field...)
		r0 := retired
		joinNext()
		m := members[i]
		if len(field) > Field {
			t.Fatalf("the field holds %d entries", len(field))
		}
		if m.Joined == 0 || m.opps != nil {
			t.Fatalf("%s did not finish joining", m.ID)
		}
		if n := len(m.row) / CellBytes; n != len(before)+15+1 {
			t.Fatalf("%s played %d matches, want %d", m.ID, n, len(before)+16)
		}
		if retired == r0 {
			continue
		}
		all := append(before, i)
		cands := all[:len(all)-Protect]
		lv := append(Live(), 0)[:0]
		for j := 0; j < 15; j++ {
			lv = append(lv, j)
		}
		lv = append(lv, all...)
		want := -1
		for _, c := range cands {
			if builder(members[c].Author) {
				want = c
				break
			}
		}
		if want < 0 {
			var low int64
			for _, c := range cands {
				if s := perMoveIn(c, lv); want < 0 || s < low {
					want, low = c, s
				}
			}
		}
		if members[want].Retired == 0 {
			t.Fatalf("join of %d: %s should have retired (%s)", i, members[want].ID, members[want].Why)
		}
		if firstRetired == "" {
			firstRetired = members[want].ID
		}
	}
	if retired != entries-Field {
		t.Fatalf("%d retired, want %d", retired, entries-Field)
	}
	if !strings.Contains(firstRetired, "g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c") {
		t.Fatalf("the builder's entry did not retire first: %s", firstRetired)
	}
	lv := Live()
	if len(lv) != 15+Field {
		t.Fatalf("the field is %d programs", len(lv))
	}
	for _, a := range lv {
		for _, b := range lv {
			pa, na := Pair(a, b)
			pb, nb := Pair(b, a)
			if na == 0 || na != nb || na < MinLen*Games || na > MaxLen*Games || pa > int64(5*na) || pb > int64(5*nb) {
				t.Fatalf("pair %d %d: %d/%d %d/%d", a, b, pa, na, pb, nb)
			}
		}
	}
	for _, s := range []string{LeagueJSON(), CellsJSON(), MemberJSON(members[len(members)-1].ID), MemberJSON(firstRetired), Render(""), Render("m/" + firstRetired), StuckJSON()} {
		if s == "" {
			t.Fatal("empty JSON")
		}
	}
	if !strings.Contains(MemberJSON(firstRetired), "\"live\":false") || !strings.Contains(Render("m/"+firstRetired), "retired from the field") {
		t.Fatal("the retired entry's page")
	}
	j := MatchJSON(members[len(members)-1].ID, "1980/tft")
	if !strings.Contains(j, "\"agrees\":true") {
		t.Fatal("MatchJSON: " + j[:200])
	}
	// a fixture for tools/claims-s2-test.mjs: the stored matches as the app reads them, and Pair of every two members
	var ps strings.Builder
	for a := 0; a < done; a++ {
		for b := 0; b < done; b++ {
			if p, n := Pair(a, b); n > 0 {
				ps.WriteString(strconv.Itoa(a) + "," + strconv.Itoa(b) + "," + strconv.FormatInt(p, 10) + "," + strconv.Itoa(n) + ";")
			}
		}
	}
	println("FIXTURE-CELLS " + CellsJSON())
	println("FIXTURE-ROWS " + RowsJSON(0, done))
	println("FIXTURE-PAIRS " + ps.String())
	println("joins:", entries, "retired:", retired, "games:", games, "matches:", matches, "CellsJSON bytes:", len(CellsJSON()), "LeagueJSON bytes:", len(LeagueJSON()))
}
