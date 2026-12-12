package main

// The inventory: which VMs (planets) exist and which services (moons) run on them. It lives in a JSON file next
// to the stack (INVENTORY_FILE), outside the public repository. HOMEPAGE_URL (gethomepage) is still read when no
// file is set, and -import-homepage turns a gethomepage list into a first inventory.json.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"strings"
)

type InvFile struct {
	VMs      []InvVM      `json:"vms"`
	Groups   []InvGroup   `json:"groups"`
	Machines []InvMachine `json:"machines,omitempty"` // physical PCs (machines.go); IPs and MACs stay in this private file
}

type InvVM struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Note string `json:"note,omitempty"`
	URL  string `json:"url,omitempty"`
}

type InvGroup struct {
	Name     string       `json:"name"`
	Services []InvService `json:"services"`
}

type InvService struct {
	Name      string `json:"name"`
	Role      string `json:"role,omitempty"`
	Note      string `json:"note,omitempty"`
	URL       string `json:"url,omitempty"`
	Planet    string `json:"planet,omitempty"`    // VM it runs on; empty for the host itself
	Container string `json:"container,omitempty"` // docker container name
}

// FileInventory reads INVENTORY_FILE on every round, so edits show up without a restart. Until the file exists,
// HOMEPAGE_URL (if set) is used instead, so a stack can be switched over before the file is in place.
func FileInventory(cfg Config, st *Store) func(context.Context) {
	fallback := func(context.Context) {}
	if cfg.HomepageURL != "" {
		fallback = Inventory(cfg, st)
	}
	return func(ctx context.Context) {
		var inv InvFile
		b, err := os.ReadFile(cfg.InventoryFile)
		if errors.Is(err, fs.ErrNotExist) && cfg.HomepageURL != "" {
			fallback(ctx)
			return
		}
		if err == nil {
			err = json.Unmarshal(b, &inv)
		}
		if err == nil {
			services, vms := []Service{}, []VM{}
			for _, v := range inv.VMs {
				vms = append(vms, VM{ID: v.ID, Name: strings.ToLower(v.Name), Kind: "qemu", Status: "unknown", Note: v.Note, URL: v.URL})
			}
			for _, g := range inv.Groups {
				for _, s := range g.Services {
					services = append(services, Service{Name: s.Name, Role: s.Role, Note: s.Note, Group: g.Name, URL: s.URL,
						Planet: strings.ToLower(s.Planet), Container: s.Container, Probe: Probe{State: NoSignal}})
				}
			}
			setMachines(inv.Machines)
			applyInventory(st, services, vms)
		} else {
			err = fmt.Errorf("inventory file: %w", err)
		}
		setSource(st, "inventory", err)
	}
}

// applyInventory replaces the lists while keeping probe results and live Proxmox figures.
func applyInventory(st *Store, services []Service, vms []VM) {
	st.Update(func(s *Snapshot) {
		prev := map[string]Probe{}
		for _, sv := range s.Services {
			prev[sv.Name+sv.URL] = sv.Probe
		}
		for i := range services {
			if p, ok := prev[services[i].Name+services[i].URL]; ok {
				services[i].Probe = p
			}
		}
		s.Services = services
		if s.Sources["proxmox"].State != Live {
			s.VMs = withPCs(vms, pcsOf(s.VMs))
		} else {
			mergeVMNotes(s.VMs, vms)
		}
	})
}

// importHomepage prints an inventory.json built from a gethomepage /api/services list.
func importHomepage(base string) error {
	var groups []hpGroup
	if err := getJSON(context.Background(), plainClient, strings.TrimRight(base, "/")+"/api/services", nil, &groups); err != nil {
		return err
	}
	inv := InvFile{VMs: []InvVM{}, Groups: []InvGroup{}}
	for _, g := range groups {
		ig := InvGroup{Name: g.Name, Services: []InvService{}}
		for _, it := range g.Services {
			name, role, _ := strings.Cut(it.Name, " · ")
			if strings.HasPrefix(it.Description, "VM.") {
				id := 0
				fmt.Sscanf(it.Description, "VM.%d", &id)
				inv.VMs = append(inv.VMs, InvVM{ID: id, Name: strings.ToLower(strings.TrimSpace(name)), Note: it.Description, URL: it.Href})
				continue
			}
			ig.Services = append(ig.Services, InvService{Name: strings.TrimSpace(name), Role: strings.TrimSpace(role), Note: it.Description,
				URL: it.Href, Planet: strings.ToLower(it.Server), Container: it.Container})
		}
		if len(ig.Services) > 0 {
			inv.Groups = append(inv.Groups, ig)
		}
	}
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	enc.SetEscapeHTML(false)
	return enc.Encode(inv)
}
