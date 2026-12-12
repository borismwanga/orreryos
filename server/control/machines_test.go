package main

import (
	"context"
	"encoding/json"
	"math"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

// testdata/earth-{a,b}.prom are two real windows_exporter 0.32.2 scrapes of Earth, 5 s apart, trimmed to the
// metrics machines.go reads (IP replaced with 10.0.0.4).
func loadSample(t *testing.T, name string) *pcSample {
	f, err := os.Open("testdata/" + name)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	s, err := parsePC(f)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestParseEarth(t *testing.T) {
	a, b := loadSample(t, "earth-a.prom"), loadSample(t, "earth-b.prom")
	a.at = b.at.Add(-5 * time.Second)
	inv := InvMachine{Name: "earth", Note: "MAIN.PC — GAMING · WORK"}

	first := pcVM(inv, a, nil)
	if first.HasRates || first.CPU != 0 || first.Status != "running" {
		t.Fatalf("first scrape must have no rates: %+v", first)
	}
	v := pcVM(inv, b, a)
	if !v.HasRates || math.Abs(v.CPU-0.0939) > 0.001 { // 9.4 %, matched Task Manager when recorded
		t.Fatalf("cpu %v", v.CPU)
	}
	if v.CPUs != 16 || v.Hostname != "EARTH" || v.OS != "Windows 11 Pro 26300" || v.IP != "10.0.0.4" {
		t.Fatalf("identity %+v", v)
	}
	if v.MemTotal < 30<<30 || v.MemUsed <= 0 || v.MemUsed >= v.MemTotal {
		t.Fatalf("memory %d / %d", v.MemUsed, v.MemTotal)
	}
	if len(v.Disks) != 3 || v.Disks[0].Name != "C:" || v.Disks[2].Name != "G:" || v.Disks[0].Used <= 0 || v.Disks[0].Used >= v.Disks[0].Total {
		t.Fatalf("disks %+v", v.Disks)
	}
	// NVIDIA only (VEN_10DE): 12 GB card, not the Radeon iGPU
	if v.GPUMemTotal < 12e9 || v.GPUMemTotal > 13e9 || v.GPU < 0 || v.GPU > 1 {
		t.Fatalf("gpu %v mem %d / %d", v.GPU, v.GPUMemUsed, v.GPUMemTotal)
	}
	if math.Abs(v.NetRx-3094.8) > 1 || v.NetTx < 0 {
		t.Fatalf("net %v / %v", v.NetRx, v.NetTx)
	}
	if v.Uptime <= 0 {
		t.Fatalf("uptime %d", v.Uptime)
	}
	// a reboot between scrapes: no rates rather than nonsense
	b2 := *b
	b2.boot += 60
	if r := pcVM(inv, &b2, a); r.HasRates {
		t.Fatal("rates across a reboot")
	}
}

func TestMachinesCollector(t *testing.T) {
	body, _ := os.ReadFile("testdata/earth-a.prom")
	up := true
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !up {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.Write(body)
	}))
	defer srv.Close()
	st := NewStore("0xS01", "a", "control")
	st.Update(func(s *Snapshot) { s.VMs = []VM{{ID: 100, Name: "jupiter", Kind: "qemu"}} })
	collect := Machines(st)

	setMachines(nil)
	collect(context.Background())
	if st.Get().Sources["machines"].State != Off {
		t.Fatal("no machines: source must be OFF")
	}
	setMachines([]InvMachine{{Name: "earth", Metrics: srv.URL}})
	collect(context.Background())
	s := st.Get()
	if s.Sources["machines"].State != Live || len(s.VMs) != 2 || s.VMs[1].Name != "earth" || s.VMs[1].Status != "running" {
		t.Fatalf("awake: %+v %+v", s.Sources["machines"], s.VMs)
	}
	// Proxmox replacing its VMs keeps Earth
	st.Update(func(s *Snapshot) { s.VMs = withPCs([]VM{{ID: 100, Name: "jupiter", Kind: "qemu"}}, pcsOf(s.VMs)) })
	if len(st.Get().VMs) != 2 {
		t.Fatal("PC lost on a VM list update")
	}
	// asleep: the PC is stopped, the source stays LIVE
	up = false
	collect(context.Background())
	s = st.Get()
	if s.Sources["machines"].State != Live || s.VMs[1].Status != "stopped" {
		t.Fatalf("asleep: %+v %+v", s.Sources["machines"], s.VMs[1])
	}
	// waking holds until the deadline, then falls back to stopped
	markWaking("earth", time.Minute)
	collect(context.Background())
	if got := st.Get().VMs[1].Status; got != "waking" {
		t.Fatalf("waking: %s", got)
	}
	markWaking("earth", -time.Second)
	collect(context.Background())
	if got := st.Get().VMs[1].Status; got != "stopped" {
		t.Fatalf("after wake window: %s", got)
	}
	// back up: first scrape without rates
	up = true
	collect(context.Background())
	if v := st.Get().VMs[1]; v.Status != "running" || v.HasRates {
		t.Fatalf("after wake: %+v", v)
	}
	setMachines(nil)
}

func TestWakePacket(t *testing.T) {
	p, err := magicPacket("00:11:22:33:44:55")
	if err != nil || len(p) != 102 || p[0] != 0xff || p[5] != 0xff || p[6] != 0x00 || p[11] != 0x55 || p[101] != 0x55 {
		t.Fatalf("packet %x %v", p, err)
	}
	if _, err := magicPacket("not-a-mac"); err == nil {
		t.Fatal("bad MAC accepted")
	}
	if err := sendWake(context.Background(), "earth; rm", "00:11:22:33:44:55"); err == nil {
		t.Fatal("bad IP accepted")
	}
	// the packet reaches a UDP listener (stands in for port 9)
	ln, err := net.ListenPacket("udp4", "127.0.0.1:0")
	if err != nil {
		t.Skip(err)
	}
	defer ln.Close()
	pkt, _ := magicPacket("00:11:22:33:44:55")
	c, _ := net.Dial("udp4", ln.LocalAddr().String())
	c.Write(pkt)
	c.Close()
	buf := make([]byte, 200)
	ln.SetReadDeadline(time.Now().Add(time.Second))
	n, _, err := ln.ReadFrom(buf)
	if err != nil || n != 102 {
		t.Fatalf("received %d %v", n, err)
	}
}

func TestPCActions(t *testing.T) {
	st := NewStore("0xS01", "a", "control")
	setMachines([]InvMachine{{Name: "earth", IP: "127.0.0.1", MAC: "00:11:22:33:44:55", SSH: "-oProxyCommand=evil"}})
	defer setMachines(nil)
	acts := NewActions(Config{SSHDir: t.TempDir()}, st)
	do := func(q ActionReq) (int, string) {
		b, _ := json.Marshal(q)
		w := post(acts.handle, string(b), nil)
		return w.Code, w.Body.String()
	}
	if c, _ := do(ActionReq{Kind: "pc", Target: "earth", Op: "shutdown"}); c != http.StatusPreconditionFailed {
		t.Fatalf("shutdown without the name: %d", c)
	}
	if c, body := do(ActionReq{Kind: "pc", Target: "earth", Op: "sleep"}); c != http.StatusBadRequest || !strings.Contains(body, "not awake") {
		t.Fatalf("sleep while asleep: %d %s", c, body)
	}
	if c, _ := do(ActionReq{Kind: "pc", Target: "mars", Op: "wake"}); c != http.StatusBadRequest {
		t.Fatalf("unknown machine: %d", c)
	}
	if c, _ := do(ActionReq{Kind: "pc", Target: "earth", Op: "format"}); c != http.StatusBadRequest {
		t.Fatalf("unknown op: %d", c)
	}
	// an ssh target that looks like an option is refused before ssh runs
	if err := sshPower(context.Background(), t.TempDir(), InvMachine{Name: "earth", SSH: "-oProxyCommand=evil"}, "sleep"); err == nil ||
		!strings.Contains(err.Error(), "no usable ssh target") {
		t.Fatalf("option-like target: %v", err)
	}
	// wake from asleep: packet sent, status waking at once
	st.Update(func(s *Snapshot) { s.VMs = []VM{{Name: "earth", Kind: "pc", Status: "stopped"}} })
	if c, _ := do(ActionReq{Kind: "pc", Target: "earth", Op: "wake"}); c != http.StatusAccepted {
		t.Fatalf("wake: %d", c)
	}
	for range 100 {
		if a := st.Get().Actions; len(a) > 0 && a[0].State != Warn {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	s := st.Get()
	if s.Actions[0].State != Live || s.VMs[0].Status != "waking" {
		t.Fatalf("after wake: %+v %+v", s.Actions[0], s.VMs[0])
	}
}

func TestPublicPC(t *testing.T) {
	s := Snapshot{Sources: map[string]Source{}, VMs: []VM{{Name: "earth", Kind: "pc", Status: "running", Note: "MAIN.PC — GAMING · WORK",
		CPU: .2, GPU: .5, HasRates: true, MemUsed: 9e9, IP: "192.168.1.4", Hostname: "EARTH", OS: "Windows 11 Pro 26300",
		Disks: []Storage{{Name: "C:"}}, NetRx: 5}}}
	b, _ := json.Marshal(publicView(s))
	out := string(b)
	for _, leak := range []string{"192.168", "EARTH", "Windows", "C:", "memUsed\":9", "netRx"} {
		if strings.Contains(out, leak) {
			t.Fatalf("public view leaks %q: %s", leak, out)
		}
	}
	for _, keep := range []string{`"gpu":0.5`, `"cpu":0.2`, `"note":"MAIN.PC — GAMING · WORK"`, `"kind":"pc"`} {
		if !strings.Contains(out, keep) {
			t.Fatalf("public view misses %q: %s", keep, out)
		}
	}
}
