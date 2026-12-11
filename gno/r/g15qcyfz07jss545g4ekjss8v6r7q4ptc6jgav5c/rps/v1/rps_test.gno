package rps

import (
	"encoding/base64"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
)

func TestHawkDoveSettles(t *testing.T) {
	if gens != 0 {
		t.Fatalf("init ran %d generations", gens)
	}
	run(1000)
	run(400)
	// V/C = 2/3 of the population
	want := replicator.One * 2 / 3
	d := int64(hd[0]) - int64(want)
	if d < 0 {
		d = -d
	}
	if d > int64(replicator.One/10000) {
		t.Fatalf("hawks at %s, want 0.666667", replicator.Fixed(hd[0], 6))
	}
}

func TestRPSSpiralsOut(t *testing.T) {
	// the distance from the centre (1/3, 1/3, 1/3), in 1/65535, grows
	dist := func(g int) int {
		d := 0
		for k := 0; k < 3; k++ {
			v := at(rpsLog, 3, g, k) - 21845
			if v < 0 {
				v = -v
			}
			d += v
		}
		return d
	}
	last := -1
	for _, g := range []int{0, 200, 400, 800, 1400} {
		if d := dist(g); d <= last {
			t.Fatalf("distance %d at generation %d, %d before: not spiralling out", d, g, last)
		} else {
			last = d
		}
	}
	println("distance from the centre at 0, 400, 1400:", dist(0), dist(400), dist(1400))
	if replicator.Sum(rps) != replicator.One || replicator.Sum(hd) != replicator.One {
		t.Fatalf("shares must sum to One")
	}
}

func TestRenderAndCap(t *testing.T) {
	run(PerCall * 10)
	if gens > MaxGens {
		t.Fatalf("ran past MaxGens: %d", gens)
	}
	for k := 0; k < 10; k++ {
		run(PerCall)
	}
	if gens != MaxGens {
		t.Fatalf("gens %d", gens)
	}
	page := Render("")
	if strings.Count(page, "data:image/svg+xml;base64,") != 2 || len(page) > 60000 {
		t.Fatalf("page: %d bytes", len(page))
	}
	i := strings.Index(page, "base64,") + 7
	b, err := base64.StdEncoding.DecodeString(page[i : i+strings.Index(page[i:], ")")])
	if err != nil || !strings.HasPrefix(string(b), "<svg") || !strings.HasSuffix(string(b), "</svg>") {
		t.Fatalf("bad svg")
	}
	println("rps page bytes:", len(page), "shares:", Shares())
}
