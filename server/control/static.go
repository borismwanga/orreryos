package main

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// staticUI serves the built page and nothing else: no directory listings, and no path with a segment that
// starts with "." (so a misconfigured -ui folder can never expose .env or .git). Unknown paths get index.html.
func staticUI(dir string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := path.Clean("/" + r.URL.Path)
		for _, seg := range strings.Split(p, "/") {
			if strings.HasPrefix(seg, ".") {
				http.NotFound(w, r)
				return
			}
		}
		file := filepath.Join(dir, filepath.FromSlash(p))
		if fi, err := os.Stat(file); err != nil || fi.IsDir() {
			file = filepath.Join(dir, "index.html")
		}
		if _, err := os.Stat(file); err != nil {
			http.Error(w, "page not built: run npm run build:control in web/", http.StatusNotFound)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeFile(w, r, file)
	})
}
