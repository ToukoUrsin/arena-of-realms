package ecology

import (
	"strconv"
	"testing"

	"gno.land/p/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/replicator"
)

// These tests exist to print their gas (gno test -v): Render and
// HistoryJSON run as vm/qrender and vm/qeval queries, which stop at
// 3,000,000,000 gas on a default node. Each test's gas includes synth.

func synth(n, recs int) {
	progs, hist = nil, nil
	shares = replicator.Equal(n)
	for k := 0; k < n; k++ {
		progs = append(progs, &prog{L: k, ID: "gno.land/r/g1test/p" + strconv.Itoa(k), Name: "Program " + strconv.Itoa(k), Below: -1, Taker: -1, BenchedGen: -1, Peak: shares[k]})
	}
	for g := 0; g < recs*Every; g += Every {
		gen = g
		snap()
	}
}

func TestGasSynth60(t *testing.T)   { synth(60, 1000) }
func TestGasRender60(t *testing.T)  { synth(60, 1000); Render("") }
func TestGasProg60(t *testing.T)    { synth(60, 1000); Render("prog/" + progs[30].ID) }
func TestGasHistory60(t *testing.T) { synth(60, 1000); HistoryJSON(10) }
func TestGasSynth16(t *testing.T)   { synth(16, 200) }
func TestGasRender16(t *testing.T)  { synth(16, 200); Render("") }
