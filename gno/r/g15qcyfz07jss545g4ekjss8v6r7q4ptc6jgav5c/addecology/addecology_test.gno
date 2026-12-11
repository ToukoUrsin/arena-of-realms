package addecology

import (
	"strings"
	"testing"
)

func TestExampleSettlesAtTwoThirds(t *testing.T) {
	got := Example()
	if got != "hawks 66.67%, doves 33.33%" {
		t.Fatalf("Example() = %q", got)
	}
}

func TestRenderShowsTheCodeItRuns(t *testing.T) {
	page := Render("")
	for _, want := range []string{exampleSrc, "**" + Example() + "**", "/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/rps/v1"} {
		if !strings.Contains(page, want) {
			t.Fatalf("Render lacks %q", want)
		}
	}
	if n := strings.Count(exampleSrc, "\n") + 2; n != 10 { // the import line, then the body
		t.Fatalf("the example has %d lines, not 10", n)
	}
}
