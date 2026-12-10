package main

import (
	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/canvas"
	"fyne.io/fyne/v2/container"
	"fyne.io/fyne/v2/driver/desktop"
	"fyne.io/fyne/v2/layout"
	"fyne.io/fyne/v2/widget"
)

// navRow is one clickable index line:  › 01 BROWSER            03
type navRow struct {
	widget.BaseWidget
	bg                     *canvas.Rectangle
	mark, num, name, count *canvas.Text
	onTap                  func()
	selected               bool
}

func newNavRow(num, name, count string, onTap func()) *navRow {
	r := &navRow{
		bg:    canvas.NewRectangle(colBackground),
		mark:  label(" ", colAccent, 12, false),
		num:   label(num, colMuted, 12, false),
		name:  label(pad(name, 17), colText, 12, false),
		count: label(count, colMuted, 12, false),
		onTap: onTap,
	}
	r.ExtendBaseWidget(r)
	return r
}

func (r *navRow) CreateRenderer() fyne.WidgetRenderer {
	row := container.NewHBox(r.mark, r.num, r.name, r.count)
	return widget.NewSimpleRenderer(container.NewStack(r.bg, container.New(layout.NewCustomPaddedLayout(1, 1, 2, 2), row)))
}

func (r *navRow) SetSelected(on bool) {
	r.selected = on
	r.mark.Text, r.name.Color, r.bg.FillColor = " ", colText, colBackground
	if on {
		r.mark.Text, r.name.Color, r.bg.FillColor = "›", colBright, colSurface
	}
	r.Refresh()
}

func (r *navRow) SetCount(s string) { r.count.Text = s; r.count.Refresh() }

func (r *navRow) Tapped(*fyne.PointEvent) {
	if r.onTap != nil {
		r.onTap()
	}
}

func (r *navRow) Cursor() desktop.Cursor { return desktop.PointerCursor }

func (r *navRow) MouseIn(*desktop.MouseEvent) {
	if !r.selected {
		r.bg.FillColor = colHover
		r.bg.Refresh()
	}
}

func (r *navRow) MouseMoved(*desktop.MouseEvent) {}

func (r *navRow) MouseOut() {
	if !r.selected {
		r.bg.FillColor = colBackground
		r.bg.Refresh()
	}
}
