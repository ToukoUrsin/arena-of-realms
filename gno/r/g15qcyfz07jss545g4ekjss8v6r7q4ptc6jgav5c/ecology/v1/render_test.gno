package ecology

import (
	"encoding/base64"
	"strconv"
	"strings"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
)

// fill builds a synthetic population of n programs with gens generations
// of history, without the league: the worst case Render must handle is
// 60 programs (15 of 1980 + the league's 45 entries).
func fill(n, gens int) {
	progs, shares, hist = nil, nil, nil
	shares = replicator.Equal(n)
	for k := 0; k < n; k++ {
		progs = append(progs, &prog{L: k, ID: "gno.land/r/g1test/p" + strconv.Itoa(k), Name: "Program with a long name " + strconv.Itoa(k), Below: -1, Taker: -1, BenchedGen: -1, Peak: shares[k], peakAt: pack(shares)})
	}
	pay := make([][]uint64, n)
	for i := range pay {
		pay[i] = make([]uint64, n)
		for j := range pay[i] {
			pay[i][j] = uint64(1+(i*7+j*3)%5) * replicator.PayOne / 2
		}
	}
	gen, target = 0, gens
	snap()
	pk := newPeaks()
	for gen < gens {
		replicator.Step(shares, pay)
		gen++
		pk.track()
		if gen%Every == 0 {
			snap()
		}
	}
	pk.save()
}

func svgs(t *testing.T, page string) []string {
	var out []string
	for {
		i := strings.Index(page, "data:image/svg+xml;base64,")
		if i < 0 {
			return out
		}
		page = page[i+len("data:image/svg+xml;base64,"):]
		j := strings.Index(page, ")")
		b, err := base64.StdEncoding.DecodeString(page[:j])
		if err != nil {
			t.Fatalf("bad base64: %v", err)
		}
		s := string(b)
		if !strings.HasPrefix(s, "<svg xmlns=\"http://www.w3.org/2000/svg\"") || !strings.HasSuffix(s, "</svg>") {
			t.Fatalf("not an svg: %.80s", s)
		}
		if strings.Contains(s, "<script") || strings.Contains(s, "href") {
			t.Fatalf("svg must hold no script or link")
		}
		out = append(out, s)
		page = page[j:]
	}
}

func TestRenderWorstCase(t *testing.T) {
	fill(60, 3000)
	page := Render("")
	// gnoweb renders at most 8 MiB; keep the page far below it.
	if len(page) > 400000 {
		t.Fatalf("page is %d bytes", len(page))
	}
	ss := svgs(t, page)
	if len(ss) != 61 { // the chart and one swatch per program
		t.Fatalf("%d svgs", len(ss))
	}
	chart := ss[0]
	if c := strings.Count(chart, "<polygon"); c == 0 || c > 60 {
		t.Fatalf("%d bands", c)
	}
	// at most MaxCols columns: each band has 2 points per column
	for _, poly := range strings.Split(chart, "<polygon")[1:] {
		pts := strings.Count(poly[:strings.Index(poly, "\">")], ",")
		if pts > 2*MaxCols {
			t.Fatalf("band with %d points", pts)
		}
	}
	println("worst case page bytes:", len(page), "chart bytes:", len(chart))
	for k := 0; k < 60; k += 59 {
		p := Render("prog/" + progs[k].ID)
		if len(svgs(t, p)) != 1 || !strings.Contains(p, "Peak") || len(p) > 100000 {
			t.Fatalf("prog page %d: %d bytes", k, len(p))
		}
	}
	println("prog page bytes:", len(Render("prog/"+progs[0].ID)))
}

func TestHistoryRoundTrip(t *testing.T) {
	fill(5, 95)
	if nrec() != 10 {
		t.Fatalf("records: %d", nrec())
	}
	c0, g0, n0 := recAt(0)
	c9, g9, _ := recAt(9)
	if g0 != 0 || g9 != 90 || n0 != 5 || valAt(c0, 7) != 0 {
		t.Fatalf("record gens %d %d", g0, g9)
	}
	var sum uint64
	for k := 0; k < 5; k++ {
		sum += valAt(c9, k)
	}
	if sum < 65535-5 || sum > 65535+5 {
		t.Fatalf("record shares sum to %d", sum)
	}
	if firstRec(0) != 0 || firstRec(41) != 5 || firstRec(90) != 9 || firstRec(91) != 10 {
		t.Fatalf("firstRec")
	}
	fill(3, 2500) // more than one page
	if nrec() != 251 || len(hist) != 3 || len(hist[2]) != 51 {
		t.Fatalf("pages: %d records in %d pages", nrec(), len(hist))
	}
	if _, g, _ := recAt(250); g != 2500 {
		t.Fatalf("last record %d", g)
	}
}

func TestPackAndTaker(t *testing.T) {
	s := []uint64{1, 1 << 40, 12345678901, 0}
	p := pack(s)
	for j, x := range s {
		if unpackAt(p, j) != x {
			t.Fatalf("unpack %d", j)
		}
	}
	if unpackAt(p, 9) != 0 {
		t.Fatalf("past the end")
	}
	// taker: of the others, the one that gained most since k's peak
	progs = []*prog{{peakAt: pack([]uint64{50, 30, 20})}, {}, {}}
	shares = []uint64{0, 40, 60}
	var pk *peaks
	if pk.taker(0) != 2 {
		t.Fatalf("taker %d", pk.taker(0))
	}
	shares = []uint64{0, 30, 20}
	if pk.taker(0) != -1 {
		t.Fatalf("no gain: taker %d", pk.taker(0))
	}
}

func TestJSONQuote(t *testing.T) {
	if q("a\"b\\c\n") != "\"a\\\"b\\\\c\\u000a\"" {
		t.Fatalf("quote: %s", q("a\"b\\c\n"))
	}
}
