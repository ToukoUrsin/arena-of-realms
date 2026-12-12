// zzgame.go: the "Play it yourself" game of the ecology app. tools/native builds
// this file together with one program's realm file (package renamed to main, the
// league imports and Enter dropped; tools/native/native.mjs nativeStrat), the same
// way tools/ecodry builds the native forecast: the same Gno sources (pd, the 15
// programs of 1980, Gno's math and math/rand) compiled as Go. A visitor plays the
// program move by move; the program is asked for its move with the histories the
// league would hand it (its own moves, then the visitor's), and is told 200 moves,
// as the league tells every program.
//
// stdin, one line:
//   play K SEED HUMAN       the program's moves for rounds 1..len(HUMAN): its move in
//                           round t sees only the visitor's moves before t.
//                           K = -1: the program in this binary; 0..14: a 1980 program
//   many K SEED H1,H2,...   "play" for each of several HUMAN strings at once (the rule tables
//                           of app/tables.mjs learn and check a program with it)
//   like SEED HUMAN THEIRS  for each 1980 program: in how many rounds it would have made
//                           the visitor's move, given the same moves before (agree)
// SEED is the player's seed (decimal uint64); HUMAN, THEIRS are strings of C and D, or "-".
// stdout: one JSON line. A crash: {"crash":"...","round":t}.
package main

import (
	"bufio"
	"os"
	"runtime/debug"
	"strconv"
	"strings"

	zzlegends "gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/legends"
	zzpd "gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
)

const zzTold = 200

func zzMoves(s string) []zzpd.Move {
	if s == "-" {
		return nil
	}
	out := make([]zzpd.Move, len(s))
	for i := 0; i < len(s); i++ {
		if s[i] == 'C' {
			out[i] = zzpd.C
		} else if s[i] == 'D' {
			out[i] = zzpd.D
		} else {
			panic("zzgame: moves are C or D")
		}
	}
	return out
}

func zzChar(m zzpd.Move) byte {
	if m == zzpd.C {
		return 'C'
	}
	return 'D'
}

// a fresh copy of a history for each call, so a program that writes to one changes nothing here
func zzCopy(h []zzpd.Move) []zzpd.Move { return append(make([]zzpd.Move, 0, len(h)), h...) }

var zzRound = 0

func zzStrat(k int) zzpd.Strategy {
	if k < 0 {
		return zzpd.Strategy(strategy{})
	}
	return zzlegends.Get(k)
}

// the program's moves against the visitor's, round by round
func zzPlay(s zzpd.Strategy, seed uint64, human []zzpd.Move) string {
	p := s.NewPlayer(zzTold, seed)
	mine := []zzpd.Move{}
	out := make([]byte, 0, len(human))
	for t := 0; t < len(human); t++ {
		zzRound = t + 1
		m := p.Move(zzCopy(mine), zzCopy(human[:t]))
		if m != zzpd.C {
			m = zzpd.D
		}
		mine = append(mine, m)
		out = append(out, zzChar(m))
	}
	return string(out)
}

func zzLike(seed uint64, human, theirs []zzpd.Move) string {
	out := "["
	for k := 0; k < zzlegends.Count; k++ {
		zzRound = 0
		p := zzlegends.Get(k).NewPlayer(zzTold, seed)
		agree := 0
		for t := 0; t < len(human); t++ {
			m := p.Move(zzCopy(human[:t]), zzCopy(theirs[:t]))
			if m != zzpd.C {
				m = zzpd.D
			}
			if m == human[t] {
				agree++
			}
		}
		if k > 0 {
			out += ","
		}
		out += "{\"k\":" + strconv.Itoa(k) + ",\"slug\":" + strconv.Quote(zzlegends.Slug(k)) + ",\"name\":" + strconv.Quote(zzlegends.Get(k).Name()) + ",\"agree\":" + strconv.Itoa(agree) + "}"
	}
	return out + "]"
}

func main() {
	debug.SetMaxStack(64 << 20)
	defer func() {
		if r := recover(); r != nil {
			msg := ""
			switch x := r.(type) {
			case error:
				msg = x.Error()
			case string:
				msg = x
			default:
				msg = "panic"
			}
			os.Stdout.WriteString("{\"crash\":" + strconv.Quote(msg) + ",\"round\":" + strconv.Itoa(zzRound) + "}\n")
			os.Exit(4)
		}
	}()
	in, _ := bufio.NewReader(os.Stdin).ReadString('\n')
	f := strings.Fields(in)
	if len(f) < 1 {
		panic("zzgame: empty input")
	}
	switch {
	case f[0] == "play" && len(f) == 4:
		k, err := strconv.Atoi(f[1])
		if err != nil || k < -1 || k >= zzlegends.Count {
			panic("zzgame: bad program")
		}
		seed, err := strconv.ParseUint(f[2], 10, 64)
		if err != nil {
			panic("zzgame: bad seed")
		}
		moves := zzPlay(zzStrat(k), seed, zzMoves(f[3]))
		os.Stdout.WriteString("{\"name\":" + strconv.Quote(zzStrat(k).Name()) + ",\"moves\":\"" + moves + "\"}\n")
	case f[0] == "many" && len(f) == 4:
		k, err := strconv.Atoi(f[1])
		if err != nil || k < -1 || k >= zzlegends.Count {
			panic("zzgame: bad program")
		}
		seed, err := strconv.ParseUint(f[2], 10, 64)
		if err != nil {
			panic("zzgame: bad seed")
		}
		var sb strings.Builder
		sb.WriteString("{\"moves\":[")
		for i, h := range strings.Split(f[3], ",") {
			if i > 0 {
				sb.WriteString(",")
			}
			zzRound = 0
			sb.WriteString("\"" + zzPlay(zzStrat(k), seed, zzMoves(h)) + "\"")
		}
		os.Stdout.WriteString(sb.String() + "]}\n")
	case f[0] == "like" && len(f) == 4:
		seed, err := strconv.ParseUint(f[1], 10, 64)
		if err != nil {
			panic("zzgame: bad seed")
		}
		h, t := zzMoves(f[2]), zzMoves(f[3])
		if len(h) != len(t) {
			panic("zzgame: the two histories differ in length")
		}
		os.Stdout.WriteString("{\"like\":" + zzLike(seed, h, t) + "}\n")
	default:
		panic("zzgame: unknown command")
	}
}
