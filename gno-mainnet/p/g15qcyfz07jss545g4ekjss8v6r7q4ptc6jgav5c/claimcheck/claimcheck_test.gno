package claimcheck

import (
	"encoding/hex"
	"strings"
	"testing"
)

// counter is a toy machine: the state is 8 bytes, a big-endian count, and
// step i adds i+1 (so n steps from 0 give n(n+1)/2). bug, when positive,
// adds 1 more at step bug-1: a machine that goes wrong once.
type counter struct{ bug int }

func (m counter) Step(i int, s []byte) []byte {
	v := get(s) + uint64(i) + 1
	if m.bug > 0 && i == m.bug-1 {
		v++
	}
	return put(v)
}

// runner is counter with a Run of its own.
type runner struct {
	counter
	runs *int
}

func (m runner) Run(i, n int, s []byte) []byte {
	*m.runs++
	for k := 0; k < n; k++ {
		s = m.Step(i+k, s)
	}
	return s
}

func get(s []byte) uint64 {
	if len(s) != 8 {
		panic("counter: bad state")
	}
	var v uint64
	for _, b := range s {
		v = v<<8 | uint64(b)
	}
	return v
}

func put(v uint64) []byte {
	b := make([]byte, 8)
	for i := 7; i >= 0; i-- {
		b[i] = byte(v)
		v >>= 8
	}
	return b
}

// claim runs m from start and returns the checkpoint states and leaves.
func claim(m Machine, start []byte, steps, every int) ([][]byte, [][]byte) {
	n := Points(steps, every)
	states := [][]byte{start}
	s := start
	for c := 1; c < n; c++ {
		from, to := At(c-1, steps, every), At(c, steps, every)
		s = Run(m, from, to-from, s)
		states = append(states, s)
	}
	leaves := make([][]byte, n)
	for c, st := range states {
		leaves[c] = Leaf(c, st)
	}
	return states, leaves
}

const (
	alice = address("g1alice")
	bob   = address("g1bob")
)

func post(b *Book, topic string, m Machine, steps, every, parent int, h int64) (int, [][]byte, [][]byte) {
	states, leaves := claim(m, put(0), steps, every)
	id := b.Post(Post{Topic: topic, Poster: alice, Bond: 100, Height: h, Start: put(0), Final: states[len(states)-1],
		Steps: steps, Every: every, Leaves: leaves, Parent: parent})
	return id, states, leaves
}

func check(b *Book, id, c int, states, leaves [][]byte, h int64) Verdict {
	return b.Check(id, c, states[c], Proof(leaves, c), leaves[c+1], Proof(leaves, c+1), counter{}, h, bob)
}

func mustPanic(t *testing.T, want string, f func()) {
	t.Helper()
	defer func() {
		r := recover()
		if r == nil {
			t.Fatalf("no panic, want %q", want)
		}
		if s, _ := r.(string); !strings.Contains(s, want) {
			t.Fatalf("panic %v, want %q", r, want)
		}
	}()
	f()
}

func TestMerkleEverySize(t *testing.T) {
	for n := 1; n <= 70; n++ {
		leaves := make([][]byte, n)
		for i := range leaves {
			leaves[i] = Leaf(i, []byte{byte(i), byte(n)})
		}
		root := Root(leaves)
		for c := 0; c < n; c++ {
			p := Proof(leaves, c)
			if !Verify(root, leaves[c], c, n, p) {
				t.Fatalf("n=%d c=%d: a true path fails", n, c)
			}
			bad := append([]byte{}, leaves[c]...)
			bad[c%32] ^= 1
			if Verify(root, bad, c, n, p) {
				t.Fatalf("n=%d c=%d: a changed leaf passes", n, c)
			}
			if n > 1 {
				if Verify(root, leaves[c], (c+1)%n, n, p) {
					t.Fatalf("n=%d c=%d: the leaf passes at another index", n, c)
				}
				if Verify(root, leaves[c], c, n, p[:len(p)-1]) {
					t.Fatalf("n=%d c=%d: a short path passes", n, c)
				}
				q := make([][]byte, len(p))
				copy(q, p)
				q[0] = leaves[c]
				if Verify(root, leaves[c], c, n, q) && !equal(p[0], leaves[c]) {
					t.Fatalf("n=%d c=%d: a changed path passes", n, c)
				}
			}
			if Verify(root, leaves[c], c, n, append(p, root)) {
				t.Fatalf("n=%d c=%d: a long path passes", n, c)
			}
		}
		if Verify(root, leaves[0], -1, n, nil) || Verify(root, leaves[0], n, n, nil) || Verify(root, leaves[0][:31], 0, n, Proof(leaves, 0)) {
			t.Fatalf("n=%d: out of range or short leaf passes", n)
		}
	}
	if n1 := [][]byte{Leaf(0, nil)}; !equal(Root(n1), n1[0]) || len(Proof(n1, 0)) != 0 {
		t.Fatal("one leaf is not its own root")
	}
	mustPanic(t, "no leaves", func() { Root(nil) })
	mustPanic(t, "no such leaf", func() { Proof([][]byte{Leaf(0, nil)}, 1) })
	mustPanic(t, "no such leaf", func() { Proof([][]byte{Leaf(0, nil)}, -1) })
	mustPanic(t, "negative", func() { Leaf(-1, nil) })
}

func TestLeafAndNodeKnown(t *testing.T) {
	// sha256(00 0000000000000003 || sha256("abc")), computed with node's crypto module
	if got := hex.EncodeToString(Leaf(3, []byte("abc"))); got != "49ea68b811a9c8c79aeafa446dbcaf877a868a6940cf5670fa2cdbd73081511f" {
		t.Fatalf("Leaf(3, abc) = %s", got)
	}
	if got := hex.EncodeToString(Root([][]byte{Leaf(0, []byte("a")), Leaf(1, []byte("b")), Leaf(2, []byte("c"))})); got != "4708dc4d8c545af2ec86e386d2193dfacb85984fcab05dbea25cb196e2fd88d4" {
		t.Fatalf("root of a, b, c = %s", got)
	}
	if equal(Leaf(0, []byte("x")), Leaf(1, []byte("x"))) {
		t.Fatal("a leaf does not depend on its index")
	}
	// every byte of the index counts (all 8 bytes of the big-endian index differ here)
	if got := hex.EncodeToString(Leaf(0x0102030405060708, []byte("abc"))); got != "0d6ad0cc26eda4496d7ae5eb210ed8a20bdeb117c552f8c07bfd99eb4a67f5af" {
		t.Fatalf("Leaf(0x0102030405060708, abc) = %s", got)
	}
}

func TestPointsAt(t *testing.T) {
	for _, x := range [][4]int{{1000, 50, 21, 1000}, {1000, 25, 41, 1000}, {7, 3, 4, 7}, {1, 1, 2, 1}, {5, 10, 2, 5}} {
		if Points(x[0], x[1]) != x[2] || At(x[2]-1, x[0], x[1]) != x[3] || At(0, x[0], x[1]) != 0 {
			t.Fatalf("Points/At %v", x)
		}
	}
	if At(2, 7, 3) != 6 || At(9, 7, 3) != 7 {
		t.Fatal("At")
	}
}

func TestHonestClaimAgreesEverywhere(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{}, 103, 10, -1, 5)
	if get(b.Get(id).Final) != 103*104/2 || b.Get(id).Points != 12 {
		t.Fatal("final state or points")
	}
	for c := 0; c+1 < len(leaves); c++ {
		if v := check(b, id, c, states, leaves, 6); !v.Agreed || v.Struck || v.Late || v.Payout != 0 {
			t.Fatalf("interval %d: %+v", c, v)
		}
	}
	cl := b.Get(id)
	if cl.Checks != 11 || cl.LastCheck != 6 || b.Status(id, 14) != Open || b.Status(id, 15) != Final {
		t.Fatalf("checks %d, status %s/%s", cl.Checks, b.Status(id, 14), b.Status(id, 15))
	}
	if b.Settled("t/1", 14) != -1 || b.Settled("t/1", 15) != id || b.Latest("t/1") != id || b.Latest("t/2") != -1 {
		t.Fatal("Settled/Latest")
	}
	mustPanic(t, "open until block 15", func() { b.Release(id, 14) })
	to, bond := b.Release(id, 15)
	if to != alice || bond != 100 || b.Get(id).Released != 15 {
		t.Fatal("release")
	}
	mustPanic(t, "went back already", func() { b.Release(id, 16) })
}

func TestWrongClaimIsStruck(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{bug: 37}, 103, 10, -1, 5) // step 36 is wrong: interval 3
	child, _, _ := post(b, "t/2", counter{}, 20, 10, id, 6)
	grand, _, _ := post(b, "t/3", counter{}, 20, 10, child, 7)
	other, _, _ := post(b, "t/4", counter{}, 20, 10, -1, 7)
	for c := 0; c < 3; c++ {
		if !check(b, id, c, states, leaves, 8).Agreed {
			t.Fatalf("interval %d before the bug disagrees", c)
		}
	}
	v := check(b, id, 3, states, leaves, 9)
	if !v.Struck || v.Agreed || v.Payout != 100 || v.To != bob || len(v.Voided) != 2 || v.Voided[0] != child || v.Voided[1] != grand {
		t.Fatalf("strike: %+v", v)
	}
	cl := b.Get(id)
	if cl.StruckAt != 9 || cl.Challenger != bob || cl.Interval != 3 || b.Status(id, 100) != Struck {
		t.Fatal("struck claim's record")
	}
	if b.Status(child, 100) != Void || b.Status(grand, 100) != Void || b.Get(grand).VoidBy != id || b.Status(other, 100) != Final {
		t.Fatal("void marks")
	}
	// the claim's later intervals start from its own (wrong) states, which the machine continues correctly
	for c := 4; c+1 < len(leaves); c++ {
		if !check(b, id, c, states, leaves, 10).Agreed {
			t.Fatalf("interval %d after the bug disagrees", c)
		}
	}
	if w := check(b, id, 3, states, leaves, 10); w.Struck || !w.Late {
		t.Fatalf("a second strike: %+v", w)
	}
	mustPanic(t, "was struck", func() { b.Release(id, 100) })
	if to, bond := b.Release(child, 100); to != alice || bond != 100 {
		t.Fatal("a void claim's bond")
	}
	mustPanic(t, "struck or void", func() { post(b, "t/5", counter{}, 5, 5, child, 11) })
	// the topic is free again after a strike, and a true claim takes it
	id2, _, _ := post(b, "t/1", counter{}, 103, 10, -1, 12)
	if b.Latest("t/1") != id2 || b.Status(id2, 12) != Open {
		t.Fatal("repost")
	}
}

func TestLateWrongIntervalIsNotStruck(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{bug: 5}, 20, 10, -1, 5)
	v := check(b, id, 0, states, leaves, 15)
	if v.Struck || !v.Late || b.Get(id).Late != 1 || b.Status(id, 15) != Final {
		t.Fatalf("late: %+v", v)
	}
	id2, states2, leaves2 := post(b, "t/2", counter{bug: 5}, 20, 10, -1, 5)
	if v := check(b, id2, 0, states2, leaves2, 14); !v.Struck {
		t.Fatal("block 14 is the window's last")
	}
}

func TestCheckRejectsBadPaths(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{}, 30, 10, -1, 5)
	mustPanic(t, "not the claim's checkpoint 1", func() {
		b.Check(id, 1, states[2], Proof(leaves, 1), leaves[2], Proof(leaves, 2), counter{}, 6, bob)
	})
	mustPanic(t, "next is not the claim's checkpoint 2", func() {
		b.Check(id, 1, states[1], Proof(leaves, 1), leaves[3], Proof(leaves, 2), counter{}, 6, bob)
	})
	mustPanic(t, "is not between", func() { b.Check(id, 3, states[3], nil, nil, nil, counter{}, 6, bob) })
	mustPanic(t, "is not between", func() { b.Check(id, -1, states[0], nil, nil, nil, counter{}, 6, bob) })
	mustPanic(t, "no claim 9", func() { b.Check(9, 0, nil, nil, nil, nil, counter{}, 6, bob) })
	mustPanic(t, "no claim -1", func() { b.Status(-1, 0) })
}

func TestPostRules(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	states, leaves := claim(counter{}, put(0), 100, 10)
	ok := Post{Topic: "w/a-b_c.d:e", Note: "test note", Poster: alice, Bond: 100, Height: 1, Start: put(0), Final: states[10], Steps: 100, Every: 10, Leaves: leaves, Parent: -1}
	try := func(want string, f func(p *Post)) {
		p := ok
		f(&p)
		mustPanic(t, want, func() { b.Post(p) })
	}
	try("bond is below 100", func(p *Post) { p.Bond = 99 })
	try("a topic", func(p *Post) { p.Topic = "" })
	try("a topic", func(p *Post) { p.Topic = "a b" })
	try("a topic", func(p *Post) { p.Topic = strings.Repeat("a", 101) })
	try("a note", func(p *Post) { p.Note = "say \"x\"" })
	try("a note", func(p *Post) { p.Note = "a\\b" })
	try("a note", func(p *Post) { p.Note = "tab\t" })
	try("a note", func(p *Post) { p.Note = strings.Repeat("n", 201) })
	try("steps must be", func(p *Post) { p.Steps = 0 })
	try("steps must be", func(p *Post) { p.Every = 0 })
	try("steps must be", func(p *Post) { p.Every = 51 })
	try("leaves expected", func(p *Post) { p.Leaves = leaves[:10] })
	try("leaves expected", func(p *Post) { p.Steps = 101 })
	try("a leaf is 32 bytes", func(p *Post) { p.Leaves = append(append([][]byte{}, leaves[:5]...), append([][]byte{leaves[5][:31]}, leaves[6:]...)...) })
	try("leaf 0 is not the start", func(p *Post) { p.Start = put(1) })
	try("the last leaf", func(p *Post) { p.Final = states[9] })
	try("no such parent", func(p *Post) { p.Parent = 0 })
	try("no such parent", func(p *Post) { p.Parent = -2 })
	big := NewBook(100, 10, 50, 5)
	mustPanic(t, "more than 5 checkpoints", func() { big.Post(ok) })
	id := b.Post(ok)
	try("already has claim 0", func(p *Post) {})
	if b.Len() != 1 || b.Get(id).Note != "test note" || !equal(b.Get(id).Start, hash(put(0))) {
		t.Fatal("posted claim")
	}
	p := ok
	p.Topic, p.Note, p.Bond = "w/2", strings.Repeat("n", 200), 500
	if id2 := b.Post(p); b.Get(id2).Bond != 500 {
		t.Fatal("a bond above the minimum")
	}
	for _, r := range []struct {
		bond, w   int64
		every, mp int
	}{{-1, 1, 1, 2}, {0, 0, 1, 2}, {0, 1, 0, 2}, {0, 1, 1, 1}} {
		mustPanic(t, "bad book rules", func() { NewBook(r.bond, r.w, r.every, r.mp) })
	}
}

func TestRunnerIsUsed(t *testing.T) {
	n := 0
	m := runner{counter{}, &n}
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{}, 30, 10, -1, 5)
	if v := b.Check(id, 1, states[1], Proof(leaves, 1), leaves[2], Proof(leaves, 2), m, 6, bob); !v.Agreed || n != 1 {
		t.Fatalf("runner: %+v, runs %d", v, n)
	}
	if !equal(Run(counter{}, 3, 4, put(9)), Run(m, 3, 4, put(9))) || n != 2 {
		t.Fatal("Run")
	}
}

func TestCheckDoesNotChangeTheState(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{}, 30, 10, -1, 5)
	s := append([]byte{}, states[1]...)
	b.Check(id, 1, s, Proof(leaves, 1), leaves[2], Proof(leaves, 2), mutator{}, 6, bob)
	if !equal(s, states[1]) {
		t.Fatal("Check let the machine change the caller's state")
	}
}

// mutator changes its input state in place.
type mutator struct{}

func (mutator) Step(i int, s []byte) []byte {
	v := get(s) + uint64(i) + 1
	copy(s, put(v))
	return s
}

func TestJSONAndHexes(t *testing.T) {
	b := NewBook(100, 10, 50, 64)
	id, states, leaves := post(b, "t/1", counter{bug: 3}, 20, 10, -1, 5)
	check(b, id, 0, states, leaves, 7)
	j := b.JSON(id, 7)
	for _, w := range []string{"\"id\":0,", "\"topic\":\"t/1\"", "\"status\":\"struck\"", "\"poster\":\"g1alice\"", "\"bond\":100,", "\"posted\":5,", "\"until\":15,",
		"\"steps\":20,", "\"every\":10,", "\"points\":3,", "\"final\":\"" + hex.EncodeToString(states[2]) + "\"", "\"root\":\"" + hex.EncodeToString(Root(leaves)) + "\"",
		"\"start\":\"" + hex.EncodeToString(hash(put(0))) + "\"", "\"parent\":-1,", "\"struckAt\":7,", "\"challenger\":\"g1bob\"", "\"interval\":0,", "\"voidBy\":-1,",
		"\"checks\":0,", "\"lastCheck\":0,", "\"late\":0,", "\"released\":0,", "\"children\":[]}"} {
		if !strings.Contains(j, w) {
			t.Fatalf("JSON lacks %s: %s", w, j)
		}
	}
	c1, _, _ := post(b, "t/2", counter{}, 5, 5, -1, 8)
	post(b, "t/3", counter{}, 5, 5, c1, 8)
	post(b, "t/4", counter{}, 5, 5, c1, 8)
	if !strings.Contains(b.JSON(c1, 8), "\"children\":[2,3]}") || !strings.Contains(b.JSON(c1, 8), "\"status\":\"open\"") {
		t.Fatal(b.JSON(c1, 8))
	}
	h := Hexes("00ff," + hex.EncodeToString(leaves[1]))
	if len(h) != 2 || h[0][1] != 0xff || !equal(h[1], leaves[1]) || Hexes("") != nil {
		t.Fatal("Hexes")
	}
	mustPanic(t, "bad hex", func() { Hexes("0g") })
}

// TestEdges: the edges of every rule (the mutation run's survivors in docs/mutation/claimcheck-claimcheck.json)
func TestEdges(t *testing.T) {
	// the smallest rules a Book accepts, and a claim of one step that uses all of them
	e := NewBook(0, 1, 1, 2)
	id, states, leaves := post(e, "t/1", counter{}, 1, 1, -1, 3)
	if e.Get(id).Points != 2 || !check(e, id, 0, states, leaves, 3).Agreed || e.Status(id, 3) != Open || e.Status(id, 4) != Final {
		t.Fatal("the smallest book")
	}
	mustPanic(t, "no claim 1", func() { e.Status(1, 0) })

	b := NewBook(100, 10, 50, 64)
	for _, topic := range []string{strings.Repeat("t", 100), "zAZ09"} {
		post(b, topic, counter{}, 5, 5, -1, 1)
	}
	for _, topic := range []string{"+ab", "a@", "a[", "a{", "a`"} {
		mustPanic(t, "a topic", func() { post(b, topic, counter{}, 5, 5, -1, 1) })
	}
	_, ls := claim(counter{}, put(0), 5, 5)
	note := func(n string) Post {
		return Post{Topic: "n/" + strings.Repeat("x", b.Len()), Note: n, Poster: alice, Bond: 100, Height: 1, Start: put(0), Final: put(15), Steps: 5, Every: 5, Leaves: ls, Parent: -1}
	}
	b.Post(note("tilde ~ and space"))
	for _, n := range []string{"\"x", "del \x7f", "\x1f"} {
		mustPanic(t, "a note", func() { b.Post(note(n)) })
	}

	// a chain 0 <- 1 <- 2 where 0 and 1 are both wrong: striking 0 voids 1 and 2 (by 0); striking 1 later
	// leaves 2 void by 0, and 1's topic can be posted again
	c := NewBook(100, 10, 50, 64)
	a, sa, la := post(c, "c/0", counter{bug: 2}, 10, 5, -1, 120)
	m, sm, lm := post(c, "c/1", counter{bug: 2}, 10, 5, a, 121)
	g, _, _ := post(c, "c/2", counter{}, 10, 5, m, 122)
	if j := c.JSON(a, 122); !strings.Contains(j, "\"interval\":-1,") || !strings.Contains(j, "\"posted\":120,") {
		t.Fatal(j)
	}
	if v := check(c, a, 0, sa, la, 123); !v.Struck || len(v.Voided) != 2 {
		t.Fatalf("strike 0: %+v", v)
	}
	if v := check(c, m, 0, sm, lm, 124); !v.Struck || len(v.Voided) != 0 || c.Get(g).VoidBy != 0 || c.Get(m).VoidBy != 0 {
		t.Fatalf("strike 1: %+v, 2 void by %d", v, c.Get(g).VoidBy)
	}
	if again, _, _ := post(c, "c/2", counter{}, 10, 5, -1, 125); c.Latest("c/2") != again {
		t.Fatal("a void claim's topic is free")
	}
	h, sh, lh := post(c, "c/3", counter{}, 10, 5, -1, 126)
	check(c, h, 1, sh, lh, 131)
	c.Release(h, 1000)
	j := c.JSON(a, 200) + c.JSON(h, 1000)
	for _, w := range []string{"\"struckAt\":123,", "\"lastCheck\":131,", "\"released\":1000,", "\"posted\":126,"} {
		if !strings.Contains(j, w) {
			t.Fatalf("JSON lacks %s: %s", w, j)
		}
	}
}
