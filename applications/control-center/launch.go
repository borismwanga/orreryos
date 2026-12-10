package main

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

// ResolveTarget turns a manifest path into an absolute path and refuses anything outside Apps/.
// apps.json lives on a removable stick, so it is treated as untrusted input.
func ResolveTarget(root, rel string) (string, error) {
	appsDir := filepath.Join(root, "Apps")
	full := filepath.Join(root, filepath.FromSlash(rel))
	r, err := filepath.Rel(appsDir, full)
	if err != nil || r == ".." || strings.HasPrefix(r, ".."+string(filepath.Separator)) || filepath.IsAbs(r) {
		return "", fmt.Errorf("refused: %s is outside Apps/", rel)
	}
	if _, err := os.Stat(full); err != nil {
		return "", fmt.Errorf("missing: %s", rel)
	}
	return full, nil
}

// VerifyHash detects a swapped or corrupted program file before it is run.
func VerifyHash(path, want string) error {
	if want == "" {
		return errors.New("no checksum in apps.json, refusing to launch")
	}
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return err
	}
	if got := hex.EncodeToString(h.Sum(nil)); !strings.EqualFold(got, want) {
		return fmt.Errorf("checksum mismatch for %s\nexpected %s\ngot      %s\nThe file was changed since apps.json was generated.", filepath.Base(path), want, got)
	}
	return nil
}

// Prepare verifies a target and returns the program to run. On Linux, AppImages are copied and tar
// archives unpacked into a private temp folder first (unpack_other.go); everywhere else the file runs in place.
func Prepare(path string, t *Target) (exe string, env []string, err error) {
	if runtime.GOOS == "linux" {
		if strings.HasSuffix(path, ".AppImage") {
			return prepareAppImage(path, t.SHA256)
		}
		if t.Entry != "" {
			dir, err := Unpack(path, t.SHA256)
			if err != nil {
				return "", nil, err
			}
			exe = filepath.Join(dir, filepath.FromSlash(t.Entry))
			if r, err := filepath.Rel(dir, exe); err != nil || r == ".." || strings.HasPrefix(r, ".."+string(filepath.Separator)) {
				return "", nil, fmt.Errorf("refused: entry %s is outside the unpacked folder", t.Entry)
			}
			return exe, nil, nil
		}
	}
	return path, nil, VerifyHash(path, t.SHA256)
}

// Launch starts a verified target. env is added to the host environment; args are passed only to
// directly-run programs (e.g. a file for VLC).
func Launch(path, kind string, env []string, args ...string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", path) // dmg mounts, .app opens
	default:
		if kind == "package" && runtime.GOOS == "linux" {
			cmd = exec.Command("xdg-open", path)
		} else {
			cmd = exec.Command(path, args...)
		}
	}
	cmd.Dir = filepath.Dir(path)
	if len(env) > 0 {
		cmd.Env = append(os.Environ(), env...)
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait() // reap the child; the launcher does not track it
	return nil
}

// OpenDocument opens a file with the host's default application.
func OpenDocument(path string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("explorer.exe", path)
	case "darwin":
		cmd = exec.Command("open", path)
	default:
		cmd = exec.Command("xdg-open", path)
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}
