package main

// Shared settings (V1.1): one file on SOL that every Orrery surface reads (the default palette and type, where you
// are for the weather, units, bookmarks). Home serves it to anyone on the network, GET /api/settings; Control edits
// it behind the login, PUT /api/settings, and every save is audited like an action. Each machine keeps only its
// host code and an optional palette override locally. No file yet: the defaults (no location means each device
// finds itself, as before).

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

type Bookmark struct {
	Name string `json:"name"`
	URL  string `json:"url"`
}

type Location struct {
	Name string   `json:"name"` // shown and sent to the weather service, e.g. "Ghent"; empty: located by IP
	Lat  *float64 `json:"lat"`
	Lon  *float64 `json:"lon"`
}

type Units struct {
	Temperature string `json:"temperature"` // C | F
	Wind        string `json:"wind"`        // km/h | m/s | mph
	Clock       string `json:"clock"`       // 24h | 12h
}

type Settings struct {
	Version   int        `json:"version"`
	Palette   string     `json:"palette"` // a | b | c
	Type      string     `json:"type"`    // mono | sans
	Location  Location   `json:"location"`
	Units     Units      `json:"units"`
	Bookmarks []Bookmark `json:"bookmarks"`
	Updated   string     `json:"updated,omitempty"`
}

const maxBookmarks = 24

func defaultSettings(palette string) Settings {
	if !slices.Contains([]string{"a", "b", "c"}, palette) {
		palette = "a"
	}
	return Settings{Version: 1, Palette: palette, Type: "mono", Units: Units{"C", "km/h", "24h"}, Bookmarks: []Bookmark{}}
}

func (s *Settings) validate() error {
	s.Version = 1
	if !slices.Contains([]string{"a", "b", "c"}, s.Palette) {
		return fmt.Errorf("palette must be a, b or c")
	}
	if !slices.Contains([]string{"mono", "sans"}, s.Type) {
		return fmt.Errorf("type must be mono or sans")
	}
	if !slices.Contains([]string{"C", "F"}, s.Units.Temperature) || !slices.Contains([]string{"km/h", "m/s", "mph"}, s.Units.Wind) ||
		!slices.Contains([]string{"24h", "12h"}, s.Units.Clock) {
		return fmt.Errorf("units: temperature C|F, wind km/h|m/s|mph, clock 24h|12h")
	}
	s.Location.Name = strings.TrimSpace(s.Location.Name)
	if len(s.Location.Name) > 80 {
		return fmt.Errorf("location name: 80 characters at most")
	}
	if (s.Location.Lat == nil) != (s.Location.Lon == nil) {
		return fmt.Errorf("location: give both latitude and longitude, or neither")
	}
	if s.Location.Lat != nil && (*s.Location.Lat < -90 || *s.Location.Lat > 90 || *s.Location.Lon < -180 || *s.Location.Lon > 180) {
		return fmt.Errorf("location: latitude -90..90, longitude -180..180")
	}
	if s.Bookmarks == nil {
		s.Bookmarks = []Bookmark{}
	}
	if len(s.Bookmarks) > maxBookmarks {
		return fmt.Errorf("bookmarks: %d at most", maxBookmarks)
	}
	for i := range s.Bookmarks {
		b := &s.Bookmarks[i]
		b.Name, b.URL = strings.TrimSpace(b.Name), strings.TrimSpace(b.URL)
		u, err := url.Parse(b.URL)
		if b.Name == "" || len(b.Name) > 40 || err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
			return fmt.Errorf("bookmark %d: a name (40 characters at most) and an http(s) address", i+1)
		}
	}
	return nil
}

type SettingsStore struct {
	path, palette string // palette: the server's ORRERY_PALETTE, the default before anything is saved
	mu            sync.Mutex
}

func NewSettingsStore(cfg Config) *SettingsStore {
	return &SettingsStore{path: cfg.SettingsFile, palette: cfg.Palette}
}

// Get reads the file each time (it is small, and Home sees Control's saves at once); a missing or broken file gives
// the defaults, so the surfaces keep working.
func (ss *SettingsStore) Get() Settings {
	s := defaultSettings(ss.palette)
	if ss.path == "" {
		return s
	}
	b, err := os.ReadFile(ss.path)
	if err != nil {
		return s
	}
	var f Settings
	if json.Unmarshal(b, &f) != nil || f.validate() != nil {
		return s
	}
	return f
}

// Put validates and writes the file atomically (a temporary file, then a rename).
func (ss *SettingsStore) Put(s Settings) (Settings, error) {
	if ss.path == "" {
		return s, errors.New("SETTINGS_FILE is not set")
	}
	if err := s.validate(); err != nil {
		return s, err
	}
	s.Updated = time.Now().UTC().Format(time.RFC3339)
	ss.mu.Lock()
	defer ss.mu.Unlock()
	b, _ := json.MarshalIndent(s, "", "  ")
	tmp, err := os.CreateTemp(filepath.Dir(ss.path), ".settings-*.json")
	if err != nil {
		return s, fmt.Errorf("can't write next to %s: %w", ss.path, err)
	}
	if _, err = tmp.Write(append(b, '\n')); err == nil {
		err = tmp.Close()
	}
	if err == nil {
		err = os.Rename(tmp.Name(), ss.path)
	}
	if err != nil {
		os.Remove(tmp.Name())
		return s, err
	}
	return s, nil
}

// get serves the settings to any surface, from any origin (the homepage runs as a browser extension).
func (ss *SettingsStore) get(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	json.NewEncoder(w).Encode(ss.Get())
}

// put saves them (Control, signed in, same-origin like every action) and audits the save.
func (ss *SettingsStore) put(acts *Actions) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := sameOrigin(r); err != nil {
			http.Error(w, err.Error(), http.StatusForbidden)
			return
		}
		var s Settings
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&s) != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		entry := ActionLog{Time: time.Now(), Kind: "settings", Target: "shared", Op: "save", From: clientIP(r), State: Live}
		saved, err := ss.Put(s)
		if err != nil {
			entry.State, entry.Error = Fault, err.Error()
			go acts.audit(entry)
			http.Error(w, err.Error(), http.StatusUnprocessableEntity)
			return
		}
		go acts.audit(entry)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(saved)
	}
}
