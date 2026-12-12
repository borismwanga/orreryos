package main

// Actions (control mode only): power VMs through Proxmox, start/stop/restart containers and pull + redeploy Git
// stacks through Portainer. Targets must exist in the current snapshot; protected targets and hard stops need the
// target's name typed as confirmation (checked here, not only in the page). Every action is logged in the snapshot
// and announced on ntfy.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// portainerEndpoint is the Docker endpoint the collector found (PORTAINER_ENDPOINT_ID or the first one).
var portainerEndpoint atomic.Int64

// slowClient is for stack redeploys: Portainer answers when the stack is pulled, built and up again.
var slowClient = &http.Client{Timeout: 15 * time.Minute}

var allowedOps = map[string][]string{
	"vm":        {"start", "shutdown", "reboot", "stop"},
	"container": {"start", "stop", "restart"},
	"stack":     {"redeploy"},
	"pc":        {"wake", "sleep", "restart", "shutdown"},
}

type ActionReq struct {
	Kind    string `json:"kind"`
	Target  string `json:"target"`
	Op      string `json:"op"`
	Confirm string `json:"confirm"`
}

type Actions struct {
	cfg     Config
	st      *Store
	mu      sync.Mutex
	running map[string]bool // kind/target with an action in progress
}

func NewActions(cfg Config, st *Store) *Actions {
	return &Actions{cfg: cfg, st: st, running: map[string]bool{}}
}

// needsConfirm: protected targets, and a VM hard stop (like pulling the plug).
func (a *Actions) needsConfirm(q ActionReq) bool {
	// a PC is a real machine with open work: restart and shut down need the name typed
	return slices.Contains(a.cfg.Protected, strings.ToLower(q.Target)) || (q.Kind == "vm" && q.Op == "stop") ||
		(q.Kind == "pc" && (q.Op == "restart" || q.Op == "shutdown"))
}

func (a *Actions) handle(w http.ResponseWriter, r *http.Request) {
	if err := sameOrigin(r); err != nil {
		http.Error(w, err.Error(), http.StatusForbidden)
		return
	}
	var q ActionReq
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&q) != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if !slices.Contains(allowedOps[q.Kind], q.Op) {
		http.Error(w, "unknown action", http.StatusBadRequest)
		return
	}
	if a.needsConfirm(q) && !strings.EqualFold(strings.TrimSpace(q.Confirm), q.Target) {
		http.Error(w, "type the name to confirm", http.StatusPreconditionFailed)
		return
	}
	run, err := a.prepare(q)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	key := q.Kind + "/" + strings.ToLower(q.Target)
	a.mu.Lock()
	if a.running[key] {
		a.mu.Unlock()
		http.Error(w, "an action on this target is already running", http.StatusConflict)
		return
	}
	a.running[key] = true
	a.mu.Unlock()

	entry := ActionLog{Time: time.Now(), Kind: q.Kind, Target: q.Target, Op: q.Op, From: clientIP(r), State: Warn}
	a.log(entry)
	go func() {
		defer func() { a.mu.Lock(); delete(a.running, key); a.mu.Unlock() }()
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
		defer cancel()
		err := run(ctx)
		entry.State, entry.Error = Live, ""
		if err != nil {
			entry.State, entry.Error = Fault, err.Error()
		}
		a.log(entry)
		a.audit(entry)
	}()
	w.WriteHeader(http.StatusAccepted)
}

// log replaces the entry with the same time+target, or adds it; keeps the last 20.
func (a *Actions) log(e ActionLog) {
	a.st.Update(func(s *Snapshot) {
		for i, x := range s.Actions {
			if x.Time.Equal(e.Time) && x.Kind == e.Kind && x.Target == e.Target {
				s.Actions[i] = e
				return
			}
		}
		s.Actions = append([]ActionLog{e}, s.Actions...)
		if len(s.Actions) > 20 {
			s.Actions = s.Actions[:20]
		}
	})
}

// prepare checks the target against the snapshot and returns the call to make.
func (a *Actions) prepare(q ActionReq) (func(context.Context) error, error) {
	snap := a.st.Get()
	switch q.Kind {
	case "vm":
		if a.cfg.PveTokenSecret == "" || snap.Sources["proxmox"].State != Live {
			return nil, fmt.Errorf("proxmox is not connected")
		}
		for _, v := range snap.VMs {
			if strings.EqualFold(v.Name, q.Target) && v.Node != "" {
				u := fmt.Sprintf("%s/api2/json/nodes/%s/%s/%d/status/%s", strings.TrimRight(a.cfg.PveURL, "/"), v.Node, v.Kind, v.ID, q.Op)
				return func(ctx context.Context) error { return a.pvePost(ctx, u) }, nil
			}
		}
		return nil, fmt.Errorf("no VM named %q", q.Target)
	case "container":
		if a.cfg.PortainerKey == "" || snap.Sources["portainer"].State != Live {
			return nil, fmt.Errorf("portainer is not connected")
		}
		for _, c := range snap.Containers {
			if c.Name == q.Target {
				u := fmt.Sprintf("%s/api/endpoints/%d/docker/containers/%s/%s", strings.TrimRight(a.cfg.PortainerURL, "/"),
					portainerEndpoint.Load(), c.Name, q.Op)
				return func(ctx context.Context) error { return a.portainer(ctx, plainClient, http.MethodPost, u, nil) }, nil
			}
		}
		return nil, fmt.Errorf("no container named %q", q.Target)
	case "pc":
		mc, status, ok := machine(q.Target)
		if !ok {
			return nil, fmt.Errorf("no machine named %q", q.Target)
		}
		if q.Op == "wake" {
			if status == "running" {
				return func(context.Context) error { return nil }, nil // already awake
			}
			return func(ctx context.Context) error {
				if err := sendWake(ctx, mc.IP, mc.MAC); err != nil {
					return err
				}
				markWaking(mc.Name, wakeWindow)
				a.st.Update(func(s *Snapshot) {
					for i := range s.VMs {
						if s.VMs[i].Kind == "pc" && strings.EqualFold(s.VMs[i].Name, mc.Name) && s.VMs[i].Status != "running" {
							s.VMs[i].Status = "waking"
						}
					}
				})
				return nil
			}, nil
		}
		if status != "running" {
			return nil, fmt.Errorf("%s is not awake", mc.Name)
		}
		return func(ctx context.Context) error { return sshPower(ctx, a.cfg.SSHDir, mc, q.Op) }, nil
	case "stack":
		if a.cfg.PortainerKey == "" || snap.Sources["portainer"].State != Live {
			return nil, fmt.Errorf("portainer is not connected")
		}
		for _, k := range snap.Stacks {
			if k.Name == q.Target {
				if !k.Git {
					return nil, fmt.Errorf("stack %q is not deployed from Git", k.Name)
				}
				return func(ctx context.Context) error { return a.redeploy(ctx, k.ID) }, nil
			}
		}
		return nil, fmt.Errorf("no stack named %q", q.Target)
	}
	return nil, fmt.Errorf("unknown kind")
}

func (a *Actions) pvePost(ctx context.Context, u string) error {
	client := plainClient
	if a.cfg.PveInsecureTLS {
		client = insecureClient
	}
	req, _ := http.NewRequestWithContext(ctx, http.MethodPost, u, nil)
	req.Header.Set("Authorization", fmt.Sprintf("PVEAPIToken=%s=%s", a.cfg.PveTokenID, a.cfg.PveTokenSecret))
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(io.LimitReader(res.Body, 512))
		return fmt.Errorf("proxmox HTTP %d %s", res.StatusCode, strings.TrimSpace(string(b)))
	}
	return nil
}

func (a *Actions) portainer(ctx context.Context, c *http.Client, method, u string, body any) error {
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequestWithContext(ctx, method, u, rd)
	req.Header.Set("X-API-Key", a.cfg.PortainerKey)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	// 204 done, 304 already in that state
	if res.StatusCode >= 300 && res.StatusCode != http.StatusNotModified {
		b, _ := io.ReadAll(io.LimitReader(res.Body, 512))
		return fmt.Errorf("portainer HTTP %d %s", res.StatusCode, strings.TrimSpace(string(b)))
	}
	return nil
}

// redeploy pulls the stack's Git repository and redeploys it, keeping its environment variables and branch.
func (a *Actions) redeploy(ctx context.Context, id int) error {
	base := strings.TrimRight(a.cfg.PortainerURL, "/") + "/api"
	var stack struct {
		EndpointId int
		Env        []struct {
			Name  string `json:"name"`
			Value string `json:"value"`
		}
		GitConfig *struct{ ReferenceName string }
	}
	if err := getJSON(ctx, plainClient, fmt.Sprintf("%s/stacks/%d", base, id), map[string]string{"X-API-Key": a.cfg.PortainerKey}, &stack); err != nil {
		return err
	}
	if stack.GitConfig == nil {
		return fmt.Errorf("stack is not deployed from Git")
	}
	if stack.Env == nil {
		stack.Env = []struct {
			Name  string `json:"name"`
			Value string `json:"value"`
		}{}
	}
	body := map[string]any{
		"env": stack.Env, "prune": false, "pullImage": true,
		"repositoryReferenceName": stack.GitConfig.ReferenceName,
	}
	return a.portainer(ctx, slowClient, http.MethodPut, fmt.Sprintf("%s/stacks/%d/git/redeploy?endpointId=%d", base, id, stack.EndpointId), body)
}

// audit posts the action to ntfy (NTFY_AUDIT_TOPIC). Failure to post is logged, not fatal.
func (a *Actions) audit(e ActionLog) {
	if a.cfg.NtfyURL == "" || a.cfg.AuditTopic == "" {
		return
	}
	verb := strings.ToUpper(e.Op)
	title := fmt.Sprintf("ORRERY CONTROL · %s %s %s", strings.ToUpper(e.Kind), verb, strings.ToUpper(e.Target))
	msg := fmt.Sprintf("done · from %s", e.From)
	prio := "3"
	if e.State == Fault {
		msg, prio = fmt.Sprintf("FAILED: %s · from %s", e.Error, e.From), "4"
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	req, _ := http.NewRequestWithContext(ctx, http.MethodPost, strings.TrimRight(a.cfg.NtfyURL, "/")+"/"+a.cfg.AuditTopic, strings.NewReader(msg))
	req.Header.Set("Title", title)
	req.Header.Set("Priority", prio)
	req.Header.Set("Tags", "orrery")
	if res, err := plainClient.Do(req); err != nil {
		log.Printf("audit to ntfy failed: %v", err)
	} else {
		res.Body.Close()
		if res.StatusCode != http.StatusOK {
			log.Printf("audit to ntfy failed: HTTP %d", res.StatusCode)
		}
	}
}
