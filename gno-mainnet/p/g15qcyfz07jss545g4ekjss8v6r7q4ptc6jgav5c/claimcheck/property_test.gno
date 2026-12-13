package claimcheck

import "testing"

// rng is a 64-bit linear congruential generator (Knuth's MMIX constants).
type rng struct{ x uint64 }

func (r *rng) n(k int) int {
	r.x = r.x*6364136223846793005 + 1442695040888963407
	return int((r.x >> 33) % uint64(k))
}

// TestPropertyOneWrongStep: for random runs (steps, interval) with one wrong
// step anywhere, the intervals before it agree, the interval holding it
// strikes the claim, and every interval after it (which the claim continues
// correctly from its own wrong state) agrees; an honest claim of the same run
// agrees everywhere.
func TestPropertyOneWrongStep(t *testing.T) {
	r := &rng{x: 1980}
	for trial := 0; trial < 300; trial++ {
		steps := 1 + r.n(120)
		every := 1 + r.n(20)
		bug := 1 + r.n(steps) // step bug-1 is wrong
		b := NewBook(1, 5, 20, 200)
		id, states, leaves := post(b, "p", counter{bug: bug}, steps, every, -1, 1)
		hon, hs, hl := post(b, "q", counter{}, steps, every, -1, 1)
		want := (bug - 1) / every
		for c := 0; c+1 < len(leaves); c++ {
			v := check(b, id, c, states, leaves, 2)
			if (c == want) != v.Struck || (c == want) == v.Agreed {
				t.Fatalf("steps %d every %d bug %d: interval %d gives %+v, want a strike only at %d", steps, every, bug, c, v, want)
			}
			if !check(b, hon, c, hs, hl, 2).Agreed {
				t.Fatalf("steps %d every %d: honest interval %d disagrees", steps, every, c)
			}
		}
		if b.Status(id, 2) != Struck || b.Get(id).Interval != want || b.Status(hon, 6) != Final {
			t.Fatal("statuses")
		}
	}
}

// TestPropertyMerkleRandom: random leaves, every proof verifies and a proof
// for one leaf never verifies another leaf at the same index.
func TestPropertyMerkleRandom(t *testing.T) {
	r := &rng{x: 1984}
	for trial := 0; trial < 60; trial++ {
		n := 1 + r.n(100)
		leaves := make([][]byte, n)
		for i := range leaves {
			leaves[i] = Leaf(i, []byte{byte(r.n(256)), byte(r.n(256))})
		}
		root := Root(leaves)
		c := r.n(n)
		if !Verify(root, leaves[c], c, n, Proof(leaves, c)) {
			t.Fatal("true path")
		}
		other := Leaf(c, []byte{1, 2, 3})
		if !equal(other, leaves[c]) && Verify(root, other, c, n, Proof(leaves, c)) {
			t.Fatal("false leaf")
		}
	}
}
