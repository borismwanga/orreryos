package main

// Collectors. Every request here is a read-only GET; credentials stay on the server.

import (
	"bufio"
	"context"
	"crypto/tls"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"sync"
	"time"
)

var plainClient = &http.Client{Timeout: 8 * time.Second}

// insecureClient is used for reachability probes and, when PVE_INSECURE_TLS=1, for Proxmox's self-signed certificate.
var insecureClient = &http.Client{
	Timeout:   8 * time.Second,
	Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}, //nolint:gosec // reachability only / opt-in
}

func getJSON(ctx context.Context, c *http.Client, u string, header map[string]string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return err
	}
	for k, v := range header {
		req.Header.Set(k, v)
	}
	res, err := c.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("HTTP %d", res.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(res.Body, 8<<20)).Decode(out)
}

func setSource(st *Store, name string, err error) {
	st.Update(func(s *Snapshot) {
		if err != nil {
			prev := s.Sources[name]
			state := NoSignal
			if !prev.At.IsZero() {
				state = Stale // keep the last values, mark them stale
			}
			s.Sources[name] = Source{State: state, At: prev.At, Error: err.Error()}
			return
		}
		s.Sources[name] = Source{State: Live, At: time.Now()}
	})
}

// every runs fn now and then at each interval until ctx ends.
func every(ctx context.Context, d time.Duration, fn func(context.Context)) {
	go func() {
		t := time.NewTicker(d)
		defer t.Stop()
		for {
			c, cancel := context.WithTimeout(ctx, d)
			fn(c)
			cancel()
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			}
		}
	}()
}

// ── inventory: gethomepage /api/services ─────────────────────────────────────────────────────────────────

type hpGroup struct {
	Name     string   `json:"name"`
	Services []hpItem `json:"services"`
}
type hpItem struct {
	Name        string `json:"name"`
	Href        string `json:"href"`
	Description string `json:"description"`
	Server      string `json:"server"`
	Container   string `json:"container"`
}

// Inventory reads the service list you already maintain in gethomepage. "GANYMEDE · PORTAINER" becomes moon
// GANYMEDE, role PORTAINER; entries whose description starts with "VM." are planets (VMs).
func Inventory(cfg Config, st *Store) func(context.Context) {
	return func(ctx context.Context) {
		var groups []hpGroup
		err := getJSON(ctx, plainClient, strings.TrimRight(cfg.HomepageURL, "/")+"/api/services", nil, &groups)
		if err == nil {
			services := []Service{}
			vms := []VM{}
			for _, g := range groups {
				for _, it := range g.Services {
					name, role, _ := strings.Cut(it.Name, " · ")
					name, role = strings.TrimSpace(name), strings.TrimSpace(role)
					if strings.HasPrefix(it.Description, "VM.") {
						id := 0
						fmt.Sscanf(it.Description, "VM.%d", &id)
						vms = append(vms, VM{ID: id, Name: strings.ToLower(name), Kind: "qemu", Status: "unknown", Note: it.Description, URL: it.Href})
						continue
					}
					services = append(services, Service{Name: name, Role: role, Note: it.Description, Group: g.Name, URL: it.Href,
						Planet: strings.ToLower(it.Server), Container: it.Container, Probe: Probe{State: NoSignal}})
				}
			}
			applyInventory(st, services, vms)
		}
		setSource(st, "inventory", err)
	}
}

func mergeVMNotes(live, inv []VM) {
	for i := range live {
		for _, v := range inv {
			if v.ID == live[i].ID || v.Name == live[i].Name {
				live[i].Note, live[i].URL = v.Note, v.URL
			}
		}
	}
}

// ── reachability: the server requests each service URL; any HTTP answer counts as reachable ──────────────

func Probes(st *Store) func(context.Context) {
	return func(ctx context.Context) {
		services := st.Get().Services
		res := make([]Probe, len(services))
		var wg sync.WaitGroup
		for i, sv := range services {
			if sv.URL == "" {
				res[i] = Probe{State: Off}
				continue
			}
			wg.Add(1)
			go func(i int, u string) {
				defer wg.Done()
				c, cancel := context.WithTimeout(ctx, 4*time.Second)
				defer cancel()
				req, _ := http.NewRequestWithContext(c, http.MethodGet, u, nil)
				t0 := time.Now()
				r, err := insecureClient.Do(req)
				if err != nil {
					res[i] = Probe{State: NoSignal}
					return
				}
				r.Body.Close()
				state := Live
				if r.StatusCode >= 500 {
					state = Fault
				}
				res[i] = Probe{State: state, MS: time.Since(t0).Milliseconds(), Code: r.StatusCode}
			}(i, sv.URL)
		}
		wg.Wait()
		st.Update(func(s *Snapshot) {
			for i := range s.Services {
				for j, sv := range services {
					if sv.Name == s.Services[i].Name && sv.URL == s.Services[i].URL {
						s.Services[i].Probe = res[j]
					}
				}
			}
		})
		setSource(st, "probes", nil)
	}
}

// ── Proxmox VE: one call to /cluster/resources gives the node, VMs/LXCs and storage ───────────────────────

type pveResource struct {
	Type    string  `json:"type"`
	Node    string  `json:"node"`
	Name    string  `json:"name"`
	VMID    int     `json:"vmid"`
	Status  string  `json:"status"`
	CPU     float64 `json:"cpu"`
	MaxCPU  int     `json:"maxcpu"`
	Mem     int64   `json:"mem"`
	MaxMem  int64   `json:"maxmem"`
	Disk    int64   `json:"disk"`
	MaxDisk int64   `json:"maxdisk"`
	Uptime  int64   `json:"uptime"`
	Storage string  `json:"storage"`
}

func Proxmox(cfg Config, st *Store) func(context.Context) {
	if cfg.PveTokenSecret == "" {
		st.Update(func(s *Snapshot) { s.Sources["proxmox"] = Source{State: Off, Error: "no PVE_TOKEN_SECRET in .env"} })
		return nil
	}
	client := plainClient
	if cfg.PveInsecureTLS {
		client = insecureClient
	}
	auth := map[string]string{"Authorization": fmt.Sprintf("PVEAPIToken=%s=%s", cfg.PveTokenID, cfg.PveTokenSecret)}
	base := strings.TrimRight(cfg.PveURL, "/") + "/api2/json"
	return func(ctx context.Context) {
		var res struct{ Data []pveResource }
		err := getJSON(ctx, client, base+"/cluster/resources", auth, &res)
		var ver struct{ Data struct{ Version string } }
		_ = getJSON(ctx, client, base+"/version", auth, &ver)
		if err == nil {
			var host *Host
			vms := []VM{}
			stor := map[string]Storage{}
			for _, r := range res.Data {
				switch r.Type {
				case "node":
					host = &Host{Name: r.Node, Status: r.Status, CPU: r.CPU, CPUs: r.MaxCPU, MemUsed: r.Mem, MemTotal: r.MaxMem,
						Uptime: r.Uptime, PveVersion: ver.Data.Version}
				case "qemu", "lxc":
					vms = append(vms, VM{ID: r.VMID, Name: strings.ToLower(r.Name), Kind: r.Type, Node: r.Node, Status: r.Status, CPU: r.CPU,
						CPUs: r.MaxCPU, MemUsed: r.Mem, MemTotal: r.MaxMem, Uptime: r.Uptime})
				case "storage":
					if r.MaxDisk > 0 {
						stor[r.Storage] = Storage{Name: r.Storage, Used: r.Disk, Total: r.MaxDisk}
					}
				}
			}
			sort.Slice(vms, func(i, j int) bool { return vms[i].ID < vms[j].ID })
			st.Update(func(s *Snapshot) {
				if host != nil {
					for _, v := range stor {
						host.Storage = append(host.Storage, v)
					}
					sort.Slice(host.Storage, func(i, j int) bool { return host.Storage[i].Name < host.Storage[j].Name })
				}
				mergeVMNotes(vms, s.VMs)
				s.Host, s.VMs = host, withPCs(vms, pcsOf(s.VMs))
			})
		}
		setSource(st, "proxmox", err)
	}
}

// ── Portainer: containers of one Docker endpoint ─────────────────────────────────────────────────────────

func Portainer(cfg Config, st *Store) func(context.Context) {
	if cfg.PortainerKey == "" {
		st.Update(func(s *Snapshot) { s.Sources["portainer"] = Source{State: Off, Error: "no PORTAINER_API_KEY in .env"} })
		return nil
	}
	auth := map[string]string{"X-API-Key": cfg.PortainerKey}
	base := strings.TrimRight(cfg.PortainerURL, "/") + "/api"
	return func(ctx context.Context) {
		id := cfg.PortainerEndpoint
		var err error
		if id == 0 {
			var eps []struct{ Id int }
			if err = getJSON(ctx, plainClient, base+"/endpoints", auth, &eps); err == nil && len(eps) > 0 {
				id = eps[0].Id
			} else if err == nil {
				err = fmt.Errorf("no Docker endpoint in Portainer")
			}
		}
		var list []struct {
			Names  []string
			Image  string
			State  string
			Status string
			Labels map[string]string
		}
		if err == nil {
			err = getJSON(ctx, plainClient, fmt.Sprintf("%s/endpoints/%d/docker/containers/json?all=true", base, id), auth, &list)
		}
		if err == nil {
			cs := make([]Container, 0, len(list))
			for _, c := range list {
				name := ""
				if len(c.Names) > 0 {
					name = strings.TrimPrefix(c.Names[0], "/")
				}
				health := ""
				if i := strings.Index(c.Status, "("); i >= 0 {
					health = strings.Trim(c.Status[i:], "()")
				}
				cs = append(cs, Container{Name: name, State: c.State, Status: c.Status, Image: c.Image, Health: health,
					Stack: c.Labels["com.docker.compose.project"]})
			}
			sort.Slice(cs, func(i, j int) bool { return cs[i].Name < cs[j].Name })
			portainerEndpoint.Store(int64(id))
			var stacks []Stack
			if cfg.Mode == "control" {
				var raw []struct {
					Id, EndpointId, Status int
					Name                   string
					GitConfig              *struct{ URL string }
				}
				if e := getJSON(ctx, plainClient, base+"/stacks", auth, &raw); e == nil {
					stacks = []Stack{}
					for _, k := range raw {
						if k.EndpointId == id {
							stacks = append(stacks, Stack{ID: k.Id, Name: k.Name, Git: k.GitConfig != nil && k.GitConfig.URL != "", Active: k.Status == 1})
						}
					}
					sort.Slice(stacks, func(i, j int) bool { return stacks[i].Name < stacks[j].Name })
				}
			}
			st.Update(func(s *Snapshot) {
				s.Containers = cs
				if stacks != nil {
					s.Stacks = stacks
				}
			})
		}
		setSource(st, "portainer", err)
	}
}

// ── ntfy: cached messages of the configured topics (last 24 h) ───────────────────────────────────────────

func Ntfy(cfg Config, st *Store) func(context.Context) {
	if len(cfg.NtfyTopics) == 0 {
		return nil
	}
	return func(ctx context.Context) {
		u := fmt.Sprintf("%s/%s/json?poll=1&since=24h", strings.TrimRight(cfg.NtfyURL, "/"), url.PathEscape(strings.Join(cfg.NtfyTopics, ",")))
		req, _ := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		res, err := plainClient.Do(req)
		alerts := []Alert{}
		if err == nil {
			defer res.Body.Close()
			if res.StatusCode != http.StatusOK {
				err = fmt.Errorf("HTTP %d", res.StatusCode)
			} else {
				sc := bufio.NewScanner(io.LimitReader(res.Body, 4<<20))
				for sc.Scan() {
					var m struct {
						Event, Topic, Title, Message string
						Time                         int64
						Priority                     int
					}
					if json.Unmarshal(sc.Bytes(), &m) == nil && m.Event == "message" {
						if m.Priority == 0 {
							m.Priority = 3
						}
						alerts = append(alerts, Alert{Topic: m.Topic, Time: m.Time, Title: m.Title, Message: m.Message, Priority: m.Priority})
					}
				}
				err = sc.Err()
			}
		}
		if err == nil {
			sort.Slice(alerts, func(i, j int) bool { return alerts[i].Time > alerts[j].Time })
			n := len(alerts)
			if len(alerts) > 30 {
				alerts = alerts[:30]
			}
			st.Update(func(s *Snapshot) { s.Alerts, s.AlertCount = alerts, n })
		}
		setSource(st, "ntfy", err)
	}
}

// ── AdGuard Home: DNS statistics (basic auth; AdGuard has no API tokens) ─────────────────────────────────

func basicAuth(user, pass string) map[string]string {
	return map[string]string{"Authorization": "Basic " + base64.StdEncoding.EncodeToString([]byte(user+":"+pass))}
}

func AdGuard(cfg Config, st *Store) func(context.Context) {
	if cfg.AdGuardPassword == "" {
		st.Update(func(s *Snapshot) { s.Sources["adguard"] = Source{State: Off, Error: "no ADGUARD_PASSWORD"} })
		return nil
	}
	auth := basicAuth(cfg.AdGuardUser, cfg.AdGuardPassword)
	base := strings.TrimRight(cfg.AdGuardURL, "/") + "/control"
	return func(ctx context.Context) {
		var stats struct {
			NumDNSQueries       int64              `json:"num_dns_queries"`
			NumBlockedFiltering int64              `json:"num_blocked_filtering"`
			AvgProcessingTime   float64            `json:"avg_processing_time"` // seconds
			TopBlockedDomains   []map[string]int64 `json:"top_blocked_domains"`
		}
		var status struct {
			ProtectionEnabled bool   `json:"protection_enabled"`
			Version           string `json:"version"`
		}
		var info struct {
			Interval int64 `json:"interval"` // milliseconds
		}
		err := getJSON(ctx, plainClient, base+"/stats", auth, &stats)
		if err == nil {
			err = getJSON(ctx, plainClient, base+"/status", auth, &status)
		}
		if err == nil {
			_ = getJSON(ctx, plainClient, base+"/stats/config", auth, &info)
			d := &DNS{Queries: stats.NumDNSQueries, Blocked: stats.NumBlockedFiltering, AvgMS: stats.AvgProcessingTime * 1000,
				Protection: status.ProtectionEnabled, Version: status.Version, Days: int(info.Interval / 86400000), TopBlocked: []Count{}}
			for _, m := range stats.TopBlockedDomains {
				for k, v := range m {
					if len(d.TopBlocked) < 3 {
						d.TopBlocked = append(d.TopBlocked, Count{Name: k, N: v})
					}
				}
			}
			st.Update(func(s *Snapshot) { s.DNS = d })
		}
		setSource(st, "adguard", err)
	}
}

// ── Uptime Kuma: monitor status from /metrics (Prometheus text, API key as basic-auth password) ──────────

// promLabel returns the value of one label in a Prometheus sample line, e.g. monitor_name="io".
func promLabel(line, key string) string {
	i := strings.Index(line, key+`="`)
	if i < 0 {
		return ""
	}
	rest := line[i+len(key)+2:]
	var b strings.Builder
	for j := 0; j < len(rest); j++ {
		if rest[j] == '\\' && j+1 < len(rest) {
			j++
		} else if rest[j] == '"' {
			break
		}
		b.WriteByte(rest[j])
	}
	return b.String()
}

func Kuma(cfg Config, st *Store) func(context.Context) {
	if cfg.KumaKey == "" {
		st.Update(func(s *Snapshot) { s.Sources["kuma"] = Source{State: Off, Error: "no KUMA_API_KEY"} })
		return nil
	}
	auth := basicAuth("", cfg.KumaKey)
	u := strings.TrimRight(cfg.KumaURL, "/") + "/metrics"
	return func(ctx context.Context) {
		req, _ := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		req.Header.Set("Authorization", auth["Authorization"])
		res, err := plainClient.Do(req)
		mons := map[string]*Monitor{}
		order := []string{}
		if err == nil {
			defer res.Body.Close()
			if res.StatusCode != http.StatusOK {
				err = fmt.Errorf("HTTP %d", res.StatusCode)
			} else {
				sc := bufio.NewScanner(io.LimitReader(res.Body, 8<<20))
				sc.Buffer(make([]byte, 64<<10), 1<<20)
				for sc.Scan() {
					line := sc.Text()
					metric, _, _ := strings.Cut(line, "{")
					if metric != "monitor_status" && metric != "monitor_response_time" {
						continue
					}
					name := promLabel(line, "monitor_name")
					var v float64
					if j := strings.LastIndexByte(line, ' '); j < 0 || name == "" {
						continue
					} else if _, e := fmt.Sscanf(line[j+1:], "%g", &v); e != nil {
						continue
					}
					m, ok := mons[name]
					if !ok {
						m = &Monitor{Name: name, Type: promLabel(line, "monitor_type"), State: NoSignal}
						mons[name] = m
						order = append(order, name)
					}
					if metric == "monitor_response_time" {
						if v > 0 {
							m.MS = int64(v)
						}
						continue
					}
					switch int(v) { // Uptime Kuma: 0 down, 1 up, 2 pending, 3 maintenance
					case 0:
						m.State = Fault
					case 1:
						m.State = Live
					case 2:
						m.State = Warn
					case 3:
						m.State = Off
					}
				}
				err = sc.Err()
			}
		}
		if err == nil {
			list := make([]Monitor, 0, len(order))
			for _, n := range order {
				list = append(list, *mons[n])
			}
			sort.Slice(list, func(i, j int) bool { return list[i].Name < list[j].Name })
			st.Update(func(s *Snapshot) { s.Monitors = list })
		}
		setSource(st, "kuma", err)
	}
}
