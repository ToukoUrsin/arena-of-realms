package pd

import "testing"

func TestLooksRandomMatchesChiSquareP(t *testing.T) {
	for n := 1; n <= 200; n++ {
		for c := 0; c <= n; c++ {
			if LooksRandom(c, n-c) != (ChiSquareP(c, n-c) >= 0.05) {
				t.Fatalf("mismatch at c=%d d=%d p=%v", c, n-c, ChiSquareP(c, n-c))
			}
		}
	}
}

func TestScore(t *testing.T) {
	if Score(C, C) != 3 || Score(C, D) != 0 || Score(D, C) != 5 || Score(D, D) != 1 {
		t.Fatal("payoffs differ from Axelrod 1980")
	}
}
