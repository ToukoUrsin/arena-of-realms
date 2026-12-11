package ecology

import (
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
)

func TestOrderTies(t *testing.T) {
	r := newRun(15, "gno.land/r/g1test/x", "X", "", false)
	for k := range r.shares {
		r.shares[k] = 0
	}
	r.shares[3], r.shares[7] = replicator.One/2, replicator.One/2 // a tie: lower index first
	r.below[0], r.below[1], r.below[2] = 40, 90, 20               // extinct later ranks higher
	o := r.order()
	if o[0] != 3 || o[1] != 7 {
		t.Fatalf("shares first, lower index on a tie: %v", o)
	}
	if o[2] != 4 {
		t.Fatalf("not extinct ranks above extinct at the same share: %v", o)
	}
	if r.rank(1) != 14 || r.rank(0) != 15 || r.rank(2) != 16 {
		t.Fatalf("extinct later ranks higher: %d %d %d", r.rank(1), r.rank(0), r.rank(2))
	}
}

func TestOrd(t *testing.T) {
	for n, w := range map[int]string{1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 11: "11th", 12: "12th", 13: "13th", 16: "16th", 21: "21st"} {
		if ord(n) != w {
			t.Fatalf("ord(%d) = %s", n, ord(n))
		}
	}
}

func TestStepRecords(t *testing.T) {
	r := newRun(15, "gno.land/r/g1test/x", "X", "", false)
	pay := make([][]uint64, Size)
	for a := range pay {
		pay[a] = make([]uint64, Size)
		for b := range pay[a] {
			pay[a][b] = 3 * replicator.PayOne
		}
	}
	pay[Legends][0] = 5 * replicator.PayOne // the entry does better against Tit for Tat
	for r.gen < 20 {
		r.step(pay)
	}
	if len(r.hist) != 3 {
		t.Fatalf("records at 0, 10 and 20: %d", len(r.hist))
	}
	if r.shares[Legends] <= r.shares[1] || r.peakGen[Legends] != 20 {
		t.Fatalf("the entry should grow: %d vs %d, peak at %d", r.shares[Legends], r.shares[1], r.peakGen[Legends])
	}
	if replicator.Sum(r.shares) != replicator.One {
		t.Fatal("shares must sum to One")
	}
}
