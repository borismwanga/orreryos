// Orrery Control: the SOL dashboard service, in one of two modes (ORRERY_MODE):
//   - home:    display only, no login, holds read-only tokens (home.sol.lan)
//   - control: the same views plus actions on VMs, containers and stacks, behind a login (control.sol.lan)
//
// Collects from the inventory file, the services themselves (reachability), ntfy, and, with tokens, Proxmox VE,
// Portainer, AdGuard Home and Uptime Kuma. Serves the page (web/apps/control/dist) and the /api endpoints.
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
	Mode, InventoryFile, PasswordHash        string
	Protected                                []string // targets that need their name typed to confirm
	AuditTopic                               string   // ntfy topic that receives every action
	SSHDir                                   string   // control: <name>_power keys + known_hosts for PCs
	SettingsFile                             string   // the shared settings (settings.go); writable in control mode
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

func list(v string) []string {
	out := []string{}
	for _, t := range strings.Split(v, ",") {
		if t = strings.TrimSpace(t); t != "" {
			out = append(out, t)
		}
	}
	return out
}

func loadConfig() Config {
	ep, _ := strconv.Atoi(env("PORTAINER_ENDPOINT_ID", "0"))
	topics := list(env("NTFY_TOPICS", ""))
	audit := ""
	if len(topics) > 0 {
		audit = topics[0]
	}
	protected := list(strings.ToLower(env("CONTROL_PROTECTED", "jupiter,portainer,adguard,npm,orrery-control,orrery-home")))
	return Config{
		Mode: env("ORRERY_MODE", "home"), InventoryFile: env("INVENTORY_FILE", ""), PasswordHash: env("CONTROL_PASSWORD_HASH", ""),
		Protected: protected, AuditTopic: env("NTFY_AUDIT_TOPIC", audit), SSHDir: env("ORRERY_SSH_DIR", "/run/orrery-ssh"),
		Listen: env("ORRERY_LISTEN", ":8080"), HostCode: env("ORRERY_HOST", "0xS01"), Palette: env("ORRERY_PALETTE", "a"),
		HomepageURL: env("HOMEPAGE_URL", ""), SettingsFile: env("SETTINGS_FILE", ""),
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
	hashPw := flag.Bool("hash-password", false, "read a password from stdin, print its CONTROL_PASSWORD_HASH and exit")
	importHP := flag.String("import-homepage", "", "print an inventory.json made from this gethomepage URL and exit")
	flag.Parse()
	if *hashPw {
		pw, _ := bufio.NewReader(os.Stdin).ReadString('\n')
		if pw = strings.TrimRight(pw, "\r\n"); len(pw) < 12 {
			log.Fatal("use at least 12 characters")
		}
		h, err := hashPassword(pw)
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println(h)
		return
	}
	if *importHP != "" {
		if err := importHomepage(*importHP); err != nil {
			log.Fatal(err)
		}
		return
	}
	loadDotEnv(*envFile)
	cfg := loadConfig()
	switch cfg.Mode {
	case "home":
	case "control":
		if !validHash(cfg.PasswordHash) {
			log.Fatal("control mode needs CONTROL_PASSWORD_HASH (make one with: orrery-control -hash-password)")
		}
	default:
		log.Fatalf("ORRERY_MODE must be home or control, not %q", cfg.Mode)
	}
	// the page folder must be the built page, never a source or config folder
	if _, err := os.Stat(filepath.Join(*ui, "index.html")); err != nil {
		log.Fatalf("-ui %q has no index.html: point it at web/apps/control/dist (run npm run build:control in web/)", *ui)
	}
	if _, err := os.Stat(filepath.Join(*ui, ".env")); err == nil {
		log.Fatalf("-ui %q contains a .env file: refusing to serve it", *ui)
	}

	st := NewStore(cfg.HostCode, cfg.Palette, cfg.Mode)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()

	switch {
	case cfg.InventoryFile != "":
		every(ctx, time.Minute, FileInventory(cfg, st))
	case cfg.HomepageURL != "":
		every(ctx, 5*time.Minute, Inventory(cfg, st))
	default:
		st.Update(func(s *Snapshot) { s.Sources["inventory"] = Source{State: Off, Error: "no INVENTORY_FILE"} })
	}
	time.Sleep(1500 * time.Millisecond) // let the inventory arrive before the first probe round
	every(ctx, 15*time.Second, Machines(st))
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

	// Home sends the public view only; Control (logged in) gets everything
	view := st.Get
	if cfg.Mode == "home" {
		view = func() Snapshot { return publicView(st.Get()) }
	}
	snapshot := func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		json.NewEncoder(w).Encode(view())
	}
	stream := func(w http.ResponseWriter, r *http.Request) {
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
			b, _ := json.Marshal(view())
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
	}

	mux := http.NewServeMux()
	// the page asks first which mode it is in and whether it needs to log in
	session := func(w http.ResponseWriter, ok bool) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if !ok {
			w.WriteHeader(http.StatusUnauthorized)
		}
		info := map[string]any{"mode": cfg.Mode, "palette": cfg.Palette, "hostCode": cfg.HostCode, "auth": ok}
		if cfg.Mode == "control" && ok {
			info["protected"] = cfg.Protected
		}
		json.NewEncoder(w).Encode(info)
	}
	settings := NewSettingsStore(cfg)
	mux.HandleFunc("GET /api/settings", settings.get)
	if cfg.Mode == "control" {
		auth, acts := NewAuth(cfg.PasswordHash), NewActions(cfg, st)
		mux.HandleFunc("PUT /api/settings", auth.require(settings.put(acts)))
		mux.HandleFunc("GET /api/session", func(w http.ResponseWriter, r *http.Request) { session(w, auth.valid(r)) })
		mux.HandleFunc("POST /api/login", auth.login)
		mux.HandleFunc("POST /api/logout", auth.logout)
		mux.HandleFunc("GET /api/snapshot", auth.require(snapshot))
		mux.HandleFunc("GET /api/stream", auth.require(stream))
		mux.HandleFunc("POST /api/action", auth.require(acts.handle))
	} else {
		mux.HandleFunc("GET /api/session", func(w http.ResponseWriter, r *http.Request) { session(w, true) })
		mux.HandleFunc("GET /api/snapshot", snapshot)
		mux.HandleFunc("GET /api/stream", stream)
	}
	mux.Handle("GET /", staticUI(*ui))

	srv := &http.Server{Addr: cfg.Listen, Handler: mux, ReadHeaderTimeout: 10 * time.Second}
	go func() {
		<-ctx.Done()
		sh, c := context.WithTimeout(context.Background(), 3*time.Second)
		defer c()
		srv.Shutdown(sh)
	}()
	log.Printf("orrery control (%s mode) on %s (ui %s)", cfg.Mode, cfg.Listen, *ui)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
