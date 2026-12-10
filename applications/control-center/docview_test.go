package main

import (
	"strings"
	"testing"
)

func TestTablesToLists(t *testing.T) {
	in := "intro\n\n| Document | What |\n|---|---|\n| [`AI.md`](AI.md) | Offline AI |\n| x | — |\n\n```\n| not | a table |\n|---|---|\n```\n"
	out := tablesToLists(in)
	if !strings.Contains(out, "- [`AI.md`](AI.md) — What: Offline AI") {
		t.Fatalf("table row not converted, links lost:\n%s", out)
	}
	if !strings.Contains(out, "- x\n") {
		t.Fatalf("empty/dash cells should be dropped:\n%s", out)
	}
	if !strings.Contains(out, "| not | a table |") {
		t.Fatalf("tables inside code fences must stay untouched:\n%s", out)
	}
}

func TestListDocsOnStick(t *testing.T) {
	root, err := FindRoot()
	if err != nil {
		t.Skip("NOMAD stick not mounted")
	}
	docs := ListDocs(root)
	if len(docs) == 0 || docs[0] != "Documentation/INDEX.md" {
		t.Fatalf("INDEX.md should come first, got %v", docs)
	}
	for _, d := range docs {
		if strings.HasPrefix(d, "Apps/") && d != "Apps/README.md" {
			t.Fatalf("app payload markdown leaked into docs: %s", d)
		}
		if strings.HasPrefix(d, "PERSONAL/") && d != "PERSONAL/README.md" {
			t.Fatalf("personal file surfaced in docs: %s", d)
		}
	}
	t.Logf("%d documents: %v", len(docs), docs)
}
