package main

import (
	"regexp"
	"strings"
)

var ipLike = regexp.MustCompile(`\d{1,3}(\.\d{1,3}){3}`)

// publicNote keeps the words of a note and drops a "VM.100 — " prefix and any part with an IP address:
// "VM.100 — DOCKER · 192.168.1.41" becomes "DOCKER".
func publicNote(n string) string {
	if rest, ok := strings.CutPrefix(n, "VM."); ok {
		if _, after, found := strings.Cut(rest, " — "); found {
			n = after
		}
	}
	var keep []string
	for _, part := range strings.Split(n, " · ") {
		if part = strings.TrimSpace(part); part != "" && !ipLike.MatchString(part) {
			keep = append(keep, part)
		}
	}
	return strings.Join(keep, " · ")
}

// publicView is what Orrery Home sends: anyone on the LAN can open it, so it keeps names, roles, links, up/down
// and the overall load, and drops what maps the network or reads private: IP addresses and notes, VM memory,
// storage, container and image names, alert texts (only their number), DNS statistics, source error details.
func publicView(s Snapshot) Snapshot {
	p := Snapshot{At: s.At, HostCode: s.HostCode, Palette: s.Palette, Mode: s.Mode, AlertCount: s.AlertCount,
		Sources: map[string]Source{}, VMs: []VM{}, Services: []Service{}, Containers: []Container{}, Alerts: []Alert{},
		Monitors: []Monitor{}, Stacks: []Stack{}, Actions: []ActionLog{}}
	for k, v := range s.Sources {
		if k == "adguard" {
			continue
		}
		p.Sources[k] = Source{State: v.State, At: v.At}
	}
	if s.Host != nil {
		p.Host = &Host{Name: s.Host.Name, Status: s.Host.Status, CPU: s.Host.CPU, CPUs: s.Host.CPUs, Uptime: s.Host.Uptime, Storage: []Storage{}}
	}
	for _, v := range s.VMs {
		p.VMs = append(p.VMs, VM{ID: v.ID, Name: v.Name, Kind: v.Kind, Status: v.Status, CPU: v.CPU, CPUs: v.CPUs, Uptime: v.Uptime,
			Note: publicNote(v.Note), URL: v.URL, GPU: v.GPU, HasRates: v.HasRates}) // PCs: no IP, disks, RAM or hostname
	}
	for _, sv := range s.Services {
		p.Services = append(p.Services, Service{Name: sv.Name, Role: sv.Role, Group: sv.Group, URL: sv.URL, Planet: sv.Planet,
			Probe: Probe{State: sv.Probe.State, MS: sv.Probe.MS}})
	}
	for _, m := range s.Monitors {
		p.Monitors = append(p.Monitors, Monitor{Name: m.Name, Type: m.Type, State: m.State})
	}
	return p
}
