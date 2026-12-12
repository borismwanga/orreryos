package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

// The formats below are the ones AdGuard Home and Uptime Kuma return; the servers here only replay them.

func TestKuma(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, pass, ok := r.BasicAuth(); !ok || pass != "key" || r.URL.Path != "/metrics" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Write([]byte(`# HELP monitor_status Monitor Status (1 = UP, 0= DOWN, 2= PENDING, 3= MAINTENANCE)
# TYPE monitor_status gauge
monitor_status{monitor_name="io",monitor_type="http",monitor_url="http://io.sol.lan",monitor_hostname="null",monitor_port="null"} 1
monitor_status{monitor_name="say \"hi\"",monitor_type="ping",monitor_url="https://",monitor_hostname="1.1.1.1",monitor_port="null"} 0
monitor_response_time{monitor_name="io",monitor_type="http",monitor_url="http://io.sol.lan",monitor_hostname="null",monitor_port="null"} 12
monitor_response_time{monitor_name="say \"hi\"",monitor_type="ping",monitor_url="https://",monitor_hostname="1.1.1.1",monitor_port="null"} -1
`))
	}))
	defer srv.Close()
	st := NewStore("0xS01", "a", "home")
	Kuma(Config{KumaURL: srv.URL, KumaKey: "key"}, st)(context.Background())
	s := st.Get()
	if s.Sources["kuma"].State != Live {
		t.Fatalf("source %+v", s.Sources["kuma"])
	}
	want := []Monitor{{Name: "io", Type: "http", State: Live, MS: 12}, {Name: `say "hi"`, Type: "ping", State: Fault}}
	if len(s.Monitors) != 2 || s.Monitors[0] != want[0] || s.Monitors[1] != want[1] {
		t.Fatalf("monitors %+v", s.Monitors)
	}
	Kuma(Config{KumaURL: srv.URL, KumaKey: "wrong"}, st)(context.Background())
	if got := st.Get().Sources["kuma"]; got.State != Stale || got.Error != "HTTP 401" {
		t.Fatalf("after 401: %+v", got)
	}
}

func TestAdGuard(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if u, p, ok := r.BasicAuth(); !ok || u != "orrery" || p != "pw" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		switch r.URL.Path {
		case "/control/stats":
			w.Write([]byte(`{"num_dns_queries":5120,"num_blocked_filtering":640,"avg_processing_time":0.0042,
				"top_blocked_domains":[{"ads.example":300},{"t.example":200},{"x.example":90},{"y.example":50}]}`))
		case "/control/status":
			w.Write([]byte(`{"protection_enabled":true,"version":"v0.107.57","running":true}`))
		case "/control/stats/config":
			w.Write([]byte(`{"enabled":true,"interval":86400000,"ignored":[]}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()
	st := NewStore("0xS01", "a", "home")
	AdGuard(Config{AdGuardURL: srv.URL, AdGuardUser: "orrery", AdGuardPassword: "pw"}, st)(context.Background())
	s := st.Get()
	if s.Sources["adguard"].State != Live || s.DNS == nil {
		t.Fatalf("source %+v", s.Sources["adguard"])
	}
	d := s.DNS
	if d.Queries != 5120 || d.Blocked != 640 || d.AvgMS < 4.19 || d.AvgMS > 4.21 || !d.Protection || d.Days != 1 ||
		len(d.TopBlocked) != 3 || d.TopBlocked[0] != (Count{"ads.example", 300}) {
		t.Fatalf("dns %+v", d)
	}
}

func TestOffWithoutCredentials(t *testing.T) {
	st := NewStore("0xS01", "a", "home")
	if AdGuard(Config{}, st) != nil || Kuma(Config{}, st) != nil {
		t.Fatal("collectors must not run without credentials")
	}
	if s := st.Get(); s.Sources["adguard"].State != Off || s.Sources["kuma"].State != Off {
		t.Fatalf("sources %+v", s.Sources)
	}
}
