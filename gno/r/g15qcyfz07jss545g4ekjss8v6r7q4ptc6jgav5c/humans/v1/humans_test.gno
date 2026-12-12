package humans

import (
	"strings"
	"testing"
)

func TestRecordKeepsSenderAndLines(t *testing.T) {
	record(address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq"), 77, "2026-12-12|1980/tft|Ada|  |46|41|15|beat\n2026-12-12|1980/tft|Bo *x*||40|40|15|tied\n")
	if Count() != 1 {
		t.Fatalf("count %d", Count())
	}
	j := BatchJSON(0)
	for _, want := range []string{"\"sender\":\"g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq\"", "\"2026-12-12|1980/tft|Ada|  |46|41|15|beat\"", "Bo *x*", "\"height\":77"} {
		if !strings.Contains(j, want) {
			t.Fatalf("BatchJSON lacks %q: %s", want, j)
		}
	}
	page := Render("")
	if !strings.Contains(page, "sent by g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq") || !strings.Contains(page, "Bo \\*x\\*") {
		t.Fatalf("Render: %s", page)
	}
	if s := SinceJSON(0); !strings.HasPrefix(s, "[{\"i\":0,") || !strings.HasSuffix(s, "]}]") {
		t.Fatalf("SinceJSON: %s", s)
	}
	if SinceJSON(5) != "[]" {
		t.Fatalf("SinceJSON(5) = %s", SinceJSON(5))
	}
}

func TestRecordRefusesBadSizes(t *testing.T) {
	for _, c := range []string{"", "\n", "a\n\nb", strings.Repeat("x", MaxLineLen+1), strings.Repeat("a\n", MaxLines+1)} {
		func() {
			defer func() {
				if recover() == nil {
					t.Fatalf("record(%q) did not panic", c)
				}
			}()
			record(address("g1u7y667z64x2h7vc6fmpcprgey4ck233jaww9zq"), 78, c)
		}()
	}
}
