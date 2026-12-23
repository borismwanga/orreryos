package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSettingsDefaultsAndValidation(t *testing.T) {
	ss := &SettingsStore{path: filepath.Join(t.TempDir(), "settings.json"), palette: "b"}
	if s := ss.Get(); s.Palette != "b" || s.Units.Clock != "24h" || s.Location.Name != "" || len(s.Bookmarks) != 0 {
		t.Fatalf("defaults %+v", s)
	}
	lat, lon := 51.05, 3.72
	good := defaultSettings("a")
	good.Location = Location{Name: " Ghent ", Lat: &lat, Lon: &lon}
	good.Bookmarks = []Bookmark{{Name: "Home", URL: "http://home.sol.lan"}}
	saved, err := ss.Put(good)
	if err != nil || saved.Updated == "" || saved.Location.Name != "Ghent" {
		t.Fatalf("put %v %+v", err, saved)
	}
	if got := ss.Get(); got.Location.Name != "Ghent" || *got.Location.Lat != 51.05 || got.Bookmarks[0].URL != "http://home.sol.lan" {
		t.Fatalf("read back %+v", got)
	}
	bad := []func(*Settings){
		func(s *Settings) { s.Palette = "z" },
		func(s *Settings) { s.Type = "serif" },
		func(s *Settings) { s.Units.Wind = "knots" },
		func(s *Settings) { s.Location.Lat = &lat; s.Location.Lon = nil },
		func(s *Settings) { s.Bookmarks = []Bookmark{{Name: "x", URL: "javascript:alert(1)"}} },
		func(s *Settings) { s.Bookmarks = []Bookmark{{Name: "", URL: "https://a.b"}} },
		func(s *Settings) { s.Bookmarks = make([]Bookmark, maxBookmarks+1) },
	}
	for i, f := range bad {
		s := defaultSettings("a")
		f(&s)
		if _, err := ss.Put(s); err == nil {
			t.Errorf("bad settings %d accepted", i)
		}
	}
	// a broken file falls back to the defaults
	os.WriteFile(ss.path, []byte("{not json"), 0o644)
	if s := ss.Get(); s.Palette != "b" {
		t.Fatalf("broken file %+v", s)
	}
}

func TestSettingsHTTP(t *testing.T) {
	h, _ := hashPassword("correct horse battery")
	a := NewAuth(h)
	ss := &SettingsStore{path: filepath.Join(t.TempDir(), "settings.json"), palette: "a"}
	acts := NewActions(Config{}, NewStore("0xS01", "a", "control"))

	// anyone can read, from any origin
	w := httptest.NewRecorder()
	ss.get(w, httptest.NewRequest(http.MethodGet, "http://home.sol.lan/api/settings", nil))
	if w.Code != 200 || w.Header().Get("Access-Control-Allow-Origin") != "*" || !strings.Contains(w.Body.String(), `"palette":"a"`) {
		t.Fatalf("get %d %v %s", w.Code, w.Header(), w.Body)
	}
	body := `{"palette":"c","type":"mono","location":{"name":"Ghent","lat":null,"lon":null},"units":{"temperature":"C","wind":"km/h","clock":"24h"},"bookmarks":[]}`
	// writing needs the login
	if w := post(a.require(ss.put(acts)), body, nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated put %d", w.Code)
	}
	lw := post(a.login, `{"password":"correct horse battery"}`, nil)
	cookie := lw.Result().Cookies()[0]
	// and the same origin (X-Orrery + Origin), like every action
	if w := post(a.require(ss.put(acts)), body, map[string]string{"Origin": "https://evil.example"}, cookie); w.Code != http.StatusForbidden {
		t.Fatalf("cross-site put %d", w.Code)
	}
	w = post(a.require(ss.put(acts)), body, nil, cookie)
	var got Settings
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &got) != nil || got.Palette != "c" || got.Location.Name != "Ghent" {
		t.Fatalf("put %d %s", w.Code, w.Body)
	}
	if w := post(a.require(ss.put(acts)), strings.Replace(body, `"c"`, `"q"`, 1), nil, cookie); w.Code != http.StatusUnprocessableEntity {
		t.Fatalf("invalid put %d", w.Code)
	}
}
