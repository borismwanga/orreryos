//go:build !windows

package main

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func sha(t *testing.T, path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	s := sha256.Sum256(b)
	return hex.EncodeToString(s[:])
}

func TestUnpackAndPrepare(t *testing.T) {
	t.Setenv("TMPDIR", t.TempDir())
	src := t.TempDir()
	os.MkdirAll(filepath.Join(src, "app"), 0o755)
	os.WriteFile(filepath.Join(src, "app", "run"), []byte("#!/bin/sh\n"), 0o755)
	os.Symlink("run", filepath.Join(src, "app", "link")) // the reason archives aren't unpacked on exFAT
	archive := filepath.Join(t.TempDir(), "app.tar.gz")
	if out, err := exec.Command("tar", "-czf", archive, "-C", src, "app").CombinedOutput(); err != nil {
		t.Fatalf("tar: %v %s", err, out)
	}
	sum := sha(t, archive)

	if _, err := Unpack(archive, "0000000000000000000000000000000000000000000000000000000000000000"); err == nil {
		t.Fatal("Unpack accepted a wrong checksum")
	}
	exe, _, err := Prepare(archive, &Target{SHA256: sum, Entry: "app/run"})
	if err != nil {
		t.Fatal(err)
	}
	if fi, err := os.Stat(exe); err != nil || fi.Mode()&0o100 == 0 {
		t.Fatalf("entry not executable after unpack: %v", err)
	}
	if l, err := os.Readlink(filepath.Join(filepath.Dir(exe), "link")); err != nil || l != "run" {
		t.Fatalf("symlink lost: %v", err)
	}
	if _, _, err := Prepare(archive, &Target{SHA256: sum, Entry: "../../etc/passwd"}); err == nil {
		t.Fatal("entry outside the unpacked folder was accepted")
	}

	img := filepath.Join(src, "Tool.AppImage")
	os.WriteFile(img, []byte("not really an AppImage"), 0o644)
	exe, _, err = Prepare(img, &Target{SHA256: sha(t, img)})
	if err != nil {
		t.Fatal(err)
	}
	if fi, _ := os.Stat(exe); fi == nil || fi.Mode().Perm() != 0o700 || filepath.Dir(exe) == src {
		t.Fatalf("AppImage not copied to the private folder as executable: %s", exe)
	}
	if _, _, err := Prepare(img, &Target{SHA256: sum}); err == nil {
		t.Fatal("AppImage with a wrong checksum was accepted")
	}
}
