package ecoleague

import (
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
)

// Unit tests of the clean league's match code: one match's play, its length, the stored results.

var (
	tft  = pd.Simple("tft", tftMove)
	allC = pd.Simple("allc", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.C })
	allD = pd.Simple("alld", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.D })
)

func tftMove(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
	if len(theirs) == 0 {
		return pd.C
	}
	return theirs[len(theirs)-1]
}

func TestMoveHelpers(t *testing.T) {
	if norm(pd.C) != pd.C || norm(pd.D) != pd.D || norm(pd.Move(7)) != pd.D {
		t.Fatal("norm")
	}
	if moveOf('C') != pd.C || moveOf('D') != pd.D {
		t.Fatal("moveOf")
	}
	if string(letters([]pd.Move{pd.C, pd.D, pd.D, pd.C})) != "CDDC" {
		t.Fatal("letters")
	}
	if a, b := scoreOf([]byte("CCDD"), []byte("CDCD")); a != 3+0+5+1 || b != 3+5+0+1 {
		t.Fatalf("scoreOf %d %d", a, b)
	}
}

// Without noise: Tit for Tat against itself cooperates throughout (3 a move each); against Always Defect it
// loses only the first move (0 then 1s, the defector 5 then 1s); the record scores to the same points;
// side 0 is j and side 1 is i.
func TestPlayKnownMatches(t *testing.T) {
	for _, n := range []int{MinLen, 137, MaxLen} {
		pa, pb, ra, rb := play(tft, tft, "s", 0, 1, n, true)
		if pa != int64(3*n) || pb != int64(3*n) || string(ra) != strings.Repeat("C", n) || string(rb) != strings.Repeat("C", n) {
			t.Fatalf("tft-tft %d: %d %d", n, pa, pb)
		}
		pa, pb, ra, rb = play(tft, allD, "s", 0, 1, n, true)
		if pa != int64(n-1) || pb != int64(5+n-1) || string(ra) != "C"+strings.Repeat("D", n-1) || string(rb) != strings.Repeat("D", n) {
			t.Fatalf("tft-alld %d: %d %d %s", n, pa, pb, ra[:3])
		}
		if sa, sb := scoreOf(ra, rb); sa != pa || sb != pb {
			t.Fatal("the record scores differently")
		}
		qa, qb, xa, xb := play(allD, allC, "s", 0, 1, n, false)
		if qa != int64(5*n) || qb != 0 || xa != nil || xb != nil {
			t.Fatal("alld-allc")
		}
	}
}

func TestSeedsDiffer(t *testing.T) {
	if playerSeed("s", 1, 2, 0) == playerSeed("s", 1, 2, 1) || playerSeed("s", 1, 2, 0) == playerSeed("s", 1, 3, 0) || playerSeed("s", 1, 2, 0) != playerSeed("s", 1, 2, 0) {
		t.Fatal("player seeds")
	}
}

// Every length from MinLen to MaxLen occurs, and no other.
func TestLenRange(t *testing.T) {
	hit := map[int]bool{}
	for k := 0; k < 5000; k++ {
		n := Len("len"+string(rune('a'+k%26))+string(rune('a'+k/26%26))+string(rune('a'+k/676)), 2, 9)
		if n < MinLen || n > MaxLen {
			t.Fatalf("length %d", n)
		}
		hit[n] = true
	}
	if len(hit) != MaxLen-MinLen+1 {
		t.Fatalf("%d of %d lengths occur", len(hit), MaxLen-MinLen+1)
	}
}

// A stored result: points in 2 bytes, moves in 1, both directions; a joiner's first result makes its row.
func TestCells(t *testing.T) {
	oc, om := cells, matches
	defer func() { cells, matches = oc, om }()
	cells = make([][]byte, 3)
	matches = 0
	record(2, 0, 300, 597, 199)
	record(2, 1, 0, 995, 199)
	record(2, 2, 450, 450, 150)
	if p, n := cell(2, 0); p != 597 || n != 199 {
		t.Fatalf("cell(2, 0) = %d, %d", p, n)
	}
	if p, n := cell(0, 2); p != 300 || n != 199 {
		t.Fatalf("cell(0, 2) = %d, %d", p, n)
	}
	if p, n := cell(2, 1); p != 995 || n != 199 {
		t.Fatalf("cell(2, 1) = %d, %d", p, n)
	}
	if p, n := cell(2, 2); p != 450 || n != 150 {
		t.Fatalf("cell(2, 2) = %d, %d", p, n)
	}
	if p, n := cell(1, 0); p != 0 || n != 0 {
		t.Fatalf("cell(1, 0) = %d, %d", p, n)
	}
	if matches != 3 {
		t.Fatalf("matches %d", matches)
	}
}

var coin = pd.Simple("coin", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.Choose(r, 0.5) })

// Each side's player gets its own seed: a random program's moves are those of a player made apart with
// that side's playerSeed, and the two sides' streams differ.
func TestPlayPlayerSeeds(t *testing.T) {
	n := 160
	_, _, ra, rb := play(coin, coin, "seeds", 4, 1, n, true)
	pa, pb := coin.NewPlayer(Told, playerSeed("seeds", 4, 1, 0)), coin.NewPlayer(Told, playerSeed("seeds", 4, 1, 1))
	var wa, wb []pd.Move
	for k := 0; k < n; k++ {
		wa = append(wa, pa.Move(nil, nil))
		wb = append(wb, pb.Move(nil, nil))
	}
	if string(ra) != string(letters(wa)) || string(rb) != string(letters(wb)) {
		t.Fatal("a side's moves are not those of its own seed")
	}
	if string(ra) == string(rb) {
		t.Fatal("both sides drew the same moves")
	}
}

// Rows grow one column at a time without losing what they hold; entry i's first result makes its row
// i+1 cells wide; reading past a row's end gives nothing.
func TestCellsGrow(t *testing.T) {
	oc, om := cells, matches
	defer func() { cells, matches = oc, om }()
	cells = make([][]byte, 4)
	matches = 0
	if p, n := cell(0, 0); p != 0 || n != 0 {
		t.Fatalf("cell of an empty row: %d, %d", p, n)
	}
	set(0, 0, 5, 1)
	set(0, 3, 7, 2)
	if p, n := cell(0, 0); p != 5 || n != 1 {
		t.Fatalf("cell(0, 0) after growing the row: %d, %d", p, n)
	}
	if p, n := cell(0, 3); p != 7 || n != 2 || len(cells[0]) != 12 {
		t.Fatalf("cell(0, 3) = %d, %d; row %d bytes", p, n, len(cells[0]))
	}
	for j := 0; j < 3; j++ {
		set(1, j, int64(10+j), 100+j)
		if len(cells[1]) != 3*(j+1) {
			t.Fatalf("row 1 is %d bytes after column %d", len(cells[1]), j)
		}
		if p, n := cell(1, 3); p != 0 || n != 0 {
			t.Fatalf("cell past the row's end (%d bytes): %d, %d", len(cells[1]), p, n)
		}
	}
	set(1, 3, 13, 103)
	for j := 0; j < 4; j++ {
		if p, n := cell(1, j); p != int64(10+j) || n != 100+j {
			t.Fatalf("cell(1, %d) = %d, %d", j, p, n)
		}
	}
	record(3, 1, 21, 22, 150)
	if len(cells[3]) != 12 {
		t.Fatalf("row 3 is %d bytes after entry 3's first result, want 12", len(cells[3]))
	}
	if p, n := cell(3, 1); p != 22 || n != 150 {
		t.Fatalf("cell(3, 1) = %d, %d", p, n)
	}
	if p, n := cell(1, 3); p != 21 || n != 150 {
		t.Fatalf("cell(1, 3) = %d, %d", p, n)
	}
}
