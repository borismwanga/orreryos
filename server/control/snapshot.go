package main

import (
	"sync"
	"time"
)

// State follows docs/design-system/conventions.md §2. A block is "nosignal" until its source has answered.
type State string

const (
	Live     State = "live"
	Stale    State = "stale"
	NoSignal State = "nosignal"
	Warn     State = "warn"
	Fault    State = "fault"
	Off      State = "off" // source not configured (no token in .env)
)

// Source is the health of one data source, so the page can say where every number comes from.
type Source struct {
	State State     `json:"state"`
	At    time.Time `json:"at,omitempty"`
	Error string    `json:"error,omitempty"`
}

type Host struct {
	Name       string    `json:"name"`
	Status     string    `json:"status"`
	CPU        float64   `json:"cpu"` // 0..1
	CPUs       int       `json:"cpus"`
	MemUsed    int64     `json:"memUsed"`
	MemTotal   int64     `json:"memTotal"`
	Uptime     int64     `json:"uptime"`
	PveVersion string    `json:"pveVersion,omitempty"`
	Storage    []Storage `json:"storage"`
}

type Storage struct {
	Name  string `json:"name"`
	Used  int64  `json:"used"`
	Total int64  `json:"total"`
}

type VM struct {
	ID       int     `json:"id"`
	Name     string  `json:"name"`
	Kind     string  `json:"kind"` // qemu | lxc
	Node     string  `json:"node,omitempty"`
	Status   string  `json:"status"`
	CPU      float64 `json:"cpu"`
	CPUs     int     `json:"cpus"`
	MemUsed  int64   `json:"memUsed"`
	MemTotal int64   `json:"memTotal"`
	Uptime   int64   `json:"uptime"`
	Note     string  `json:"note,omitempty"` // from the inventory, e.g. "VM.100 — DOCKER · 192.168.1.41"
	URL      string  `json:"url,omitempty"`
	// Kind "pc" only (machines.go): status running | stopped (asleep or off) | waking
	Disks       []Storage `json:"disks,omitempty"`
	GPU         float64   `json:"gpu,omitempty"` // 0..1
	GPUMemUsed  int64     `json:"gpuMemUsed,omitempty"`
	GPUMemTotal int64     `json:"gpuMemTotal,omitempty"`
	NetRx       float64   `json:"netRx,omitempty"` // bytes/s
	NetTx       float64   `json:"netTx,omitempty"`
	IP          string    `json:"ip,omitempty"`
	Hostname    string    `json:"hostname,omitempty"`
	OS          string    `json:"os,omitempty"`
	HasRates    bool      `json:"hasRates,omitempty"` // false on the first scrape after a wake: show "—", not 0
}

// Service is one entry of the gethomepage inventory: a moon of a planet (VM), with its reachability.
type Service struct {
	Name      string `json:"name"`      // e.g. EUROPA
	Role      string `json:"role"`      // e.g. ADGUARD
	Note      string `json:"note"`      // description from the inventory
	Group     string `json:"group"`     // inventory group, e.g. // NETWORK
	URL       string `json:"url"`       // href
	Planet    string `json:"planet"`    // docker server it runs on, lowercase (jupiter); "" for the host itself
	Container string `json:"container"` // docker container name
	Probe     Probe  `json:"probe"`
}

type Probe struct {
	State State `json:"state"`
	MS    int64 `json:"ms,omitempty"`
	Code  int   `json:"code,omitempty"`
}

type Container struct {
	Name   string `json:"name"`
	State  string `json:"state"`  // running, exited, …
	Status string `json:"status"` // "Up 3 days (healthy)"
	Image  string `json:"image"`
	Health string `json:"health,omitempty"`
	Stack  string `json:"stack,omitempty"` // compose project
}

// Stack is a Portainer stack (control mode only); Git stacks can be pulled and redeployed.
type Stack struct {
	ID     int    `json:"id"`
	Name   string `json:"name"`
	Git    bool   `json:"git"`
	Active bool   `json:"active"`
}

// ActionLog is one action taken from Orrery Control, newest first.
type ActionLog struct {
	Time   time.Time `json:"time"`
	Kind   string    `json:"kind"` // vm | container | stack
	Target string    `json:"target"`
	Op     string    `json:"op"`
	From   string    `json:"from"`
	State  State     `json:"state"` // warn (running), live (done), fault (failed)
	Error  string    `json:"error,omitempty"`
}

type Alert struct {
	Topic    string `json:"topic"`
	Time     int64  `json:"time"`
	Title    string `json:"title,omitempty"`
	Message  string `json:"message"`
	Priority int    `json:"priority"`
}

// DNS is AdGuard Home's own statistics over its configured period (24 h by default).
type DNS struct {
	Queries    int64   `json:"queries"`
	Blocked    int64   `json:"blocked"`
	AvgMS      float64 `json:"avgMs"`
	Protection bool    `json:"protection"`
	Version    string  `json:"version,omitempty"`
	Days       int     `json:"days"` // length of the statistics period
	TopBlocked []Count `json:"topBlocked"`
}

type Count struct {
	Name string `json:"name"`
	N    int64  `json:"n"`
}

// Monitor is one Uptime Kuma monitor, from its /metrics endpoint.
type Monitor struct {
	Name  string `json:"name"`
	Type  string `json:"type"`
	State State  `json:"state"` // live (up), fault (down), warn (pending), off (maintenance)
	MS    int64  `json:"ms,omitempty"`
}

// Snapshot is everything the page shows. Collectors update their part; /api/stream pushes it on change.
type Snapshot struct {
	At         time.Time         `json:"at"`
	HostCode   string            `json:"hostCode"`
	Palette    string            `json:"palette"` // a | b | c, from ORRERY_PALETTE
	Mode       string            `json:"mode"`    // home (display only) | control (actions, login)
	Sources    map[string]Source `json:"sources"`
	Host       *Host             `json:"host"`
	VMs        []VM              `json:"vms"`
	Services   []Service         `json:"services"`
	Containers []Container       `json:"containers"`
	Alerts     []Alert           `json:"alerts"`
	AlertCount int               `json:"alertCount"` // alerts in the last 24 h (Home shows only this)
	DNS        *DNS              `json:"dns"`
	Monitors   []Monitor         `json:"monitors"`
	Stacks     []Stack           `json:"stacks"`
	Actions    []ActionLog       `json:"actions"`
}

// Store holds the current snapshot and notifies subscribers after every update.
type Store struct {
	mu   sync.RWMutex
	snap Snapshot
	subs map[chan struct{}]struct{}
}

func NewStore(hostCode, palette, mode string) *Store {
	return &Store{
		snap: Snapshot{HostCode: hostCode, Palette: palette, Mode: mode, Stacks: []Stack{}, Actions: []ActionLog{}, Sources: map[string]Source{}, VMs: []VM{}, Services: []Service{},
			Containers: []Container{}, Alerts: []Alert{}, Monitors: []Monitor{}},
		subs: map[chan struct{}]struct{}{},
	}
}

// Update runs fn on a copy-safe snapshot under the lock and wakes all subscribers.
func (s *Store) Update(fn func(*Snapshot)) {
	s.mu.Lock()
	fn(&s.snap)
	s.snap.At = time.Now()
	for c := range s.subs {
		select {
		case c <- struct{}{}:
		default:
		}
	}
	s.mu.Unlock()
}

func (s *Store) Get() Snapshot {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.snap
}

func (s *Store) Subscribe() (chan struct{}, func()) {
	c := make(chan struct{}, 1)
	s.mu.Lock()
	s.subs[c] = struct{}{}
	s.mu.Unlock()
	return c, func() { s.mu.Lock(); delete(s.subs, c); s.mu.Unlock() }
}
