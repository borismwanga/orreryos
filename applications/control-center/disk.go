package main

import (
	"fmt"
	"strings"
	"time"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/canvas"
	"fyne.io/fyne/v2/container"
)

// VolInfo describes one mounted partition (see disk_windows.go / disk_other.go).
type VolInfo struct {
	Label string
	FS    string
	Total uint64
	Free  uint64
}

// bootPartition finds Ventoy's VTOYEFI partition if the host gave it a drive letter / mount point.
func bootPartition() (VolInfo, bool) {
	for _, c := range volumeCandidates() {
		if v, err := volumeInfo(c); err == nil && strings.EqualFold(v.Label, "VTOYEFI") {
			return v, true
		}
	}
	return VolInfo{}, false
}

// diskPanel shows usage of the NOMAD data partition and refreshes itself every 15 s.
func diskPanel(root string) fyne.CanvasObject {
	volume := label("", colBright, 12, false)
	used := label("", colBright, 12, false)
	free := label("", colBright, 12, false)
	boot := label("", colMuted, 12, false)

	const barH = 6
	frame := canvas.NewRectangle(colBackground)
	frame.SetMinSize(fyne.NewSize(sideWidth, barH))
	track := canvas.NewRectangle(colHover)
	fill := canvas.NewRectangle(colHeader)
	pct := label("", colMuted, 11, false)
	bar := container.NewStack(frame, container.NewWithoutLayout(track, fill))

	update := func() {
		v, err := volumeInfo(root)
		if err != nil || v.Total == 0 {
			volume.Text = "unavailable"
			volume.Refresh()
			return
		}
		u := v.Total - v.Free
		frac := float32(u) / float32(v.Total)
		volume.Text = v.Label + " · " + strings.ToLower(v.FS)
		used.Text = humanSize(int64(u)) + " / " + humanSize(int64(v.Total))
		free.Text = humanSize(int64(v.Free))
		pct.Text = fmt.Sprintf("%.1f%% USED", frac*100)
		track.Move(fyne.NewPos(0, 0))
		track.Resize(fyne.NewSize(sideWidth, barH))
		fill.Move(fyne.NewPos(0, 0))
		fill.Resize(fyne.NewSize(sideWidth*frac, barH))
		if b, ok := bootPartition(); ok {
			boot.Text = fmt.Sprintf("%s · %s · %s", b.Label, strings.ToLower(b.FS), humanSize(int64(b.Total)))
		} else {
			boot.Text = "vtoyefi · not mounted"
		}
		for _, o := range []fyne.CanvasObject{volume, used, free, pct, boot, track, fill} {
			o.Refresh()
		}
	}
	update()
	go func() {
		for range time.Tick(15 * time.Second) {
			fyne.Do(update)
		}
	}()

	return container.NewVBox(
		sectionHeader("DISK", "STORAGE", sideWidth),
		container.NewHBox(label(pad("P1.DATA", 11), colText, 12, false), volume),
		container.NewHBox(label(pad("USED", 11), colText, 12, false), used),
		container.NewHBox(label(pad("FREE", 11), colText, 12, false), free),
		bar, pct,
		container.NewHBox(label(pad("P2.BOOT", 11), colText, 12, false), boot),
		caption("MBR — 2 PARTITIONS · VENTOY", sideWidth),
	)
}
