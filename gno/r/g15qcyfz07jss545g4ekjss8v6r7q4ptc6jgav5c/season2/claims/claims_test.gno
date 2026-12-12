package claims

import (
	"encoding/hex"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/claimcheck"
	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
)

// Programs that left the field leave the state: a nonzero share is dropped first (the others grow in
// proportion), a zero share is removed as it is; the rest keep their order, peaks and generations.
func TestAfterParentRemoves(t *testing.T) {
	one := replicator.One
	sh := []uint64{one / 10 * 3, one / 10 * 2, one / 10, one - one/10*6, 0}
	pk := []uint64{one / 2, one / 3, one / 4, one / 5, one / 100}
	pg := []int{10, 20, 30, 40, 50}
	bl := []int{-1, -1, -1, -1, 900}
	start := fresh(5)
	final := encode(sh, pk, pg, bl)
	id := book.Post(claimcheck.Post{Topic: "clean/population/0", Poster: address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq"), Bond: MinBond, Height: 1,
		Start: start, Final: final, Steps: 1, Every: 1, Leaves: [][]byte{claimcheck.Leaf(0, start), claimcheck.Leaf(1, final)}, Parent: -1})
	metas = append(metas, &meta{World: "clean", Kind: "population", L: -1, Seq: 0, Members: []int{0, 1, 2, 20, 21}, Base: 0, Next: 22})
	st, ms, dropped := afterParent("clean", id, 1, []int{2, 21})
	if len(ms) != 3 || ms[0] != 0 || ms[1] != 1 || ms[2] != 20 || len(dropped) != 2 || dropped[0] != 2 || dropped[1] != 21 {
		t.Fatalf("members %v dropped %v", ms, dropped)
	}
	want := []uint64{sh[0], sh[1], sh[2], sh[3], 0}
	replicator.Drop(want, 2)
	if len(st.sh) != 3 || st.sh[0] != want[0] || st.sh[1] != want[1] || st.sh[2] != want[3] || replicator.Sum(st.sh) != one {
		t.Fatalf("shares %v", st.sh)
	}
	if st.pk[2] != pk[3] || st.pg[2] != 40 || st.bl[2] != -1 {
		t.Fatal("peaks")
	}
	st2, _, d2 := afterParent("clean", id, 1, []int{})
	if len(st2.sh) != 5 || len(d2) != 0 {
		t.Fatal("nothing gone")
	}
	println("removed:", hex.EncodeToString(encode(st.sh, st.pk, st.pg, st.bl)))
}
