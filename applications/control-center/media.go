package main

import (
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const maxMedia = 2000 // keep scans of a slow stick bounded

type MediaFile struct {
	Name string
	Rel  string // relative to Media/
	Path string
	Kind string // image | video | audio | other
	Size int64
	Mod  time.Time
}

var mediaKinds = map[string]string{
	".png": "image", ".jpg": "image", ".jpeg": "image", ".gif": "image", ".svg": "image",
	".bmp": "image", ".webp": "image", ".heic": "image",
	".mp4": "video", ".mkv": "video", ".mov": "video", ".avi": "video", ".webm": "video", ".m4v": "video",
	".mp3": "audio", ".flac": "audio", ".wav": "audio", ".ogg": "audio", ".opus": "audio", ".m4a": "audio", ".aac": "audio",
}

// previewable lists the image formats Fyne can draw in-app.
var previewable = map[string]bool{".png": true, ".jpg": true, ".jpeg": true, ".gif": true, ".svg": true}

func ScanMedia(root string) ([]MediaFile, error) {
	base := filepath.Join(root, "Media")
	var out []MediaFile
	err := filepath.WalkDir(base, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil // unreadable entry: skip, keep scanning
		}
		if strings.HasPrefix(d.Name(), ".") && p != base {
			if d.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if d.IsDir() || strings.EqualFold(d.Name(), "README.md") {
			return nil
		}
		kind, ok := mediaKinds[strings.ToLower(filepath.Ext(p))]
		if !ok {
			return nil
		}
		info, err := d.Info()
		if err != nil {
			return nil
		}
		rel, _ := filepath.Rel(base, p)
		out = append(out, MediaFile{Name: d.Name(), Rel: filepath.ToSlash(rel), Path: p, Kind: kind, Size: info.Size(), Mod: info.ModTime()})
		if len(out) >= maxMedia {
			return fs.SkipAll
		}
		return nil
	})
	sort.Slice(out, func(i, j int) bool { return strings.ToLower(out[i].Rel) < strings.ToLower(out[j].Rel) })
	return out, err
}

func (f MediaFile) Previewable() bool { return previewable[strings.ToLower(filepath.Ext(f.Name))] }

// Dimensions reads only the image header, not the whole file.
func (f MediaFile) Dimensions() string {
	fh, err := os.Open(f.Path)
	if err != nil {
		return "—"
	}
	defer fh.Close()
	cfg, _, err := image.DecodeConfig(fh)
	if err != nil {
		return "—"
	}
	return fmt.Sprintf("%d × %d", cfg.Width, cfg.Height)
}

func humanSize(n int64) string {
	const unit = 1024
	if n < unit {
		return fmt.Sprintf("%d B", n)
	}
	div, exp := int64(unit), 0
	for v := n / unit; v >= unit; v /= unit {
		div *= unit
		exp++
	}
	return fmt.Sprintf("%.1f %cB", float64(n)/float64(div), "KMGT"[exp])
}
