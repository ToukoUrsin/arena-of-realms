// zzmain.go: the native half of tools/ecodry's forecast. tools/native/prepare.mjs
// builds a Go module from the same Gno sources the chain runs (the pd package, the
// 15 programs of 1980, and Gno's own math and math/rand standard library, each
// .gno file compiled as Go), and tools/ecodry compiles this file together with
// the program's generated realm file (package renamed to main, the league imports
// and Enter dropped) into one binary per forecast. It plays the program's forecast
// matches as the dry-run copies of the two leagues do (ForecastSeededV in
// tools/ecodry: playF and playP), with the leagues' own seed, length and misread
// functions copied below, and prints the same trial lines as the GnoVM filetest.
// The type check and the gas estimate stay on GnoVM; the chain runs the real Gno.
//
// stdin: SEEDS NSEEDS CODEKEY PATH V DONE BENCHED NV NDONE NBENCHED
package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"encoding/binary"
	"os"
	"runtime/debug"
	"strconv"
	"strings"
	"unsafe"

	zzlegends "gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/legends"
	zzpd "gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/pd"
)

// the constants of ecoleague/v1 and noisy/league
const (
	zzTold   = 200
	zzMinLen = 100
	zzMaxLen = 199
	zzGames  = 5
	zzNoise  = 100
)

// hash, word, Len and playerSeed of ecoleague/v1; the noisy league's take a game index g
func zzHash(s string) string {
	h := sha256.Sum256([]byte(s))
	return string(h[:])
}

func zzWord(h string) uint64 { return binary.BigEndian.Uint64([]byte(h[:8])) }

func zzLen(seed string, j, i int) int {
	x := zzWord(zzHash(seed + "|len|" + strconv.Itoa(j) + "|" + strconv.Itoa(i)))
	return zzMinLen + int(x%uint64(zzMaxLen-zzMinLen+1))
}

func zzPlayerSeed(seed string, j, i, side int) uint64 {
	return zzWord(zzHash(seed + "|player|" + strconv.Itoa(j) + "|" + strconv.Itoa(i) + "|" + strconv.Itoa(side)))
}

func zzNLen(seed string, j, i, g int) int {
	x := zzWord(zzHash(seed + "|len|" + strconv.Itoa(j) + "|" + strconv.Itoa(i) + "|" + strconv.Itoa(g)))
	return zzMinLen + int(x%uint64(zzMaxLen-zzMinLen+1))
}

func zzNPlayerSeed(seed string, j, i, g, side int) uint64 {
	return zzWord(zzHash(seed + "|player|" + strconv.Itoa(j) + "|" + strconv.Itoa(i) + "|" + strconv.Itoa(g) + "|" + strconv.Itoa(side)))
}

func zzNoiseBase(seed string, j, i, g, side int) uint64 {
	return zzWord(zzHash(seed + "|noise|" + strconv.Itoa(j) + "|" + strconv.Itoa(i) + "|" + strconv.Itoa(g) + "|" + strconv.Itoa(side)))
}

func zzSplitmix(z uint64) uint64 {
	z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9
	z = (z ^ (z >> 27)) * 0x94d049bb133111eb
	return z ^ (z >> 31)
}

func zzMisread(base uint64, t int) bool {
	return zzSplitmix(base+uint64(t+1)*0x9e3779b97f4a7c15)%10000 < zzNoise
}

// zzHist is a history as the league keeps it: room for n moves (the program may
// see len and cap), and a copy the program cannot reach. The unused room holds
// zzFree, so an append in place shows too.
type zzHist struct{ h, s []zzpd.Move }

const zzFree = zzpd.Move(0xa5)

func zzNew(n int) *zzHist {
	a, s := make([]zzpd.Move, n), make([]zzpd.Move, n)
	for x := range a {
		a[x], s[x] = zzFree, zzFree
	}
	return &zzHist{h: a[:0], s: s}
}

func (z *zzHist) add(m zzpd.Move) {
	z.h = append(z.h, m)
	z.s[len(z.h)-1] = m
}

// check stops the run if the program changed a history it was given (a move, or
// the room after the last move by an append in place). On chain the histories
// belong to the league realm and the VM refuses the write, so tools/ecodry then
// falls back to the GnoVM run (exit status 3).
func (z *zzHist) check() {
	full := z.h[:cap(z.h)]
	if !bytes.Equal(unsafe.Slice((*byte)(unsafe.Pointer(&full[0])), len(full)), unsafe.Slice((*byte)(unsafe.Pointer(&z.s[0])), len(z.s))) {
		os.Stdout.WriteString("@@written\n")
		os.Exit(3)
	}
}

func zzScore(x, y zzpd.Move, pa, pb int64) (int64, int64) {
	if x == zzpd.C {
		if y == zzpd.C {
			return pa + zzpd.R, pb + zzpd.R
		}
		return pa + zzpd.S, pb + zzpd.T
	} else if y == zzpd.C {
		return pa + zzpd.T, pb + zzpd.S
	}
	return pa + zzpd.P, pb + zzpd.P
}

// playF of tools/ecodry's dry-run league: one clean match of n moves
func zzPlayF(sa, sb zzpd.Strategy, seed string, j, i, n int) (int64, int64) {
	a := sa.NewPlayer(zzTold, zzPlayerSeed(seed, j, i, 0))
	b := sb.NewPlayer(zzTold, zzPlayerSeed(seed, j, i, 1))
	ha, hb := zzNew(n), zzNew(n)
	var pa, pb int64
	for t := 0; t < n; t++ {
		x := a.Move(ha.h, hb.h)
		ha.check()
		hb.check()
		y := b.Move(hb.h, ha.h)
		ha.check()
		hb.check()
		if x != zzpd.C {
			x = zzpd.D
		}
		if y != zzpd.C {
			y = zzpd.D
		}
		ha.add(x)
		hb.add(y)
		pa, pb = zzScore(x, y, pa, pb)
	}
	return pa, pb
}

// playP of tools/ecodry's dry-run noisy league: one game of n moves with the
// league's misreads (side 0 misreads side 1's move t when misread(base0, t))
func zzPlayP(sa, sb zzpd.Strategy, seed string, j, i, g, n int) (int64, int64) {
	a := sa.NewPlayer(zzTold, zzNPlayerSeed(seed, j, i, g, 0))
	b := sb.NewPlayer(zzTold, zzNPlayerSeed(seed, j, i, g, 1))
	na, nb := zzNoiseBase(seed, j, i, g, 0), zzNoiseBase(seed, j, i, g, 1)
	ha, hb := zzNew(n), zzNew(n)
	va := zzNew(n) // side 0's view of side 1's moves
	vb := zzNew(n) // side 1's view of side 0's moves
	var pa, pb int64
	for t := 0; t < n; t++ {
		x := a.Move(ha.h, va.h)
		ha.check()
		va.check()
		y := b.Move(hb.h, vb.h)
		hb.check()
		vb.check()
		if x != zzpd.C {
			x = zzpd.D
		}
		if y != zzpd.C {
			y = zzpd.D
		}
		ha.add(x)
		hb.add(y)
		sy, sx := y, x
		if zzMisread(na, t) {
			sy = y.Flip()
		}
		if zzMisread(nb, t) {
			sx = x.Flip()
		}
		va.add(sy)
		vb.add(sx)
		pa, pb = zzScore(x, y, pa, pb)
	}
	return pa, pb
}

func zzMatchP(sa, sb zzpd.Strategy, seed string, j, i int) (int64, int64, int) {
	var pa, pb int64
	moves := 0
	for g := 0; g < zzGames; g++ {
		n := zzNLen(seed, j, i, g)
		a, b := zzPlayP(sa, sb, seed, j, i, g, n)
		pa, pb, moves = pa+a, pb+b, moves+n
	}
	return pa, pb, moves
}

// one forecast seed's trial line, as trialJSON in tools/ecodry's filetest prints it
func zzTrial(path, name string, k int, code string, v, done int, benched string, noisy bool) string {
	seed := zzHash("forecast|" + strconv.Itoa(k) + "|" + code)
	me := zzpd.Strategy(strategy{})
	out := "{\"id\":" + strconv.Quote(path) + ",\"name\":" + strconv.Quote(name)
	m := ""
	for j := 0; j < 15 && j < done; j++ {
		if benched[j] == '1' {
			continue
		}
		var a, b int64
		var n int
		if noisy {
			a, b, n = zzMatchP(zzlegends.Get(j), me, seed, j, v)
		} else {
			n = zzLen(seed, j, v)
			a, b = zzPlayF(zzlegends.Get(j), me, seed, j, v, n)
		}
		if m != "" {
			m += ","
		}
		m += "[" + strconv.Itoa(j) + "," + strconv.FormatInt(b, 10) + "," + strconv.FormatInt(a, 10) + "," + strconv.Itoa(n) + "]"
	}
	var b int64
	var n int
	if noisy {
		_, b, n = zzMatchP(me, me, seed, v, v)
	} else {
		n = zzLen(seed, v, v)
		_, b = zzPlayF(me, me, seed, v, v, n)
	}
	return out + ",\"self\":" + strconv.FormatInt(b, 10) + ",\"selfMoves\":" + strconv.Itoa(n) + ",\"m\":[" + m + "]}"
}

func main() {
	// an endless recursion stops here, as a crash, well before the machine runs out of memory
	debug.SetMaxStack(64 << 20)
	in, _ := bufio.NewReader(os.Stdin).ReadString('\n')
	f := strings.Fields(in)
	if len(f) != 10 {
		panic("zzmain: want 10 fields on stdin")
	}
	num := func(s string) int {
		x, err := strconv.Atoi(s)
		if err != nil {
			panic(err)
		}
		return x
	}
	seeds, nseeds, code, path := num(f[0]), num(f[1]), f[2], f[3]
	name := strategy{}.Name()
	out := ""
	for k := 0; k < seeds; k++ {
		out += "@@trial\n" + zzTrial(path, name, k, code, num(f[4]), num(f[5]), f[6], false) + "\n"
	}
	for k := 0; k < nseeds; k++ {
		out += "@@ntrial\n" + zzTrial(path, name, k, code, num(f[7]), num(f[8]), f[9], true) + "\n"
	}
	os.Stdout.WriteString(out)
}
