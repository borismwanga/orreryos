package main

// Machines: physical PCs (Earth) that live outside Proxmox. They come from the inventory's "machines" list, are
// read from windows_exporter (/metrics, Prometheus text) and join the planets as VMs with Kind "pc". A PC that
// doesn't answer is asleep or off, which is normal: that sets the PC to "stopped", not the source to NO.SIGNAL.

import (
	"bufio"
	"bytes"
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type InvMachine struct {
	Name    string `json:"name"`
	Note    string `json:"note,omitempty"`
	Metrics string `json:"metrics"`       // windows_exporter URL
	IP      string `json:"ip,omitempty"`  // for wake (unicast magic packet)
	MAC     string `json:"mac,omitempty"` // for wake
	SSH     string `json:"ssh,omitempty"` // user@host for sleep / restart / shutdown
}

// pcSample is one scrape, reduced to what the planet shows. Counters are turned into rates against the previous one.
type pcSample struct {
	at                    time.Time
	util, rtc             float64 // Σ cores; Δutil/Δrtc is CPU in percent (checked against Task Manager)
	idle, all             float64 // fallback: Σ windows_cpu_time_seconds_total
	cpus                  int
	memTotal, memAvail    float64
	disks                 []Storage
	gpu                   map[string]float64 // 3D engine seconds per process/engine, NVIDIA adapter only
	gpuMemUsed, gpuMemTot float64
	rx, tx                float64
	boot                  float64
	ip, host, os          string
}

type machineState struct {
	inv       InvMachine
	prev      *pcSample
	status    string // running | stopped | waking
	wakeUntil time.Time
}

// fleet holds the configured machines and their last scrape, shared by the collector and the actions.
var fleet = struct {
	sync.Mutex
	m map[string]*machineState
}{m: map[string]*machineState{}}

// setMachines replaces the configured machines, keeping the state of those that stay.
func setMachines(list []InvMachine) {
	fleet.Lock()
	defer fleet.Unlock()
	next := map[string]*machineState{}
	for _, mc := range list {
		k := strings.ToLower(mc.Name)
		if old, ok := fleet.m[k]; ok {
			old.inv = mc
			next[k] = old
		} else {
			next[k] = &machineState{inv: mc, status: "stopped"}
		}
	}
	fleet.m = next
}

func machine(name string) (InvMachine, string, bool) {
	fleet.Lock()
	defer fleet.Unlock()
	m, ok := fleet.m[strings.ToLower(name)]
	if !ok {
		return InvMachine{}, "", false
	}
	return m.inv, m.status, true
}

// markWaking is set by the wake action; the collector turns it into running, or stopped after the deadline.
func markWaking(name string, d time.Duration) {
	fleet.Lock()
	if m, ok := fleet.m[strings.ToLower(name)]; ok && m.status != "running" {
		m.status, m.wakeUntil = "waking", time.Now().Add(d)
	}
	fleet.Unlock()
}

// promLine splits "name{labels} value" into its name, the raw label part and the value.
func promLine(line string) (name, labels string, v float64, ok bool) {
	if line == "" || line[0] == '#' {
		return
	}
	sp := strings.LastIndexByte(line, ' ')
	if sp < 0 {
		return
	}
	f, err := strconv.ParseFloat(line[sp+1:], 64)
	if err != nil {
		return
	}
	head := line[:sp]
	if i := strings.IndexByte(head, '{'); i >= 0 {
		return head[:i], head[i:], f, true
	}
	return head, "", f, true
}

func parsePC(r io.Reader) (*pcSample, error) {
	s := &pcSample{at: time.Now(), gpu: map[string]float64{}}
	nics := map[string][2]float64{}
	addrs := map[string]string{}
	disks := map[string]*Storage{}
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 64<<10), 1<<20)
	seen := false
	for sc.Scan() {
		line := sc.Text()
		name, lb, v, ok := promLine(line)
		if !ok || !strings.HasPrefix(name, "windows_") {
			continue
		}
		seen = true
		nvidia := strings.Contains(lb, "VEN_10DE")
		switch name {
		case "windows_cpu_processor_utility_total":
			s.util += v
		case "windows_cpu_processor_rtc_total":
			s.rtc += v
		case "windows_cpu_time_seconds_total":
			s.all += v
			if promLabel(lb, "mode") == "idle" {
				s.idle += v
			}
		case "windows_cpu_logical_processor":
			s.cpus = int(v)
		case "windows_memory_physical_total_bytes":
			s.memTotal = v
		case "windows_memory_available_bytes":
			s.memAvail = v
		case "windows_logical_disk_size_bytes", "windows_logical_disk_free_bytes":
			vol := promLabel(lb, "volume")
			if len(vol) != 2 || vol[1] != ':' { // drive letters only, not HarddiskVolume* (recovery, EFI)
				continue
			}
			d := disks[vol]
			if d == nil {
				d = &Storage{Name: vol}
				disks[vol] = d
			}
			if name == "windows_logical_disk_size_bytes" {
				d.Total = int64(v)
			} else {
				d.Used = int64(v) // free for now; becomes used below
			}
		case "windows_gpu_engine_time_seconds_total":
			if nvidia && promLabel(lb, "engtype") == "3D" {
				s.gpu[promLabel(lb, "process_id")+"/"+promLabel(lb, "eng")] += v
			}
		case "windows_gpu_adapter_memory_dedicated_bytes":
			if nvidia {
				s.gpuMemUsed = v
			}
		case "windows_gpu_dedicated_video_memory_size_bytes":
			if nvidia {
				s.gpuMemTot = v
			}
		case "windows_net_bytes_received_total", "windows_net_bytes_sent_total":
			n := nics[promLabel(lb, "nic")]
			if name == "windows_net_bytes_received_total" {
				n[0] = v
			} else {
				n[1] = v
			}
			nics[promLabel(lb, "nic")] = n
		case "windows_net_nic_address_info":
			if promLabel(lb, "family") == "ipv4" {
				addrs[promLabel(lb, "nic")] = promLabel(lb, "address")
			}
		case "windows_system_boot_time_timestamp":
			s.boot = v
		case "windows_os_hostname":
			s.host = promLabel(lb, "hostname")
		case "windows_os_info":
			s.os = strings.TrimSpace(promLabel(lb, "product") + " " + promLabel(lb, "build_number"))
		}
	}
	if err := sc.Err(); err != nil {
		return nil, err
	}
	if !seen {
		return nil, fmt.Errorf("no windows_exporter metrics")
	}
	for _, d := range disks {
		d.Used = d.Total - d.Used
		s.disks = append(s.disks, *d)
	}
	sort.Slice(s.disks, func(i, j int) bool { return s.disks[i].Name < s.disks[j].Name })
	// the wired NIC (Realtek) when there is one, else every NIC together
	for nic, n := range nics {
		if strings.Contains(nic, "Realtek") {
			s.rx, s.tx, s.ip = n[0], n[1], addrs[nic]
		}
	}
	if s.ip == "" {
		for nic, n := range nics {
			s.rx, s.tx = s.rx+n[0], s.tx+n[1]
			if a := addrs[nic]; a != "" && s.ip == "" {
				s.ip = a
			}
		}
	}
	return s, nil
}

func clamp01(f float64) float64 { return max(0, min(1, f)) }

// pcVM turns a scrape (and the previous one, for rates) into the planet.
func pcVM(inv InvMachine, cur, prev *pcSample) VM {
	v := VM{Name: strings.ToLower(inv.Name), Kind: "pc", Status: "running", Note: inv.Note, CPUs: cur.cpus,
		MemUsed: int64(cur.memTotal - cur.memAvail), MemTotal: int64(cur.memTotal), Disks: cur.disks,
		GPUMemUsed: int64(cur.gpuMemUsed), GPUMemTotal: int64(cur.gpuMemTot), IP: cur.ip, Hostname: cur.host, OS: cur.os}
	if cur.boot > 0 {
		v.Uptime = int64(float64(cur.at.Unix()) - cur.boot)
	}
	dt := 0.0
	if prev != nil {
		dt = cur.at.Sub(prev.at).Seconds()
	}
	if prev == nil || dt <= 0 || prev.boot != cur.boot {
		return v // first scrape (or after a reboot): no rates yet
	}
	v.HasRates = true
	if dr := cur.rtc - prev.rtc; dr > 0 {
		v.CPU = clamp01((cur.util - prev.util) / dr / 100)
	} else if da := cur.all - prev.all; da > 0 {
		v.CPU = clamp01(1 - (cur.idle-prev.idle)/da)
	}
	busy := 0.0
	for k, c := range cur.gpu {
		if p, ok := prev.gpu[k]; ok {
			busy += max(0, c-p)
		} else {
			busy += min(c, dt) // a process that started since the last scrape
		}
	}
	v.GPU = clamp01(busy / dt)
	v.NetRx, v.NetTx = max(0, (cur.rx-prev.rx)/dt), max(0, (cur.tx-prev.tx)/dt)
	return v
}

var metricsClient = &http.Client{Timeout: 3 * time.Second}

// Machines scrapes every configured PC. The source is OFF without machines in the inventory.
func Machines(st *Store) func(context.Context) {
	return func(ctx context.Context) {
		fleet.Lock()
		list := make([]*machineState, 0, len(fleet.m))
		for _, m := range fleet.m {
			list = append(list, m)
		}
		fleet.Unlock()
		if len(list) == 0 {
			st.Update(func(s *Snapshot) {
				s.VMs = withPCs(s.VMs, []VM{})
				s.Sources["machines"] = Source{State: Off, Error: "no machines in the inventory"}
			})
			return
		}
		type result struct {
			m   *machineState
			cur *pcSample
		}
		res := make([]result, len(list))
		var wg sync.WaitGroup
		for i, m := range list {
			wg.Add(1)
			go func() {
				defer wg.Done()
				res[i] = result{m: m}
				req, err := http.NewRequestWithContext(ctx, http.MethodGet, m.inv.Metrics, nil)
				if err != nil {
					return
				}
				r, err := metricsClient.Do(req)
				if err != nil {
					return
				}
				defer r.Body.Close()
				if r.StatusCode == http.StatusOK {
					res[i].cur, _ = parsePC(io.LimitReader(r.Body, 16<<20))
				}
			}()
		}
		wg.Wait()
		pcs := []VM{}
		fleet.Lock()
		for _, r := range res {
			m := r.m
			if r.cur != nil {
				pcs = append(pcs, pcVM(m.inv, r.cur, m.prev))
				m.prev, m.status = r.cur, "running"
				continue
			}
			m.prev = nil // the next answer starts without rates
			if m.status != "waking" || time.Now().After(m.wakeUntil) {
				m.status = "stopped"
			}
			pcs = append(pcs, VM{Name: strings.ToLower(m.inv.Name), Kind: "pc", Status: m.status, Note: m.inv.Note})
		}
		fleet.Unlock()
		sort.Slice(pcs, func(i, j int) bool { return pcs[i].Name < pcs[j].Name })
		st.Update(func(s *Snapshot) { s.VMs = withPCs(s.VMs, pcs) })
		setSource(st, "machines", nil)
	}
}

// withPCs returns vms without their PCs, plus pcs. Pass nil to keep the PCs vms already has.
func withPCs(vms, pcs []VM) []VM {
	keep := pcs == nil
	out, old := []VM{}, []VM{}
	for _, v := range vms {
		if v.Kind != "pc" {
			out = append(out, v)
		} else {
			old = append(old, v)
		}
	}
	if keep {
		pcs = old
	}
	return append(out, pcs...)
}

func pcsOf(vms []VM) []VM {
	out := []VM{}
	for _, v := range vms {
		if v.Kind == "pc" {
			out = append(out, v)
		}
	}
	return out
}

// ── actions on PCs (control mode) ─────────────────────────────────────────────────────────────────────────

const wakeWindow = 120 * time.Second

// magicPacket is 6 × 0xff followed by the MAC 16 times (102 bytes).
func magicPacket(mac string) ([]byte, error) {
	hw, err := net.ParseMAC(mac)
	if err != nil || len(hw) != 6 {
		return nil, fmt.Errorf("bad MAC %q", mac)
	}
	p := bytes.Repeat([]byte{0xff}, 6)
	for range 16 {
		p = append(p, hw...)
	}
	return p, nil
}

// sendWake sends the magic packet unicast to ip:9 and ip:7. Broadcast doesn't leave a Docker container (tested on
// jupiter); unicast reaches a sleeping Earth because jupiter keeps a permanent neighbour entry for its MAC.
func sendWake(ctx context.Context, ip, mac string) error {
	pkt, err := magicPacket(mac)
	if err != nil {
		return err
	}
	if net.ParseIP(ip) == nil {
		return fmt.Errorf("bad IP %q", ip)
	}
	var d net.Dialer
	sent := 0
	for _, port := range []string{"9", "7"} {
		c, err := d.DialContext(ctx, "udp4", net.JoinHostPort(ip, port))
		if err != nil {
			continue
		}
		if _, err := c.Write(pkt); err == nil {
			sent++
		}
		c.Close()
	}
	if sent == 0 {
		return fmt.Errorf("magic packet not sent")
	}
	return nil
}

// sshPower runs one power word on the PC with its restricted key (<sshDir>/<name>_power). On the PC the key is
// forced to power.ps1, which accepts status, sleep, restart and shutdown only. op is passed as its own argument,
// never through a shell.
func sshPower(ctx context.Context, sshDir string, mc InvMachine, op string) error {
	if mc.SSH == "" || strings.HasPrefix(mc.SSH, "-") || strings.ContainsAny(mc.SSH, " \t\r\n") {
		return fmt.Errorf("no usable ssh target for %s", mc.Name)
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	key := filepath.Join(sshDir, strings.ToLower(mc.Name)+"_power")
	cmd := exec.CommandContext(ctx, "ssh", "-F", "/dev/null", "-i", key,
		"-o", "UserKnownHostsFile="+filepath.Join(sshDir, "known_hosts"), "-o", "StrictHostKeyChecking=yes",
		"-o", "BatchMode=yes", "-o", "ConnectTimeout=5", "-o", "IdentitiesOnly=yes", "--", mc.SSH, op)
	out, err := cmd.CombinedOutput()
	msg := strings.TrimSpace(string(out))
	if err != nil {
		if msg == "" {
			msg = err.Error()
		}
		return fmt.Errorf("ssh: %s", msg)
	}
	if strings.HasPrefix(msg, "refused") {
		return fmt.Errorf("%s", msg)
	}
	return nil
}
