package rooms

import (
	"strings"
	"testing"
)

const cleanBoard = `{"size":16,"gens":1000,"left":0,"entries":[{"place":1,"id":"gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good","name":"Good \"one\"","author":"g1a","ours":false,"league":15,"benched":false,"queued":1,"finished":2,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":1,"of":16,"share":0.141906220,"peak":0.15,"peakGen":10,"extinctGen":-1,"tft":{"share":0.120000000,"rank":2,"peak":0.13,"peakGen":5},"winner":15},{"place":2,"id":"gno.land/r/g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/dead","name":"Dead","author":"g1b","ours":false,"league":16,"benched":false,"queued":1,"finished":2,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":9,"of":16,"share":0.000000000,"peak":0.02,"peakGen":3,"extinctGen":420,"tft":{"share":0.150000000,"rank":1,"peak":0.15,"peakGen":5},"winner":0}],"queue":[]}`

const noisyBoard = `{"size":16,"gens":1000,"left":0,"entries":[{"place":1,"id":"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/noisy/e/dead","name":"Dead","author":"g1c","ours":true,"league":20,"benched":false,"queued":1,"finished":2,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":1,"of":16,"share":0.800000000,"peak":0.8,"peakGen":900,"extinctGen":-1,"tft":{"share":0.000001000,"rank":9,"peak":0.07,"peakGen":5},"winner":15},{"place":2,"id":"gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good","name":"Good","author":"g1a","ours":false,"league":21,"benched":false,"queued":1,"finished":2,"plays":1,"gen":1000,"gens":1000,"done":true,"rank":3,"of":16,"share":0.050000000,"peak":0.06,"peakGen":40,"extinctGen":-1,"tft":{"share":0.0,"rank":12,"peak":0.07,"peakGen":5},"winner":0}],"queue":[]}`

func TestRank(t *testing.T) {
	es := []string{"gno.land/r/g1cccccccccccccccccccccccccccccccccccccc/none", "gno.land/r/g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/dead", "gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good"}
	rs := Rank(es, cleanBoard, noisyBoard)
	// dead: (0 + 0.8)/2 = 0.4 beats good: (0.1419 + 0.05)/2; none has no replay and comes last
	if rs[0].Path != es[1] || rs[1].Path != es[2] || rs[2].Path != es[0] {
		t.Fatalf("order: %v %v %v", rs[0].Path, rs[1].Path, rs[2].Path)
	}
	if rs[0].CleanExtinct != 420 || !rs[0].NoisyReentry || rs[0].Noisy != 800000000 {
		t.Fatalf("dead row: %+v", rs[0])
	}
	if rs[1].Name != "Good \"one\"" || rs[1].Clean != 141906220 || rs[1].CleanRank != 1 || rs[1].NoisyRank != 3 {
		t.Fatalf("good row: %+v", rs[1])
	}
	if rs[2].Clean != -1 || rs[2].Noisy != -1 || score(rs[2]) != -1 {
		t.Fatalf("none row: %+v", rs[2])
	}
	if pct(141906220) != "14.19%" || pct(0) != "0.00%" || pct(1000000000) != "100.00%" || pct(50000) != "0.01%" {
		t.Fatalf("pct %s %s %s %s", pct(141906220), pct(0), pct(1000000000), pct(50000))
	}
	if cell(0, 9, 420) != "died out at gen 420" || cell(-1, 0, -1) != "not played yet" || cell(141906220, 1, -1) != "1st of 16, 14.19%" {
		t.Fatal("cell")
	}
}

func TestCreateJoinRender(t *testing.T) {
	creator := address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq")
	id := create(creator, "ECON 101, week 5")
	if id != "econ-101-week-5-1" {
		t.Fatalf("id %s", id)
	}
	who := creator
	good := "gno.land/r/g1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/good"
	if n := join(who, id, good); n != 1 {
		t.Fatalf("join %d", n)
	}
	if n := join(who, id, good); n != 1 {
		t.Fatalf("join twice %d", n)
	}
	// a stranger may add only an entry of their own
	stranger := address("g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")
	who = stranger
	if r := recoverPanic(func() { join(who, id, "gno.land/r/g1cccccccccccccccccccccccccccccccccccccc/x") }); !strings.Contains(r, "creator or the entry's author") {
		t.Fatalf("stranger: %q", r)
	}
	if n := join(who, id, "gno.land/r/g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/dead"); n != 2 {
		t.Fatalf("own entry %d", n)
	}
	for _, bad := range []string{"ab", "x|y room", "<script>"} {
		if r := recoverPanic(func() { create(creator, bad) }); r == "" {
			t.Fatalf("name %q accepted", bad)
		}
	}
	if r := recoverPanic(func() { join(who, id, "gno.land/p/demo/x") }); !strings.Contains(r, "not an entry") {
		t.Fatalf("bad path: %q", r)
	}
	j := RoomJSON(id)
	if !strings.Contains(j, "\"entries\":[\""+good+"\",") || !strings.Contains(j, "\"name\":\"ECON 101, week 5\"") {
		t.Fatalf("json %s", j)
	}
	p := page(rooms[0], cleanBoard, noisyBoard)
	if !strings.Contains(p, "| 1 | [Dead](/r/g1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/dead) | died out at gen 420 | 1st of 16, 80.00% (the builder's re-entry of the same code) | 40.00% |") {
		t.Fatalf("page:\n%s", p)
	}
	if !strings.Contains(list(), "[ECON 101, week 5](/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/rooms:econ-101-week-5-1) | 2 |") {
		t.Fatalf("list:\n%s", list())
	}
}

func recoverPanic(f func()) (s string) {
	defer func() {
		if r := recover(); r != nil {
			s = r.(string)
		}
	}()
	f()
	return ""
}
