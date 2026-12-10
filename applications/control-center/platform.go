package main

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
)

// CurrentPlatform returns the manifest platform key, e.g. "windows-x64", "macos-arm64".
func CurrentPlatform() string {
	arch := runtime.GOARCH
	if arch == "amd64" {
		arch = "x64"
	}
	osName := runtime.GOOS
	if osName == "darwin" {
		osName = "macos"
	}
	return osName + "-" + arch
}

func isRoot(dir string) bool {
	_, err := os.Stat(filepath.Join(dir, "Config", "nomad.json"))
	return err == nil
}

// FindRoot locates the NOMAD volume. It never trusts a fixed drive letter or mount point:
// macOS may run the app from a translocated copy, so walking up from the executable is
// only the first attempt, followed by a scan of mounted volumes.
func FindRoot() (string, error) {
	if r := os.Getenv("NOMAD_ROOT"); r != "" && isRoot(r) {
		return r, nil
	}
	if exe, err := os.Executable(); err == nil {
		if exe, err = filepath.EvalSymlinks(exe); err == nil {
			for dir := filepath.Dir(exe); ; dir = filepath.Dir(dir) {
				if isRoot(dir) {
					return dir, nil
				}
				if filepath.Dir(dir) == dir {
					break
				}
			}
		}
	}
	for _, c := range volumeCandidates() {
		if isRoot(c) {
			return c, nil
		}
	}
	return "", errors.New("NOMAD volume not found (no Config/nomad.json on any mounted volume)")
}

func volumeCandidates() []string {
	var out []string
	switch runtime.GOOS {
	case "windows":
		for c := 'D'; c <= 'Z'; c++ {
			out = append(out, string(c)+`:\`)
		}
	case "darwin":
		out, _ = filepath.Glob("/Volumes/*")
	default:
		for _, pat := range []string{"/media/*/*", "/run/media/*/*", "/media/*", "/mnt/*"} {
			m, _ := filepath.Glob(pat)
			out = append(out, m...)
		}
	}
	return out
}

// VaultStatus reports whether the encrypted container exists. It cannot tell whether
// the vault is mounted; that needs per-OS VeraCrypt detection (later stage).
func VaultStatus(root string) string {
	if _, err := os.Stat(filepath.Join(root, "PERSONAL", "04_ENCRYPTED", "PERSONAL_VAULT.hc")); err != nil {
		return "VAULT: NOT CREATED"
	}
	return "VAULT: CONTAINER PRESENT · DISMOUNT BEFORE EJECT"
}
