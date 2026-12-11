package league

import (
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
)

// Unit tests of the noisy league's match code: the misread draw, one game's play, the stored results.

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

// SplitMix64 from state 0: the first three outputs of the reference generator (Vigna's splitmix64.c),
// 0xe220a8397b1dcdaf, 0x6e789e6aa1b965f4, 0x06c45d188009454f. misread's sequence is splitmix(base + (t+1)*gamma).
func TestSplitMixVectors(t *testing.T) {
	want := []uint64{0xe220a8397b1dcdaf, 0x6e789e6aa1b965f4, 0x06c45d188009454f}
	for k, w := range want {
		if got := splitmix(uint64(k+1) * 0x9e3779b97f4a7c15); got != w {
			t.Fatalf("output %d: %x, want %x", k+1, got, w)
		}
		if misread(0, k) != (w%10000 < Noise) {
			t.Fatalf("misread(0, %d) does not follow output %d", k, k+1)
		}
	}
}

// About 1% of moves are misread: 200,000 draws give 2,000 expected, standard deviation 44.5; the bounds are 4.5 deviations.
func TestMisreadRate(t *testing.T) {
	n := 0
	for s := 0; s < 4; s++ {
		base := word(hash("rate|" + string(rune('a'+s))))
		for k := 0; k < 50000; k++ {
			if misread(base, k) {
				n++
			}
		}
	}
	if n < 1800 || n > 2200 {
		t.Fatalf("%d misreads in 200,000 moves, expected about 2,000", n)
	}
}

func TestMoveHelpers(t *testing.T) {
	if seen(pd.C, false) != pd.C || seen(pd.D, false) != pd.D || seen(pd.C, true) != pd.D || seen(pd.D, true) != pd.C {
		t.Fatal("seen")
	}
	if letter(pd.C, false) != 'C' || letter(pd.D, false) != 'D' || letter(pd.C, true) != 'c' || letter(pd.D, true) != 'd' {
		t.Fatal("letter")
	}
	if norm(pd.C) != pd.C || norm(pd.D) != pd.D || norm(pd.Move(7)) != pd.D {
		t.Fatal("norm")
	}
	if moveOf('C') != pd.C || moveOf('c') != pd.C || moveOf('D') != pd.D || moveOf('d') != pd.D {
		t.Fatal("moveOf")
	}
	if string(letters([]pd.Move{pd.C, pd.D, pd.D, pd.C})) != "CDDC" {
		t.Fatal("letters")
	}
	if string(upper([]byte("cDdC"))) != "CDDC" {
		t.Fatal("upper")
	}
	if a, b := scoreOf([]byte("CCDD"), []byte("CDCD")); a != 3+0+5+1 || b != 3+5+0+1 {
		t.Fatalf("scoreOf %d %d", a, b)
	}
}

// One game of Tit for Tat against Tit for Tat with noise: the misreads in the record are exactly the draw's,
// each side copies the move it saw, the points are those of the moves as played, and the game is the
// same when played again.
func TestPlayTitForTatEcho(t *testing.T) {
	total := 0
	for _, seed := range []string{"a", "b", "c", "d", "e", "f"} {
		for g := 0; g < Games; g++ {
			n := Len(seed, 3, 7, g)
			pa, pb, ra, rb := play(tft, tft, seed, 3, 7, g, n, true)
			if len(ra) != n || len(rb) != n {
				t.Fatalf("%d and %d moves recorded, want %d", len(ra), len(rb), n)
			}
			na, nb := noiseBase(seed, 3, 7, g, 0), noiseBase(seed, 3, 7, g, 1)
			for k := 0; k < n; k++ {
				if (ra[k] >= 'a') != misread(nb, k) || (rb[k] >= 'a') != misread(na, k) {
					t.Fatalf("seed %s game %d move %d: the record's misreads differ from the draw", seed, g, k)
				}
				if ra[k] >= 'a' {
					total++
				}
				if k+1 < n {
					sawA, sawB := seen(moveOf(ra[k]), misread(nb, k)), seen(moveOf(rb[k]), misread(na, k))
					if moveOf(rb[k+1]) != sawA || moveOf(ra[k+1]) != sawB {
						t.Fatalf("seed %s game %d move %d: Tit for Tat did not copy what it saw", seed, g, k)
					}
				}
			}
			if moveOf(ra[0]) != pd.C || moveOf(rb[0]) != pd.C {
				t.Fatal("Tit for Tat opens with C")
			}
			ua, ub := upper(append([]byte{}, ra...)), upper(append([]byte{}, rb...))
			if sa, sb := scoreOf(ua, ub); sa != pa || sb != pb {
				t.Fatalf("points %d %d, the record scores %d %d", pa, pb, sa, sb)
			}
			qa, qb, xa, xb := play(tft, tft, seed, 3, 7, g, n, false)
			if qa != pa || qb != pb || xa != nil || xb != nil {
				t.Fatal("the same game played again without the record differs")
			}
		}
	}
	if total < 10 || total > 200 {
		t.Fatalf("%d misreads of side 0 in 30 games: expected about 45", total)
	}
}

// Points count the moves as played, not as seen: Always Defect against Always Cooperate earns 5 a move,
// whatever is misread.
func TestPlayPointsAsPlayed(t *testing.T) {
	n := 150
	pa, pb, ra, rb := play(allD, allC, "x", 0, 1, 2, n, true)
	if pa != int64(5*n) || pb != 0 {
		t.Fatalf("points %d %d", pa, pb)
	}
	if strings.ToUpper(string(ra)) != strings.Repeat("D", n) || strings.ToUpper(string(rb)) != strings.Repeat("C", n) {
		t.Fatal("moves")
	}
}

func TestSeedsDiffer(t *testing.T) {
	seen := map[uint64]bool{}
	for g := 0; g < Games; g++ {
		for side := 0; side < 2; side++ {
			for _, x := range []uint64{noiseBase("s", 1, 2, g, side), playerSeed("s", 1, 2, g, side)} {
				if seen[x] {
					t.Fatalf("game %d side %d: a seed repeats", g, side)
				}
				seen[x] = true
			}
		}
	}
	if noiseBase("s", 1, 2, 0, 0) != noiseBase("s", 1, 2, 0, 0) || Len("s", 1, 2, 0) != Len("s", 1, 2, 0) {
		t.Fatal("not deterministic")
	}
}

// Every length from MinLen to MaxLen occurs, and no other (5,000 draws: each of the 100 lengths is missed
// with probability below 1e-21).
func TestLenRange(t *testing.T) {
	hit := map[int]bool{}
	for k := 0; k < 1000; k++ {
		for g := 0; g < Games; g++ {
			n := Len("len"+string(rune('a'+k%26))+string(rune('a'+k/26)), 2, 9, g)
			if n < MinLen || n > MaxLen {
				t.Fatalf("length %d", n)
			}
			hit[n] = true
		}
	}
	if len(hit) != MaxLen-MinLen+1 {
		t.Fatalf("%d of %d lengths occur", len(hit), MaxLen-MinLen+1)
	}
}

// A match's stored result is the sum of its games: points and moves in 2 bytes each, both directions.
func TestCellsAddUp(t *testing.T) {
	oc, om, og, ong := cells, matches, games, nextG
	defer func() { cells, matches, games, nextG = oc, om, og, ong }()
	cells = make([][]byte, 3)
	matches, games = 0, 0
	for g := 0; g < Games; g++ {
		nextG = g
		record(2, 0, 300, 400, 199)
		record(2, 2, 7, 500, 120)
	}
	if p, n := cell(2, 0); p != 2000 || n != 995 {
		t.Fatalf("cell(2, 0) = %d, %d", p, n)
	}
	if p, n := cell(0, 2); p != 1500 || n != 995 {
		t.Fatalf("cell(0, 2) = %d, %d", p, n)
	}
	if p, n := cell(2, 2); p != 2500 || n != 600 {
		t.Fatalf("cell(2, 2) = %d, %d", p, n)
	}
	if p, n := cell(1, 0); p != 0 || n != 0 {
		t.Fatalf("cell(1, 0) = %d, %d", p, n)
	}
	if games != 2*Games || matches != 2 {
		t.Fatalf("games %d matches %d", games, matches)
	}
}

// The misread draws for t < 3000 at three bases, computed apart with arbitrary-precision integers
// (JavaScript BigInt: splitmix64(base + (t+1) * 0x9e3779b97f4a7c15) mod 10000 < 100). At base 0, t = 1753
// draws exactly 100 (not a misread) and t = 1156 draws 99 (a misread).
var misreadVectors = []struct {
	base uint64
	ts   []int
}{
	{0x0, []int{105, 255, 378, 428, 477, 596, 790, 800, 808, 931, 999, 1055, 1156, 1180, 1191, 1391, 1415, 1546, 1584, 1651, 1996, 2095, 2159, 2181, 2260, 2452, 2527, 2658, 2809, 2815}},
	{0x0123456789abcdef, []int{218, 275, 315, 362, 466, 485, 551, 560, 575, 648, 703, 866, 1093, 1256, 1304, 1341, 1465, 1469, 1516, 1540, 1598, 1672, 1674, 1704, 1764, 1776, 1826, 1958, 1987, 2006, 2029, 2350, 2367, 2544, 2668, 2678, 2850}},
	{0xfedcba9876543210, []int{301, 311, 471, 523, 758, 773, 844, 1031, 1045, 1154, 1191, 1193, 1374, 1403, 1422, 1497, 1517, 1677, 1687, 1827, 1841, 1993, 2020, 2065, 2679, 2680, 2717, 2824, 2966}},
}

func TestMisreadVectors(t *testing.T) {
	for _, v := range misreadVectors {
		want := map[int]bool{}
		for _, k := range v.ts {
			want[k] = true
		}
		for k := 0; k < 3000; k++ {
			if misread(v.base, k) != want[k] {
				t.Fatalf("misread(%x, %d) = %v", v.base, k, !want[k])
			}
		}
	}
	gamma := uint64(0x9e3779b97f4a7c15)
	if splitmix(1754*gamma)%10000 != Noise || misread(0, 1753) {
		t.Fatal("a draw of exactly Noise is not a misread")
	}
	if splitmix(1157*gamma)%10000 != Noise-1 || !misread(0, 1156) {
		t.Fatal("a draw of Noise-1 is a misread")
	}
}

var (
	coin = pd.Simple("coin", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move { return pd.Choose(r, 0.5) })
	// alt alternates by its own history's length: C on even moves, D on odd ones.
	alt = pd.Simple("alt", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
		if len(mine)%2 == 0 {
			return pd.C
		}
		return pd.D
	})
	// stft is Suspicious Tit for Tat: D first, then the move it saw.
	stft = pd.Simple("stft", func(mine, theirs []pd.Move, r *pd.Rand) pd.Move {
		if len(theirs) == 0 {
			return pd.D
		}
		return theirs[len(theirs)-1]
	})
)

// Each side's player gets its own seed: a random program's moves are those of a player made apart with
// that side's playerSeed, and the two sides' streams differ.
func TestPlayPlayerSeeds(t *testing.T) {
	n := 160
	_, _, ra, rb := play(coin, coin, "seeds", 4, 1, 3, n, true)
	ua, ub := upper(append([]byte{}, ra...)), upper(append([]byte{}, rb...))
	pa, pb := coin.NewPlayer(Told, playerSeed("seeds", 4, 1, 3, 0)), coin.NewPlayer(Told, playerSeed("seeds", 4, 1, 3, 1))
	var wa, wb []byte
	for k := 0; k < n; k++ {
		wa = append(wa, letter(pa.Move(nil, nil), false))
		wb = append(wb, letter(pb.Move(nil, nil), false))
	}
	if string(ua) != string(wa) || string(ub) != string(wb) {
		t.Fatal("a side's moves are not those of its own seed")
	}
	if string(ua) == string(ub) {
		t.Fatal("both sides drew the same moves")
	}
}

// Histories start empty and grow by one move a turn: a program that reads its own history's length
// alternates C, D from the first move, and Suspicious Tit for Tat opens with D.
func TestPlayHistories(t *testing.T) {
	n := 120
	_, _, ra, rb := play(alt, stft, "hist", 0, 0, 1, n, true)
	for k := 0; k < n; k++ {
		w := byte('C')
		if k%2 == 1 {
			w = 'D'
		}
		if upper([]byte{ra[k]})[0] != w {
			t.Fatalf("move %d of the alternating program is %c", k, ra[k])
		}
	}
	if moveOf(rb[0]) != pd.D {
		t.Fatal("Suspicious Tit for Tat opens with D")
	}
	// the same with the sides swapped
	_, _, ra, rb = play(stft, alt, "hist", 0, 0, 1, n, true)
	for k := 0; k < n; k++ {
		w := byte('C')
		if k%2 == 1 {
			w = 'D'
		}
		if upper([]byte{rb[k]})[0] != w {
			t.Fatalf("move %d of the alternating program (side 1) is %c", k, rb[k])
		}
	}
	if moveOf(ra[0]) != pd.D {
		t.Fatal("Suspicious Tit for Tat opens with D (side 0)")
	}
}

// Stored rows grow without losing what they hold: a row reaches column j when j is written, entry i's own
// row is at least i+1 cells wide once it has played, and reading past a row's end gives nothing.
func TestCellsGrow(t *testing.T) {
	oc, om, og, ong := cells, matches, games, nextG
	defer func() { cells, matches, games, nextG = oc, om, og, ong }()
	cells = make([][]byte, 4)
	nextG = 0
	addCell(0, 0, 5, 1)
	addCell(0, 3, 7, 2)
	if p, m := cell(0, 0); p != 5 || m != 1 {
		t.Fatalf("cell(0, 0) after growing the row: %d, %d", p, m)
	}
	if p, m := cell(0, 3); p != 7 || m != 2 || len(cells[0]) != CellBytes*4 {
		t.Fatalf("cell(0, 3) = %d, %d; row %d bytes", p, m, len(cells[0]))
	}
	addCell(3, 0, 9, 3)
	record(3, 1, 11, 13, 100)
	if len(cells[3]) != CellBytes*4 {
		t.Fatalf("row 3 is %d bytes after entry 3 played, want %d", len(cells[3]), CellBytes*4)
	}
	if p, m := cell(3, 0); p != 9 || m != 3 {
		t.Fatalf("cell(3, 0) after record grew the row: %d, %d", p, m)
	}
	if p, m := cell(3, 1); p != 13 || m != 100 {
		t.Fatalf("cell(3, 1) = %d, %d", p, m)
	}
	if p, m := cell(1, 3); p != 11 || m != 100 {
		t.Fatalf("cell(1, 3) = %d, %d", p, m)
	}
	if p, m := cell(2, 3); p != 0 || m != 0 {
		t.Fatalf("cell of an empty row: %d, %d", p, m)
	}
	cells[2] = make([]byte, CellBytes)
	if p, m := cell(2, 3); p != 0 || m != 0 {
		t.Fatalf("cell past a row's end: %d, %d", p, m)
	}
}
