// Orrery Control: read-only dashboard service for the SOL home server.
// Collects from gethomepage (inventory), the services themselves (reachability), ntfy (alerts), and, with tokens,
// Proxmox VE and Portainer. Serves the page (web/apps/control/dist), GET /api/snapshot and GET /api/stream (SSE).
// No third-party packages. Configuration: environment variables or a .env file next to the binary.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Listen, HostCode, Palette, HomepageURL   string
	PveURL, PveTokenID, PveTokenSecret       string
	PveInsecureTLS                           bool
	PortainerURL, PortainerKey               string
	PortainerEndpoint                        int
	NtfyURL                                  string
	NtfyTopics                               []string
	AdGuardURL, AdGuardUser, AdGuardPassword string
	KumaURL, KumaKey                         string
}

// loadDotEnv sets variables from a .env file (KEY=VALUE lines) without overriding the real environment.
func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		k, v = strings.TrimSpace(k), strings.Trim(strings.TrimSpace(v), `"'`)
		if _, set := os.LookupEnv(k); !set {
			os.Setenv(k, v)
		}
	}
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func loadConfig() Config {
	ep, _ := strconv.Atoi(env("PORTAINER_ENDPOINT_ID", "0"))
	var topics []string
	for _, t := range strings.Split(env("NTFY_TOPICS", ""), ",") {
		if t = strings.TrimSpace(t); t != "" {
			topics = append(topics, t)
		}
	}
	return Config{
		Listen: env("ORRERY_LISTEN", ":8080"), HostCode: env("ORRERY_HOST", "0xS01"), Palette: env("ORRERY_PALETTE", "a"),
		HomepageURL: env("HOMEPAGE_URL", ""),
		PveURL:      env("PVE_URL", ""), PveTokenID: env("PVE_TOKEN_ID", ""), PveTokenSecret: env("PVE_TOKEN_SECRET", ""),
		PveInsecureTLS: env("PVE_INSECURE_TLS", "1") == "1",
		PortainerURL:   env("PORTAINER_URL", ""), PortainerKey: env("PORTAINER_API_KEY", ""), PortainerEndpoint: ep,
		NtfyURL: env("NTFY_URL", ""), NtfyTopics: topics,
		AdGuardURL: env("ADGUARD_URL", ""), AdGuardUser: env("ADGUARD_USER", ""), AdGuardPassword: env("ADGUARD_PASSWORD", ""),
		KumaURL: env("KUMA_URL", ""), KumaKey: env("KUMA_API_KEY", ""),
	}
}

func main() {
	ui := flag.String("ui", "ui", "folder with the built page (web/apps/control/dist)")
	envFile := flag.String("env", ".env", "optional .env file")
	flag.Parse()
	loadDotEnv(*envFile)
	cfg := loadConfig()
	// the page folder must be the built page, never a source or config folder
	if _, err := os.Stat(filepath.Join(*ui, "index.html")); err != nil {
		log.Fatalf("-ui %q has no index.html: point it at web/apps/control/dist (run npm run build:control in web/)", *ui)
	}
	if _, err := os.Stat(filepath.Join(*ui, ".env")); err == nil {
		log.Fatalf("-ui %q contains a .env file: refusing to serve it", *ui)
	}

	st := NewStore(cfg.HostCode, cfg.Palette)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()

	if cfg.HomepageURL != "" {
		every(ctx, 5*time.Minute, Inventory(cfg, st))
	} else {
		st.Update(func(s *Snapshot) { s.Sources["inventory"] = Source{State: Off, Error: "no HOMEPAGE_URL in .env"} })
	}
	time.Sleep(1500 * time.Millisecond) // let the inventory arrive before the first probe round
	every(ctx, 30*time.Second, Probes(st))
	for _, c := range []struct {
		fn func(context.Context)
		d  time.Duration
	}{{Proxmox(cfg, st), 15 * time.Second}, {Portainer(cfg, st), 30 * time.Second}, {Ntfy(cfg, st), 60 * time.Second},
		{AdGuard(cfg, st), 60 * time.Second}, {Kuma(cfg, st), 30 * time.Second}} {
		if c.fn != nil {
			every(ctx, c.d, c.fn)
		}
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/snapshot", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		json.NewEncoder(w).Encode(st.Get())
	})
	mux.HandleFunc("GET /api/stream", func(w http.ResponseWriter, r *http.Request) {
		fl, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "streaming unsupported", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		ch, cancel := st.Subscribe()
		defer cancel()
		send := func() {
			b, _ := json.Marshal(st.Get())
			fmt.Fprintf(w, "data: %s\n\n", b)
			fl.Flush()
		}
		send()
		keep := time.NewTicker(25 * time.Second)
		defer keep.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case <-ch:
				send()
			case <-keep.C:
				fmt.Fprint(w, ": keep-alive\n\n")
				fl.Flush()
			}
		}
	})
	mux.Handle("GET /", staticUI(*ui))

	srv := &http.Server{Addr: cfg.Listen, Handler: mux, ReadHeaderTimeout: 10 * time.Second}
	go func() {
		<-ctx.Done()
		sh, c := context.WithTimeout(context.Background(), 3*time.Second)
		defer c()
		srv.Shutdown(sh)
	}()
	log.Printf("orrery control on %s (ui %s)", cfg.Listen, *ui)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
