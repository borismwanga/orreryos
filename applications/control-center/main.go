// NOMAD Control Center: the device's home screen.
// Reads Config/apps.json from the NOMAD volume and launches verified apps for the current platform.
// Offline only: no network access, no telemetry, and nothing written to the stick.
// Visual language follows orreryOS: floating panels, // NAME.0xID headers, grey hierarchy.
package main

import (
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/app"
	"fyne.io/fyne/v2/canvas"
	"fyne.io/fyne/v2/container"
	"fyne.io/fyne/v2/dialog"
	"fyne.io/fyne/v2/layout"
	"fyne.io/fyne/v2/widget"
)

const (
	docsID    = "_docs"
	libID     = "_library"
	assistID  = "_assist"
	sideWidth = 230
	mainWidth = 560
)

// events is the in-memory activity log shown in the right column (never written to disk).
type events struct{ box *fyne.Container }

func (e *events) add(s string) {
	col := colText
	if strings.Contains(s, "fail") || strings.Contains(s, "refused") {
		col = colDanger
	}
	// fixed width so a long file name cannot widen the right column
	e.box.Add(label(time.Now().Format("15:04:05")+"  "+strings.TrimRight(pad(s, 24), " "), col, 11, false))
	if len(e.box.Objects) > 10 {
		e.box.Objects = e.box.Objects[1:]
	}
	e.box.Refresh()
}

func main() {
	a := app.NewWithID("io.nomad.controlcenter")
	a.Settings().SetTheme(&nomadTheme{})
	w := a.NewWindow("NOMAD // CONTROL CENTER")
	w.Resize(fyne.NewSize(1240, 720))

	root, err := FindRoot()
	if err != nil {
		w.SetContent(fatal(err))
		w.ShowAndRun()
		return
	}
	m, err := LoadManifest(root)
	if err != nil {
		w.SetContent(fatal(err))
		w.ShowAndRun()
		return
	}
	platform := CurrentPlatform()
	ev := &events{box: container.NewVBox()}

	categories := append(append([]Category{}, m.Categories...),
		Category{ID: assistID, Label: "AI ASSIST"}, Category{ID: libID, Label: "MEDIA LIBRARY"}, Category{ID: docsID, Label: "DOCS & PROTOCOL"})
	as := NewAssistant(root, m, platform)
	a.Lifecycle().SetOnStopped(as.Stop) // never leave an engine running after the window closes
	content := container.NewStack()
	preview := container.NewStack() // right column, between SYS and EVENTS; used by the library
	media, _ := ScanMedia(root)

	show := func(idx int) {
		c := categories[idx]
		preview.Objects = nil
		var panel fyne.CanvasObject
		switch c.ID {
		case docsID:
			reader := &docReader{w: w, root: root, ev: ev, host: content}
			reader.index = func() {
				content.Objects = []fyne.CanvasObject{container.NewVScroll(docsPanel(root, reader))}
				content.Refresh()
			}
			panel = container.NewVScroll(docsPanel(root, reader))
		case assistID:
			panel = assistPanel(w, as, preview, ev)
		case libID:
			media, _ = ScanMedia(root) // rescan so newly copied files appear
			panel = libraryPanel(w, root, platform, m, media, preview, ev)
			preview.Objects = []fyne.CanvasObject{previewEmpty()}
		default:
			panel = container.NewVScroll(appsPanel(w, root, platform, m.AppsIn(c.ID), c.Label, ev))
		}
		content.Objects = []fyne.CanvasObject{panel}
		content.Refresh()
		preview.Refresh()
	}

	// two index blocks: app categories, then the built-in modules (assist, library, docs)
	count := func(id string) string {
		switch id {
		case docsID:
			return "--"
		case assistID:
			return fmt.Sprintf("%02d", len(m.Models))
		case libID:
			return fmt.Sprintf("%02d", len(media))
		}
		return fmt.Sprintf("%02d", len(m.AppsIn(id)))
	}
	var rows []*navRow
	selectRow := func(i int) {
		for j, r := range rows {
			r.SetSelected(j == i)
		}
		show(i)
		if categories[i].ID == libID {
			rows[i].SetCount(count(libID)) // library was just rescanned
		}
	}
	appIndex, moduleIndex := container.NewVBox(), container.NewVBox()
	nApps := len(m.Categories)
	for i, c := range categories {
		i := i
		num := i + 1
		if i >= nApps {
			num = i - nApps + 1
		}
		r := newNavRow(fmt.Sprintf("%02d", num), c.Label, count(c.ID), func() { selectRow(i) })
		rows = append(rows, r)
		if i < nApps {
			appIndex.Add(r)
		} else {
			moduleIndex.Add(r)
		}
	}

	// left: wordmark, both indexes, chrono
	wordmark := container.NewVBox(label("NOMAD", colBright, 34, false), label("FIELD SYSTEMS · PCU-001 · REV.01", colMuted, 11, false))
	indexes := container.NewVBox(wordmark, spacer(28),
		sectionHeader("INDEX", "APPLICATIONS", sideWidth), appIndex,
		caption(fmt.Sprintf("ENTRIES — %02d INDEXED", len(m.Apps)), sideWidth), spacer(22),
		sectionHeader("MODULES", "CORE", sideWidth), moduleIndex,
		caption(fmt.Sprintf("MODULES — %02d ONLINE", len(categories)-nApps), sideWidth))
	left := container.NewBorder(indexes, chrono(), nil, nil)

	// right: system readout, event log
	right := container.NewBorder(container.NewVBox(sysPanel(root, platform, m), spacer(24), diskPanel(root)), container.NewVBox(sectionHeader("EVENTS", "SESSION", sideWidth), ev.box), nil, nil,
		container.New(layout.NewCustomPaddedLayout(32, 24, 0, 0), container.NewVBox(preview)))

	center := content
	padded := func(o fyne.CanvasObject) fyne.CanvasObject {
		return container.New(layout.NewCustomPaddedLayout(28, 28, 30, 30), o)
	}
	w.SetContent(container.NewBorder(nil, nil, padded(left), padded(right), padded(center)))
	selectRow(0)
	ev.add("nomad online · " + platform)
	w.ShowAndRun()
}

func spacer(h float32) fyne.CanvasObject {
	r := canvas.NewRectangle(colBackground)
	r.SetMinSize(fyne.NewSize(1, h))
	return r
}

func chrono() fyne.CanvasObject {
	clock := label("", colBright, 40, false)
	date := label("", colText, 12, false)
	cal := label("", colMuted, 12, false)
	session := label("", colBright, 12, false)
	utc := label("", colBright, 12, false)
	start := time.Now()
	tick := func() {
		now := time.Now()
		_, wk := now.ISOWeek()
		el := time.Since(start)
		clock.Text = now.Format("15:04")
		date.Text = now.Format("Monday, 2 January 2006")
		cal.Text = fmt.Sprintf("WK.%02d · DOY.%03d · %s", wk, now.YearDay(), now.Format("MST"))
		session.Text = fmt.Sprintf("T+%02d:%02d:%02d", int(el.Hours()), int(el.Minutes())%60, int(el.Seconds())%60)
		utc.Text = now.UTC().Format("15:04:05")
		for _, t := range []*canvas.Text{clock, date, cal, session, utc} {
			t.Refresh()
		}
	}
	tick()
	go func() {
		for range time.Tick(time.Second) {
			fyne.Do(tick)
		}
	}()
	return container.NewVBox(sectionHeader("CHRONO", "", sideWidth), clock, date, cal, rule(sideWidth),
		container.NewHBox(label(pad("SESSION", 11), colText, 12, false), session),
		container.NewHBox(label(pad("UTC", 11), colText, 12, false), utc))
}

func sysPanel(root, platform string, m *Manifest) fyne.CanvasObject {
	host, _ := os.Hostname()
	avail := 0
	for _, a := range m.Apps {
		if a.TargetFor(platform) != nil {
			avail++
		}
	}
	vault, vc := "not created", colMuted
	if !strings.Contains(VaultStatus(root), "NOT CREATED") {
		vault, vc = "present", colBright
	}
	return container.NewVBox(
		sectionHeader("SYS", "", sideWidth),
		kv("HOST", strings.ToLower(host), colBright),
		kv("PLATFORM", platform, colBright),
		kv("ROOT", root, colBright),
		kv("APPS", fmt.Sprintf("%d / %d available", avail, len(m.Apps)), colBright),
		kv("MANIFEST", m.Generated, colBright),
		kv("VAULT", vault, vc),
		kv("LINK", "offline", colCool),
		kv("TELEMETRY", "none", colCool),
		caption("CONNECTED — NOMAD PCU-001", sideWidth),
	)
}

func appsPanel(w fyne.Window, root, platform string, apps []App, cat string, ev *events) fyne.CanvasObject {
	box := container.NewVBox(sectionHeader("APPS", cat, mainWidth),
		label("    "+pad("NAME", 19)+pad("PLATFORM", 14)+pad("TYPE", 9)+pad("REQUIRES", 12), colMuted, 12, false))
	avail := 0
	for n, ap := range apps {
		t := ap.TargetFor(platform)
		plat, kind, req := "—", "—", "—"
		if t != nil {
			avail++
			plat, kind = t.Platform, t.Kind
			if len(t.Requires) > 0 {
				req = strings.Join(t.Requires, ",")
			}
		}
		nameCol := colBright
		if t == nil {
			nameCol = colMuted
		}
		row := container.NewHBox(
			label(pad(fmt.Sprintf("%d.", n+1), 4), colMuted, 12, false),
			label(pad(strings.ToLower(ap.Name), 19), nameCol, 12, false),
			label(pad(plat, 14)+pad(kind, 9)+pad(req, 12), colText, 12, false),
		)
		if t == nil {
			row.Add(label("[ n/a ]", colDisabled, 12, false))
		} else {
			text := "[ launch ]"
			if t.Kind == "package" {
				text = "[ open ]"
			}
			btn := textButton(text, nil)
			btn.OnTapped = func() { launchTarget(w, root, ap, t, btn, text, ev) }
			row.Add(btn)
		}
		box.Add(row)
		if ap.Notes != "" {
			nc := colMuted
			if strings.HasPrefix(ap.Notes, "DANGER") {
				nc = colDanger
			}
			box.Add(label("      └ "+strings.ToLower(ap.Notes), nc, 11, false))
		}
	}
	box.Add(caption(fmt.Sprintf("ENTRIES — %02d LISTED · %02d AVAILABLE ON %s", len(apps), avail, strings.ToUpper(platform)), mainWidth))
	return box
}

func launchTarget(w fyne.Window, root string, ap App, t *Target, btn *widget.Button, text string, ev *events) {
	name := strings.ToLower(ap.Name)
	path, err := ResolveTarget(root, t.Path)
	if err != nil {
		ev.add(name + " refused")
		dialog.ShowError(err, w)
		return
	}
	btn.Disable()
	btn.SetText("[ verifying ]")
	go func() { // hashing (and on Linux unpacking) a large app from USB takes seconds; keep the UI responsive
		exe, env, err := Prepare(path, t)
		if err == nil {
			err = Launch(exe, t.Kind, env)
		}
		fyne.Do(func() {
			btn.Enable()
			btn.SetText(text)
			if err != nil {
				ev.add(name + " fail")
				dialog.ShowError(fmt.Errorf("%s: %w", ap.Name, err), w)
				return
			}
			ev.add(name + " · sha256 ok · started")
		})
	}()
}

func libraryPanel(w fyne.Window, root, platform string, m *Manifest, files []MediaFile, preview *fyne.Container, ev *events) fyne.CanvasObject {
	counts := map[string]int{}
	var total int64
	for _, f := range files {
		counts[f.Kind]++
		total += f.Size
	}
	head := container.NewVBox(sectionHeader("LIBRARY", "MEDIA", mainWidth),
		label("    "+pad("NAME", 34)+pad("TYPE", 7)+pad("SIZE", 10)+"MODIFIED", colMuted, 12, false))
	foot := caption(fmt.Sprintf("FILES — %02d IMAGE · %02d VIDEO · %02d AUDIO · %s",
		counts["image"], counts["video"], counts["audio"], humanSize(total)), mainWidth)
	if len(files) == 0 {
		return container.NewBorder(head, foot, nil, nil, container.NewVBox(
			label("    media/ is empty — copy files into Media/Images, Media/Video or Media/Audio", colMuted, 12, false)))
	}
	list := widget.NewList(
		func() int { return len(files) },
		func() fyne.CanvasObject {
			return container.NewHBox(label(pad("", 4), colMuted, 12, false), label(pad("", 34), colBright, 12, false),
				label(pad("", 17)+"0000-00-00 00:00", colText, 12, false))
		},
		func(i widget.ListItemID, o fyne.CanvasObject) {
			row, f := o.(*fyne.Container).Objects, files[i]
			row[0].(*canvas.Text).Text = pad(fmt.Sprintf("%d.", i+1), 4)
			row[1].(*canvas.Text).Text = pad(strings.ToLower(f.Rel), 34)
			row[2].(*canvas.Text).Text = pad(f.Kind, 7) + pad(humanSize(f.Size), 10) + f.Mod.Format("2006-01-02 15:04")
			for _, t := range row {
				t.Refresh()
			}
		},
	)
	list.OnSelected = func(i widget.ListItemID) {
		preview.Objects = []fyne.CanvasObject{previewPanel(w, root, platform, m, files[i], ev)}
		preview.Refresh()
	}
	return container.NewBorder(head, foot, nil, nil, list)
}

func previewEmpty() fyne.CanvasObject {
	return container.NewVBox(sectionHeader("PREVIEW", "", sideWidth), label("select a file", colMuted, 12, false))
}

func previewPanel(w fyne.Window, root, platform string, m *Manifest, f MediaFile, ev *events) fyne.CanvasObject {
	var view fyne.CanvasObject
	if f.Kind == "image" && f.Previewable() {
		img := canvas.NewImageFromFile(f.Path)
		img.FillMode = canvas.ImageFillContain
		img.SetMinSize(fyne.NewSize(sideWidth, 170))
		view = img
	} else {
		bg := canvas.NewRectangle(colSurface)
		bg.SetMinSize(fyne.NewSize(sideWidth, 170))
		glyph := map[string]string{"video": "▶  VIDEO", "audio": "♪  AUDIO", "image": "▣  IMAGE"}[f.Kind]
		view = container.NewStack(bg, container.NewCenter(label(glyph, colHeader, 14, false)))
	}
	info := container.NewVBox(
		kv("NAME", pad(strings.ToLower(f.Name), 18), colBright),
		kv("TYPE", f.Kind+" · "+strings.TrimPrefix(strings.ToLower(filepath.Ext(f.Name)), "."), colBright),
		kv("SIZE", humanSize(f.Size), colBright),
	)
	if f.Kind == "image" {
		info.Add(kv("PIXELS", f.Dimensions(), colBright))
	}
	info.Add(kv("MODIFIED", f.Mod.Format("2006-01-02 15:04"), colBright))
	text := "[ open ]"
	if f.Kind != "image" {
		text = "[ play ]"
	}
	act := textButton(text, func() { playMedia(w, root, platform, m, f, ev) })
	return container.NewVBox(sectionHeader("PREVIEW", strings.ToUpper(f.Kind), sideWidth), view, info, rule(sideWidth), container.NewHBox(act))
}

// playMedia prefers the verified VLC on the stick for audio/video, else the host's default app.
func playMedia(w fyne.Window, root, platform string, m *Manifest, f MediaFile, ev *events) {
	name := strings.ToLower(f.Name)
	if f.Kind != "image" {
		for _, a := range m.Apps {
			if t := a.TargetFor(platform); a.ID == "vlc" && t != nil && t.Kind == "run" {
				path, err := ResolveTarget(root, t.Path)
				if err == nil {
					err = VerifyHash(path, t.SHA256)
				}
				if err == nil {
					err = Launch(path, t.Kind, nil, f.Path)
				}
				if err != nil {
					ev.add("vlc fail")
					dialog.ShowError(err, w)
					return
				}
				ev.add("play " + name + " · vlc")
				return
			}
		}
	}
	if err := OpenDocument(f.Path); err != nil {
		ev.add("open fail")
		dialog.ShowError(err, w)
		return
	}
	ev.add("open " + name)
}

// docsPanel lists every document on the stick (ListDocs); [ read ] opens it in the built-in reader.
func docsPanel(root string, reader *docReader) fyne.CanvasObject {
	box := container.NewVBox(sectionHeader("DOCS", "REFERENCE", mainWidth),
		label("    "+pad("DOCUMENT", 26)+pad("LOCATION", 32), colMuted, 12, false))
	docs := ListDocs(root)
	for i, rel := range docs {
		rel := rel
		name := strings.ToLower(strings.TrimSuffix(path.Base(rel), path.Ext(rel)))
		if name == "readme" && path.Dir(rel) != "." {
			name = "readme · " + strings.ToLower(path.Base(path.Dir(rel)))
		}
		name = strings.ReplaceAll(name, "_", " ")
		box.Add(container.NewHBox(label(pad(fmt.Sprintf("%d.", i+1), 4), colMuted, 12, false),
			label(pad(name, 26), colBright, 12, false), label(pad(path.Dir(rel)+"/", 32), colText, 12, false),
			textButton("[ read ]", func() { reader.Open(rel) })))
	}
	box.Add(caption(fmt.Sprintf("DOCUMENTS — %02d INDEXED · LINKS OPEN IN PLACE", len(docs)), mainWidth))

	box.Add(spacer(30))
	box.Add(sectionHeader("PROTOCOL", "SECURITY", mainWidth))
	for i, r := range []string{
		"dismount the vault before ejecting the stick",
		"unlock the vault only on trusted computers",
		"keep recovery keys and passphrase backups off this device",
		"always safely remove / eject before unplugging",
	} {
		box.Add(container.NewHBox(label(pad(fmt.Sprintf("P-%02d", i+1), 6), colText, 12, false), label(r, colBright, 12, false)))
	}
	box.Add(caption(strings.ToUpper(VaultStatus(root)), mainWidth))
	return box
}

func fatal(err error) fyne.CanvasObject {
	return container.NewCenter(container.NewVBox(
		label("NOMAD", colBright, 34, false),
		sectionHeader("FAULT", "", 320),
		label(strings.ToLower(err.Error()), colDanger, 12, false)))
}
