package main

import (
	"fmt"
	"image/color"
	"unicode/utf8"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/canvas"
	"fyne.io/fyne/v2/container"
	"fyne.io/fyne/v2/widget"
)

// Building blocks for the orreryOS panel grammar:
//   // NAME.0x001 — QUALIFIER
//   ───────────
//   KEY        value
//   ───────────
//   CAPTION — detail

const devID = "0x001" // PCU-001; orreryOS uses 0xL13 the same way

func label(s string, c color.Color, size float32, bold bool) *canvas.Text {
	t := canvas.NewText(s, c)
	t.TextStyle = fyne.TextStyle{Monospace: true, Bold: bold}
	t.TextSize = size
	return t
}

// pad fixes a string to n monospace cells so columns line up without a table widget.
func pad(s string, n int) string {
	if utf8.RuneCountInString(s) > n {
		r := []rune(s)
		return string(r[:n-1]) + "…"
	}
	return fmt.Sprintf("%-*s", n, s)
}

// rule is a short fixed-width line (orreryOS rules do not span the screen).
func rule(width float32) fyne.CanvasObject {
	r := canvas.NewRectangle(colHeader)
	r.SetMinSize(fyne.NewSize(width, 1))
	return container.NewHBox(r)
}

func sectionHeader(name, qualifier string, width float32) fyne.CanvasObject {
	s := "// " + name + "." + devID
	if qualifier != "" {
		s += " — " + qualifier
	}
	return container.NewVBox(label(s, colHeader, 12, false), rule(width))
}

func caption(s string, width float32) fyne.CanvasObject {
	return container.NewVBox(rule(width), label(s, colMuted, 12, false))
}

func kv(key, value string, vc color.Color) fyne.CanvasObject {
	return container.NewHBox(label(pad(key, 11), colText, 12, false), label(value, vc, 12, false))
}

func textButton(text string, tap func()) *widget.Button {
	b := widget.NewButton(text, tap)
	b.Importance = widget.LowImportance
	return b
}
