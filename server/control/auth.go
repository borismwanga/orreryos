package main

// Login for control mode. One owner password, stored only as a PBKDF2-SHA256 hash (CONTROL_PASSWORD_HASH, made
// with -hash-password). Sessions live in memory (a restart logs everyone out) in an HttpOnly, SameSite=Strict
// cookie. Every POST must carry X-Orrery: 1 and a matching Origin, so another site can't send one for you.

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	hashIter   = 600_000
	sessionTTL = 8 * time.Hour
	cookieName = "orrery_session"
)

var b64 = base64.RawURLEncoding

// hashPassword returns "pbkdf2-sha256:<iterations>:<salt>:<key>" (no "$", so compose files leave it alone).
func hashPassword(pw string) (string, error) {
	salt := make([]byte, 16)
	rand.Read(salt)
	key, err := pbkdf2.Key(sha256.New, pw, salt, hashIter, 32)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("pbkdf2-sha256:%d:%s:%s", hashIter, b64.EncodeToString(salt), b64.EncodeToString(key)), nil
}

func checkPassword(stored, pw string) bool {
	p := strings.Split(stored, ":")
	if len(p) != 4 || p[0] != "pbkdf2-sha256" {
		return false
	}
	iter, err1 := strconv.Atoi(p[1])
	salt, err2 := b64.DecodeString(p[2])
	want, err3 := b64.DecodeString(p[3])
	if err1 != nil || err2 != nil || err3 != nil || iter < 1 {
		return false
	}
	got, err := pbkdf2.Key(sha256.New, pw, salt, iter, len(want))
	return err == nil && subtle.ConstantTimeCompare(got, want) == 1
}

func validHash(stored string) bool {
	p := strings.Split(stored, ":")
	return len(p) == 4 && p[0] == "pbkdf2-sha256"
}

type Auth struct {
	hash     string
	mu       sync.Mutex
	sessions map[string]time.Time // token → expiry
	fails    int
	lockTill time.Time
}

func NewAuth(hash string) *Auth { return &Auth{hash: hash, sessions: map[string]time.Time{}} }

func (a *Auth) valid(r *http.Request) bool {
	c, err := r.Cookie(cookieName)
	if err != nil {
		return false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	exp, ok := a.sessions[c.Value]
	if ok && time.Now().After(exp) {
		delete(a.sessions, c.Value)
		ok = false
	}
	return ok
}

// sameOrigin rejects cross-site POSTs: a custom header (forces a CORS preflight we never answer) plus the Origin.
func sameOrigin(r *http.Request) error {
	if r.Header.Get("X-Orrery") != "1" {
		return errors.New("missing X-Orrery header")
	}
	if o := r.Header.Get("Origin"); o != "" {
		u, err := url.Parse(o)
		if err != nil || u.Host != r.Host {
			return errors.New("cross-origin request refused")
		}
	}
	return nil
}

// clientIP: the address NPM forwards, else the direct peer.
func clientIP(r *http.Request) string {
	if ip := strings.TrimSpace(strings.Split(r.Header.Get("X-Forwarded-For"), ",")[0]); ip != "" {
		return ip
	}
	if ip := r.Header.Get("X-Real-IP"); ip != "" {
		return ip
	}
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	return host
}

func (a *Auth) login(w http.ResponseWriter, r *http.Request) {
	if err := sameOrigin(r); err != nil {
		http.Error(w, err.Error(), http.StatusForbidden)
		return
	}
	var body struct{ Password string }
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&body) != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	a.mu.Lock()
	if time.Now().Before(a.lockTill) {
		wait := time.Until(a.lockTill).Round(time.Second)
		a.mu.Unlock()
		http.Error(w, fmt.Sprintf("too many attempts: wait %s", wait), http.StatusTooManyRequests)
		return
	}
	a.mu.Unlock()
	ok := checkPassword(a.hash, body.Password) // slow on purpose (PBKDF2), outside the lock
	a.mu.Lock()
	defer a.mu.Unlock()
	if !ok {
		a.fails++
		if a.fails >= 5 {
			a.fails, a.lockTill = 0, time.Now().Add(time.Minute)
		}
		http.Error(w, "wrong password", http.StatusUnauthorized)
		return
	}
	a.fails = 0
	tok := make([]byte, 32)
	rand.Read(tok)
	t := b64.EncodeToString(tok)
	a.sessions[t] = time.Now().Add(sessionTTL)
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: t, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode,
		Secure: r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https", MaxAge: int(sessionTTL.Seconds())})
	w.WriteHeader(http.StatusNoContent)
}

func (a *Auth) logout(w http.ResponseWriter, r *http.Request) {
	if err := sameOrigin(r); err != nil {
		http.Error(w, err.Error(), http.StatusForbidden)
		return
	}
	if c, err := r.Cookie(cookieName); err == nil {
		a.mu.Lock()
		delete(a.sessions, c.Value)
		a.mu.Unlock()
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: "", Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: -1})
	w.WriteHeader(http.StatusNoContent)
}

// require wraps a handler so it only runs for a logged-in session.
func (a *Auth) require(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !a.valid(r) {
			http.Error(w, "login required", http.StatusUnauthorized)
			return
		}
		h(w, r)
	}
}
