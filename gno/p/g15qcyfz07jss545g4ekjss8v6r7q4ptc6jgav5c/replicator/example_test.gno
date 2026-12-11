package replicator

import "testing"

// TestExampleHawkDove is the ten-line example of gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/addecology:
// hawk and dove (V = 2, C = 3, shifted by 2) from 10% hawks settles at V/C = 2/3.
func TestExampleHawkDove(t *testing.T) {
	pay := [][]uint64{
		{PayOne * 3 / 2, PayOne * 4},
		{PayOne * 2, PayOne * 3},
	}
	shares := []uint64{One / 10, One - One/10}
	Check(shares, pay)
	Run(shares, pay, 1000)
	if got := Percent(shares[0], 2); got != "66.67%" {
		t.Fatalf("hawks %s, want 66.67%%", got)
	}
	if Sum(shares) != One {
		t.Fatalf("shares sum to %d, not One", Sum(shares))
	}
}

// TestAdmitAndDrop adds a newcomer at 1% and removes it again.
func TestAdmitAndDrop(t *testing.T) {
	s := Admit(Equal(3), One/100)
	if len(s) != 4 || s[3] != One/100 || Sum(s) != One {
		t.Fatalf("Admit: %v", s)
	}
	Drop(s, 3)
	if s[3] != 0 || Sum(s) != One {
		t.Fatalf("Drop: %v", s)
	}
}
