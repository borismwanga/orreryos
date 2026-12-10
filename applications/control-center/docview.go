package main

import (
	"io/fs"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/container"
	"fyne.io/fyne/v2/dialog"
	"fyne.io/fyne/v2/widget"
)

// docReader shows Markdown/text documents from the stick inside the centre column,
// with working links between documents and a back history. Read-only.
type docReader struct {
	w       fyne.Window
	root    string
	ev      *events
	host    *fyne.Container // the centre column
	index   func()          // re-show the document list
	history []string        // slash paths relative to root
}

// ListDocs finds readable documents: Markdown anywhere except inside app/ISO/media payloads, plus Documentation/*.txt.
func ListDocs(root string) []string {
	// PERSONAL is excluded on purpose: personal files must never be surfaced by the Control Center.
	skip := map[string]bool{"apps": true, "iso": true, "media": true, "personal": true, "system volume information": true, "_work": true, "fonts": true, "ventoy": true}
	var out []string
	filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		rel, _ := filepath.Rel(root, p)
		rel = filepath.ToSlash(rel)
		if d.IsDir() {
			if p != root && (skip[strings.ToLower(d.Name())] || strings.Count(rel, "/") >= 3) {
				return filepath.SkipDir
			}
			return nil
		}
		ext := strings.ToLower(filepath.Ext(p))
		if ext == ".md" || (ext == ".txt" && strings.HasPrefix(rel, "Documentation/")) {
			out = append(out, rel)
		}
		return nil
	})
	for _, extra := range []string{"Apps/README.md", "Media/README.md", "PERSONAL/README.md"} { // READMEs inside skipped folders
		if _, err := os.Stat(filepath.Join(root, filepath.FromSlash(extra))); err == nil {
			out = append(out, extra)
		}
	}
	sort.Slice(out, func(i, j int) bool { return docOrder(out[i]) < docOrder(out[j]) })
	return out
}

// docOrder puts the index first, then the root README, then Documentation, then everything else.
func docOrder(rel string) string {
	switch {
	case rel == "Documentation/INDEX.md":
		return "0"
	case rel == "README.md":
		return "1"
	case strings.HasPrefix(rel, "Documentation/") && strings.HasSuffix(rel, ".md"):
		return "2" + strings.ToLower(rel)
	case strings.HasSuffix(rel, ".txt"):
		return "4" + strings.ToLower(rel)
	}
	return "3" + strings.ToLower(rel)
}

func (d *docReader) Open(rel string) {
	d.history = append(d.history, rel)
	d.render(rel)
}

func (d *docReader) back() {
	if len(d.history) < 2 {
		d.history = nil
		d.index()
		return
	}
	d.history = d.history[:len(d.history)-1]
	d.render(d.history[len(d.history)-1])
}

func (d *docReader) render(rel string) {
	full := filepath.Join(d.root, filepath.FromSlash(rel))
	data, err := os.ReadFile(full)
	if err != nil {
		dialog.ShowError(err, d.w)
		return
	}
	var rt *widget.RichText
	if strings.HasSuffix(strings.ToLower(rel), ".md") {
		rt = widget.NewRichTextFromMarkdown(tablesToLists(string(data)))
		d.wireLinks(rt.Segments, path.Dir(rel))
	} else {
		rt = widget.NewRichText(&widget.TextSegment{Style: widget.RichTextStyleCodeBlock, Text: string(data)})
	}
	rt.Wrapping = fyne.TextWrapWord

	buttons := container.NewHBox(
		textButton("[ back ]", d.back),
		textButton("[ all documents ]", func() { d.history = nil; d.index() }),
		textButton("[ open externally ]", func() {
			if err := OpenDocument(full); err != nil {
				dialog.ShowError(err, d.w)
			}
		}),
	)
	head := container.NewVBox(sectionHeader("DOC", strings.ToUpper(rel), mainWidth), buttons)
	d.host.Objects = []fyne.CanvasObject{container.NewBorder(head, nil, nil, nil, container.NewVScroll(rt))}
	d.host.Refresh()
	d.ev.add("read " + strings.ToLower(path.Base(rel)))
}

// wireLinks makes relative links open inside the reader; web links go to the host browser on click.
func (d *docReader) wireLinks(segs []widget.RichTextSegment, dir string) {
	for _, s := range segs {
		switch t := s.(type) {
		case *widget.HyperlinkSegment:
			u := t.URL
			if u == nil {
				continue
			}
			if u.Scheme != "" { // http(s), mailto: only on an explicit click
				target := u
				t.OnTapped = func() { fyne.CurrentApp().OpenURL(target); d.ev.add("external link opened") }
				continue
			}
			if u.Path == "" { // "#anchor" inside the same document: nothing to do
				t.OnTapped = func() {}
				continue
			}
			p, _ := url.PathUnescape(u.Path)
			target := path.Clean(path.Join(dir, p))
			if strings.HasPrefix(target, "../") || target == ".." { // never leave the stick
				t.OnTapped = func() {}
				continue
			}
			t.OnTapped = func() {
				if fi, err := os.Stat(filepath.Join(d.root, filepath.FromSlash(target))); err == nil && fi.IsDir() {
					if _, err := os.Stat(filepath.Join(d.root, filepath.FromSlash(target), "README.md")); err == nil {
						d.Open(target + "/README.md")
					}
					return
				}
				if ext := strings.ToLower(path.Ext(target)); ext == ".md" || ext == ".txt" {
					d.Open(target)
					return
				}
				OpenDocument(filepath.Join(d.root, filepath.FromSlash(target))) // other files: host default app
			}
		case *widget.ListSegment:
			d.wireLinks(t.Items, dir)
		case *widget.ParagraphSegment:
			d.wireLinks(t.Texts, dir)
		}
	}
}

// tablesToLists rewrites GFM tables (which Fyne's RichText cannot draw) as bullet lists:
//   - first cell — Header2: cell2 · Header3: cell3
//
// Inline Markdown (links, code, bold) inside cells is kept, so links still work.
func tablesToLists(md string) string {
	lines := strings.Split(strings.ReplaceAll(md, "\r\n", "\n"), "\n")
	var out []string
	isRow := func(s string) bool {
		t := strings.TrimSpace(s)
		return strings.HasPrefix(t, "|") && strings.HasSuffix(t, "|")
	}
	isSep := func(s string) bool {
		return isRow(s) && strings.Trim(strings.TrimSpace(s), "|-: ") == ""
	}
	cells := func(s string) []string {
		t := strings.TrimSpace(s)
		parts := strings.Split(t[1:len(t)-1], "|")
		for i := range parts {
			parts[i] = strings.TrimSpace(parts[i])
		}
		return parts
	}
	inFence := false
	for i := 0; i < len(lines); i++ {
		if strings.HasPrefix(strings.TrimSpace(lines[i]), "```") {
			inFence = !inFence
		}
		if inFence || !isRow(lines[i]) || i+1 >= len(lines) || !isSep(lines[i+1]) {
			out = append(out, lines[i])
			continue
		}
		head := cells(lines[i])
		i += 2
		for ; i < len(lines) && isRow(lines[i]); i++ {
			row := cells(lines[i])
			item := "- " + row[0]
			var rest []string
			for c := 1; c < len(row); c++ {
				if row[c] == "" || row[c] == "—" || row[c] == "-" {
					continue
				}
				h := ""
				if c < len(head) && head[c] != "" {
					h = head[c] + ": "
				}
				rest = append(rest, h+row[c])
			}
			if len(rest) > 0 {
				item += " — " + strings.Join(rest, " · ")
			}
			out = append(out, item)
		}
		out = append(out, "")
		i--
	}
	return strings.Join(out, "\n")
}
