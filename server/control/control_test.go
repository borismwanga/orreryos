package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func post(h http.HandlerFunc, body string, hdr map[string]string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	r := httptest.NewRequest(http.MethodPost, "http://control.sol.lan/api/x", strings.NewReader(body))
	r.Header.Set("X-Orrery", "1")
	for k, v := range hdr {
		r.Header.Set(k, v)
	}
	for _, c := range cookies {
		r.AddCookie(c)
	}
	w := httptest.NewRecorder()
	h(w, r)
	return w
}

func TestPasswordHash(t *testing.T) {
	h, err := hashPassword("correct horse battery")
	if err != nil || !validHash(h) || strings.Contains(h, "$") {
		t.Fatalf("hash %q %v", h, err)
	}
	if !checkPassword(h, "correct horse battery") || checkPassword(h, "correct horse batterY") || checkPassword("junk", "x") {
		t.Fatal("check")
	}
}

func TestLoginFlow(t *testing.T) {
	h, _ := hashPassword("correct horse battery")
	a := NewAuth(h)
	protected := a.require(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusTeapot) })

	if w := post(a.login, `{"password":"correct horse battery"}`, map[string]string{"X-Orrery": ""}); w.Code != http.StatusForbidden {
		t.Fatalf("no X-Orrery header: %d", w.Code)
	}
	if w := post(a.login, `{"password":"correct horse battery"}`, map[string]string{"Origin": "http://evil.example"}); w.Code != http.StatusForbidden {
		t.Fatalf("foreign origin: %d", w.Code)
	}
	if w := post(a.login, `{"password":"nope"}`, nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("wrong password: %d", w.Code)
	}
	w := post(a.login, `{"password":"correct horse battery"}`, map[string]string{"Origin": "http://control.sol.lan"})
	if w.Code != http.StatusNoContent {
		t.Fatalf("login: %d %s", w.Code, w.Body)
	}
	c := w.Result().Cookies()[0]
	if !c.HttpOnly || c.SameSite != http.SameSiteStrictMode {
		t.Fatalf("cookie %+v", c)
	}
	if w := post(protected, ``, nil, c); w.Code != http.StatusTeapot {
		t.Fatalf("with session: %d", w.Code)
	}
	if w := post(protected, ``, nil, &http.Cookie{Name: cookieName, Value: "forged"}); w.Code != http.StatusUnauthorized {
		t.Fatalf("forged session: %d", w.Code)
	}
	post(a.logout, ``, nil, c)
	if w := post(protected, ``, nil, c); w.Code != http.StatusUnauthorized {
		t.Fatalf("after logout: %d", w.Code)
	}
}

func TestLoginLockout(t *testing.T) {
	h, _ := hashPassword("correct horse battery")
	a := NewAuth(h)
	for range 5 {
		post(a.login, `{"password":"nope"}`, nil)
	}
	if w := post(a.login, `{"password":"correct horse battery"}`, nil); w.Code != http.StatusTooManyRequests {
		t.Fatalf("after 5 failures: %d", w.Code)
	}
}

// fakePortainer records the calls it receives.
type fakePortainer struct {
	mu    sync.Mutex
	calls []string
	body  string
}

func (f *fakePortainer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("X-API-Key") != "key" {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	b, _ := io.ReadAll(r.Body)
	f.mu.Lock()
	f.calls = append(f.calls, r.Method+" "+r.URL.RequestURI())
	if len(b) > 0 {
		f.body = string(b)
	}
	f.mu.Unlock()
	if r.Method == http.MethodGet && r.URL.Path == "/api/stacks/7" {
		w.Write([]byte(`{"Id":7,"Name":"orrery-home","EndpointId":3,"Env":[{"name":"PVE_TOKEN_SECRET","value":"s"}],
			"GitConfig":{"URL":"https://github.com/borismwanga/orreryos","ReferenceName":"refs/heads/master"}}`))
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (f *fakePortainer) wait(t *testing.T, n int) []string {
	for range 100 {
		f.mu.Lock()
		got := append([]string(nil), f.calls...)
		f.mu.Unlock()
		if len(got) >= n {
			return got
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("expected %d calls", n)
	return nil
}

func TestActions(t *testing.T) {
	fake := &fakePortainer{}
	srv := httptest.NewServer(fake)
	defer srv.Close()
	st := NewStore("0xS01", "a", "control")
	st.Update(func(s *Snapshot) {
		s.Sources["portainer"] = Source{State: Live}
		s.Containers = []Container{{Name: "dozzle", State: "running"}, {Name: "portainer", State: "running"}}
		s.Stacks = []Stack{{ID: 7, Name: "orrery-home", Git: true}, {ID: 8, Name: "hand-made"}}
	})
	portainerEndpoint.Store(3)
	cfg := Config{PortainerURL: srv.URL, PortainerKey: "key", Protected: []string{"portainer"}}
	acts := NewActions(cfg, st)
	do := func(q ActionReq) int { b, _ := json.Marshal(q); return post(acts.handle, string(b), nil).Code }

	if c := do(ActionReq{Kind: "container", Target: "dozzle", Op: "rm"}); c != http.StatusBadRequest {
		t.Fatalf("unknown op: %d", c)
	}
	if c := do(ActionReq{Kind: "container", Target: "ghost", Op: "stop"}); c != http.StatusBadRequest {
		t.Fatalf("unknown container: %d", c)
	}
	if c := do(ActionReq{Kind: "container", Target: "portainer", Op: "stop"}); c != http.StatusPreconditionFailed {
		t.Fatalf("protected without confirm: %d", c)
	}
	if c := do(ActionReq{Kind: "stack", Target: "hand-made", Op: "redeploy"}); c != http.StatusBadRequest {
		t.Fatalf("non-git stack: %d", c)
	}
	if c := do(ActionReq{Kind: "container", Target: "dozzle", Op: "restart"}); c != http.StatusAccepted {
		t.Fatalf("restart: %d", c)
	}
	if got := fake.wait(t, 1); got[0] != "POST /api/endpoints/3/docker/containers/dozzle/restart" {
		t.Fatalf("calls %v", got)
	}
	if c := do(ActionReq{Kind: "container", Target: "portainer", Op: "stop", Confirm: "PORTAINER "}); c != http.StatusAccepted {
		t.Fatalf("protected with confirm: %d", c)
	}
	fake.wait(t, 2)
	if c := do(ActionReq{Kind: "stack", Target: "orrery-home", Op: "redeploy"}); c != http.StatusAccepted {
		t.Fatalf("redeploy: %d", c)
	}
	got := fake.wait(t, 4)
	if got[2] != "GET /api/stacks/7" || got[3] != "PUT /api/stacks/7/git/redeploy?endpointId=3" {
		t.Fatalf("calls %v", got)
	}
	// the stack's environment variables (tokens) must be sent back, or Portainer would drop them
	if !strings.Contains(fake.body, `"PVE_TOKEN_SECRET"`) || !strings.Contains(fake.body, `"pullImage":true`) ||
		!strings.Contains(fake.body, `refs/heads/master`) {
		t.Fatalf("redeploy body %s", fake.body)
	}
	time.Sleep(50 * time.Millisecond)
	if a := st.Get().Actions; len(a) != 3 || a[0].State != Live || a[0].Target != "orrery-home" {
		t.Fatalf("log %+v", a)
	}
}

func TestPublicView(t *testing.T) {
	s := Snapshot{Mode: "home", AlertCount: 2, Sources: map[string]Source{"proxmox": {State: Live, Error: "x"}, "adguard": {State: Live}},
		Host:       &Host{CPU: .1, MemUsed: 5, Storage: []Storage{{Name: "local"}}},
		VMs:        []VM{{ID: 100, Name: "jupiter", MemUsed: 9, Note: "VM.100 — DOCKER · 192.168.1.41", URL: "http://x"}},
		Services:   []Service{{Name: "EUROPA", Role: "ADGUARD", Note: "DNS — 192.168.1.41", Container: "adguard", URL: "http://europa.sol.lan", Probe: Probe{State: Live, Code: 200}}},
		Containers: []Container{{Name: "adguard"}}, Alerts: []Alert{{Message: "secret"}}, DNS: &DNS{TopBlocked: []Count{{"a", 1}}},
	}
	b, _ := json.Marshal(publicView(s))
	out := string(b)
	for _, leak := range []string{"192.168", "secret", `"adguard"`, "local", "memUsed\":9", "topBlocked\":[{"} {
		if strings.Contains(out, leak) {
			t.Fatalf("public view leaks %q: %s", leak, out)
		}
	}
	if got := publicNote("VM.101 — WIN11 · REMOTE.DESKTOP · 10.0.0.7"); got != "WIN11 · REMOTE.DESKTOP" {
		t.Fatalf("publicNote %q", got)
	}
	for _, keep := range []string{"EUROPA", "ADGUARD", "europa.sol.lan", `"alertCount":2`, "jupiter", `"note":"DOCKER"`, `"url":"http://x"`} {
		if !strings.Contains(out, keep) {
			t.Fatalf("public view misses %q: %s", keep, out)
		}
	}
}
