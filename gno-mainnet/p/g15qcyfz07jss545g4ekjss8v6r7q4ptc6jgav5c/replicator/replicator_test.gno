package replicator

import (
	"testing"
)

// parity cases: the expected shares are Python axelrod 4.14.0's Ecosystem on
// the same matrices (ref/replicator_vectors.py, ref/replicator_vectors.json),
// as integers out of One.
func pd4() ([][]uint64, []uint64) {
	p := PayOne
	pay := [][]uint64{
		{3 * p, 3 * p, 2*p + 262144, 1*p - 5243},
		{3 * p, 3 * p, 1*p + 700001, 1*p - 5243},
		{2*p + 262144, 3*p + 1, 2*p + 262144, p / 2},
		{1*p + 20972, 1*p + 20972, 3 * p, 1 * p},
	}
	return pay, start([]uint64{1, 1, 3, 2})
}

func rps3() ([][]uint64, []uint64) {
	p := PayOne
	pay := [][]uint64{
		{p, 3 * p / 4, 5 * p / 4},
		{5 * p / 4, p, 3 * p / 4},
		{3 * p / 4, 5 * p / 4, p},
	}
	return pay, start([]uint64{5, 3, 2})
}

// start turns weights into shares the way Python does (w / sum), rounded
// down, with the remainder settled.
func start(w []uint64) []uint64 {
	var t uint64
	for _, x := range w {
		t += x
	}
	s := make([]uint64, len(w))
	for i, x := range w {
		s[i] = One / t * x
	}
	settle(s)
	return s
}

// near returns the largest difference between got and want, in units of
// One, and fails the test if it is above tolerance.
func near(t *testing.T, name string, got, want []uint64, tolerance uint64) uint64 {
	var worst uint64
	for i := range want {
		d := got[i] - want[i]
		if got[i] < want[i] {
			d = want[i] - got[i]
		}
		if d > worst {
			worst = d
		}
	}
	if worst > tolerance {
		t.Errorf("%s: differs from Python by %d units (tolerance %d): got %v want %v", name, worst, tolerance, got, want)
	}
	return worst
}

func TestParityPD4(t *testing.T) {
	pay, s := pd4()
	Check(s, pay)
	Run(s, pay, 150)
	if Sum(s) != One {
		t.Fatalf("sum %d", Sum(s))
	}
	// 1e-9 of the population
	w := near(t, "pd4", s, []uint64{919916105570, 179595522206, 0, 0}, One/1000000000)
	same(t, "pd4", s, []uint64{919916105635, 179595522141, 0, 0})
	println("pd4 after 150:", s[0], s[1], s[2], s[3], "max diff units:", w)
}

func TestParityRPS3(t *testing.T) {
	pay, s := rps3()
	Run(s, pay, 400)
	if Sum(s) != One {
		t.Fatalf("sum %d", Sum(s))
	}
	// 1e-8: the cycle spirals out and so magnifies the 1-unit rounding of the
	// starting shares 3/10 and 2/10, which Python holds as floats.
	w := near(t, "rps3", s, []uint64{1098227474884, 1237279687, 46873205}, One/100000000)
	same(t, "rps3", s, []uint64{1098227482447, 1237272094, 46873235})
	println("rps3 after 400:", s[0], s[1], s[2], "max diff units:", w)
}

// same checks the exact shares this package computes: the same on every node.
func same(t *testing.T, name string, got, want []uint64) {
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("%s: share %d is %d, want exactly %d", name, i, got[i], want[i])
		}
	}
}

func TestDeterministic(t *testing.T) {
	pay, a := pd4()
	_, b := pd4()
	for g := 0; g < 50; g++ {
		Step(a, pay)
		Step(b, pay)
		for i := range a {
			if a[i] != b[i] {
				t.Fatalf("generation %d: runs differ", g)
			}
		}
	}
}

func TestEqualAndSum(t *testing.T) {
	for n := 1; n <= 70; n++ {
		s := Equal(n)
		if Sum(s) != One {
			t.Fatalf("Equal(%d) sums to %d", n, Sum(s))
		}
		if s[0]-s[n-1] > 1 {
			t.Fatalf("Equal(%d) is not equal", n)
		}
	}
}

func TestAdmitDrop(t *testing.T) {
	s := Equal(15)
	s = Admit(s, One/100)
	if len(s) != 16 || Sum(s) != One || s[15] != One/100 {
		t.Fatalf("admit: %v", s)
	}
	Drop(s, 15)
	if s[15] != 0 || Sum(s) != One {
		t.Fatalf("drop: %v", s)
	}
	for i := 0; i < 15; i++ {
		d := s[i] - One/15
		if s[i] < One/15 {
			d = One/15 - s[i]
		}
		if d > 16 {
			t.Fatalf("drop did not restore the shares: %v", s)
		}
	}
}

func TestStepKeepsSumAndZero(t *testing.T) {
	pay, s := pd4()
	s[2] += s[3]
	s[3] = 0
	for g := 0; g < 300; g++ {
		Step(s, pay)
		if Sum(s) != One {
			t.Fatalf("generation %d: sum %d", g, Sum(s))
		}
		if s[3] != 0 {
			t.Fatalf("an absent program came back")
		}
	}
}

func TestPerMoveAndFormat(t *testing.T) {
	if PerMove(300, 100) != 3*PayOne {
		t.Fatal("PerMove")
	}
	if PerMove(1, 3) != PayOne/3 {
		t.Fatal("PerMove rounds down")
	}
	if Fixed(One/4, 3) != "0.250" || Fixed(One, 2) != "1.00" || Fixed(0, 4) != "0.0000" {
		t.Fatal("Fixed: " + Fixed(One/4, 3) + " " + Fixed(One, 2))
	}
	if Percent(One/8, 1) != "12.5%" || Percent(One, 0) != "100%" || Percent(One/3, 2) != "33.33%" {
		t.Fatal("Percent: " + Percent(One/8, 1) + " " + Percent(One/3, 2))
	}
}

func TestCheckRejects(t *testing.T) {
	defer func() {
		if recover() == nil {
			t.Fatal("Check accepted a payoff above MaxPay")
		}
	}()
	Check(Equal(2), [][]uint64{{MaxPay + 1, 0}, {0, 0}})
}
