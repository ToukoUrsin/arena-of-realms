package replicator

import "testing"

// Property tests: random populations (a fixed SplitMix64 stream, so every run tests the same cases) checked
// against the invariants the realms rely on. Each case: 2 to 30 programs, random shares that sum to One,
// random payoffs up to MaxPay (some rows zero, some programs at share 0), 150 generations.

type prng struct{ s uint64 }

func (r *prng) next() uint64 {
	r.s += 0x9e3779b97f4a7c15
	z := r.s
	z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9
	z = (z ^ (z >> 27)) * 0x94d049bb133111eb
	return z ^ (z >> 31)
}

func (r *prng) intn(n int) int { return int(r.next() % uint64(n)) }

// randShares returns n shares that sum to One; with zeros > 0 that many of them start at 0.
func randShares(r *prng, n, zeros int) []uint64 {
	w := make([]uint64, n)
	var t uint64
	for i := range w {
		if i < zeros {
			continue
		}
		w[i] = 1 + r.next()%1000000
		t += w[i]
	}
	s := make([]uint64, n)
	var sum uint64
	for i := range w {
		s[i] = w[i] * (One / t)
		sum += s[i]
	}
	s[zeros] += One - sum // the rounding units to the first live program
	return s
}

func randPay(r *prng, n int, zeroRow bool) [][]uint64 {
	p := make([][]uint64, n)
	for i := range p {
		p[i] = make([]uint64, n)
		for j := range p[i] {
			switch r.intn(4) {
			case 0:
				p[i][j] = r.next() % (MaxPay + 1)
			default:
				p[i][j] = r.next() % (5 * PayOne)
			}
		}
	}
	if zeroRow {
		for j := range p[0] {
			p[0][j] = 0
		}
	}
	return p
}

const cases = 30

func eachCase(t *testing.T, f func(c int, r *prng, s []uint64, p [][]uint64)) {
	r := &prng{s: 1980}
	for c := 0; c < cases; c++ {
		n := 2 + r.intn(29)
		zeros := 0
		if c%5 == 1 {
			zeros = 1 + r.intn(n-1)
		}
		s := randShares(r, n, zeros)
		if Sum(s) != One {
			t.Fatalf("case %d: the generator's shares sum to %d", c, Sum(s))
		}
		f(c, r, s, randPay(r, n, c%7 == 3))
	}
}

// Shares sum to exactly One (2^40 units) after every generation, every Admit and every Drop, and no share
// ever exceeds One (a share is unsigned: a negative one would wrap around to above One).
func TestPropertySumAndRange(t *testing.T) {
	eachCase(t, func(c int, r *prng, s []uint64, p [][]uint64) {
		check := func(what string, g int) {
			if Sum(s) != One {
				t.Fatalf("case %d, %s %d: shares sum to %d, not One", c, what, g, Sum(s))
			}
			for i, x := range s {
				if x > One {
					t.Fatalf("case %d, %s %d: share %d is %d, above One (a negative share wrapped)", c, what, g, i, x)
				}
			}
		}
		for g := 0; g < 150; g++ {
			Step(s, p)
			check("generation", g)
		}
		s = Admit(s, 1+r.next()%(One-1))
		p = randPay(r, len(s), false)
		check("admit", 0)
		for g := 0; g < 20; g++ {
			Step(s, p)
			check("generation after admit", g)
		}
		if k := r.intn(len(s)); s[k] != One {
			Drop(s, k)
			check("drop", k)
			if s[k] != 0 {
				t.Fatalf("case %d: dropped share %d is %d", c, k, s[k])
			}
		}
	})
}

// Extinction is monotone: a share that reaches 0 stays 0 in every later generation (nothing comes back
// from extinction; the rounding units go to the largest share, which is never 0).
func TestPropertyExtinctionMonotone(t *testing.T) {
	eachCase(t, func(c int, r *prng, s []uint64, p [][]uint64) {
		dead := make([]bool, len(s))
		deaths := 0
		for g := 0; g < 300; g++ {
			Step(s, p)
			for i, x := range s {
				if dead[i] && x != 0 {
					t.Fatalf("case %d: program %d came back at generation %d with share %d", c, i, g, x)
				}
				if x == 0 && !dead[i] {
					dead[i] = true
					deaths++
				}
			}
		}
		_ = deaths
	})
}

// The order of the programs does not matter: permuting the population (shares and both indices of the
// payoff matrix) and running gives the permuted result, unit for unit, as long as the largest share is
// unique (the only place an index breaks a tie: the rounding units go to the lowest index).
func TestPropertyOrderInvariance(t *testing.T) {
	ties := 0
	eachCase(t, func(c int, r *prng, s []uint64, p [][]uint64) {
		n := len(s)
		perm := make([]int, n)
		for i := range perm {
			perm[i] = i
		}
		for i := n - 1; i > 0; i-- {
			j := r.intn(i + 1)
			perm[i], perm[j] = perm[j], perm[i]
		}
		s2 := make([]uint64, n)
		p2 := make([][]uint64, n)
		for i := range s {
			s2[perm[i]] = s[i]
			p2[perm[i]] = make([]uint64, n)
		}
		for i := range p {
			for j := range p[i] {
				p2[perm[i]][perm[j]] = p[i][j]
			}
		}
		for g := 0; g < 150; g++ {
			if tied(s) {
				ties++
				return
			}
			Step(s, p)
			Step(s2, p2)
			for i := range s {
				if s2[perm[i]] != s[i] {
					t.Fatalf("case %d, generation %d: program %d has %d, but %d after reordering", c, g, i, s[i], s2[perm[i]])
				}
			}
		}
	})
	if ties > cases/4 {
		t.Fatalf("%d of %d cases stopped at a tie for the largest share: the test checks too little", ties, cases)
	}
}

func tied(s []uint64) bool {
	k := Largest(s)
	for i, x := range s {
		if i != k && x == s[k] {
			return true
		}
	}
	return false
}

// Step against a direct computation of the rule in 128-bit arithmetic: share_i' = floor(share_i * f_i / F),
// F = floor(sum share_k f_k / One), the remainder to the largest share. A second, independent statement of
// the rule, written with the arithmetic spelt out instead of math/bits.
func TestPropertyStepMatchesRule(t *testing.T) {
	eachCase(t, func(c int, r *prng, s []uint64, p [][]uint64) {
		for g := 0; g < 20; g++ {
			want := ruleStep(s, p)
			Step(s, p)
			for i := range s {
				if s[i] != want[i] {
					t.Fatalf("case %d, generation %d: share %d is %d, the rule gives %d", c, g, i, s[i], want[i])
				}
			}
		}
	})
}

// ruleStep computes one generation with 128-bit numbers held as (hi, lo) pairs and schoolbook arithmetic.
func ruleStep(s []uint64, p [][]uint64) []uint64 {
	n := len(s)
	f := make([]uint64, n)
	for i := 0; i < n; i++ {
		for j := 0; j < n; j++ {
			f[i] += s[j] * p[i][j]
		}
	}
	var hi, lo uint64
	for i := 0; i < n; i++ {
		h, l := mul(s[i], f[i])
		lo2 := lo + l
		if lo2 < lo {
			hi++
		}
		lo = lo2
		hi += h
	}
	mean := hi<<24 | lo>>40
	out := make([]uint64, n)
	copy(out, s)
	if mean == 0 {
		return out
	}
	var t uint64
	for i := 0; i < n; i++ {
		h, l := mul(s[i], f[i])
		out[i] = div(h, l, mean)
		t += out[i]
	}
	k := 0
	for i := range out {
		if out[i] > out[k] {
			k = i
		}
	}
	out[k] += One - t // wraps correctly when t > One
	return out
}

// mul multiplies two 64-bit numbers into (hi, lo) from 32-bit halves.
func mul(a, b uint64) (uint64, uint64) {
	a1, a0, b1, b0 := a>>32, a&0xffffffff, b>>32, b&0xffffffff
	m00, m01, m10, m11 := a0*b0, a0*b1, a1*b0, a1*b1
	mid := (m00 >> 32) + (m01 & 0xffffffff) + (m10 & 0xffffffff)
	lo := (mid << 32) | (m00 & 0xffffffff)
	hi := m11 + (m01 >> 32) + (m10 >> 32) + (mid >> 32)
	return hi, lo
}

// div returns floor((hi*2^64 + lo) / d) for a quotient below 2^64, by long division one bit at a time.
func div(hi, lo, d uint64) uint64 {
	var q, rem uint64
	rem = hi
	for b := 63; b >= 0; b-- {
		top := rem >> 63
		rem = rem<<1 | (lo>>uint(b))&1
		q <<= 1
		if top == 1 || rem >= d {
			rem -= d
			q |= 1
		}
	}
	return q
}
