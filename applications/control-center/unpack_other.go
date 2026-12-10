//go:build !windows

package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

// exFAT can't keep executable bits or symlinks, so macOS/Linux apps stay on the stick as the publisher's
// archive or AppImage and are prepared here, in a private folder in the host's temp dir (RAM on Debian Live).
// Nothing is written to the stick. See Apps/README.md "Why archives".

// privateDir returns $TMPDIR/nomad-<uid>, refusing it unless it is a real folder owned by us with mode 0700,
// so another user on the host can't plant files that would be run.
func privateDir() (string, error) {
	base := filepath.Join(os.TempDir(), fmt.Sprintf("nomad-%d", os.Getuid()))
	if err := os.Mkdir(base, 0o700); err != nil && !os.IsExist(err) {
		return "", err
	}
	fi, err := os.Lstat(base)
	if err != nil {
		return "", err
	}
	st, ok := fi.Sys().(*syscall.Stat_t)
	if !fi.IsDir() || fi.Mode().Perm() != 0o700 || !ok || int(st.Uid) != os.Getuid() {
		return "", fmt.Errorf("%s is not a private folder owned by you; refusing to use it", base)
	}
	return base, nil
}

// Unpack extracts a .tar.gz/.tar.xz once per boot and returns the folder. The archive is verified first;
// a stamp holding its SHA-256 makes later launches instant.
func Unpack(archive, sha string) (string, error) {
	base, err := privateDir()
	if err != nil {
		return "", err
	}
	if len(sha) < 12 {
		return "", fmt.Errorf("no checksum in apps.json for %s, refusing to unpack", filepath.Base(archive))
	}
	dest := filepath.Join(base, strings.ToLower(sha[:12]))
	stamp := filepath.Join(dest, ".nomad-sha256")
	if b, err := os.ReadFile(stamp); err == nil && strings.EqualFold(strings.TrimSpace(string(b)), sha) {
		return dest, nil
	}
	if err := VerifyHash(archive, sha); err != nil {
		return "", err
	}
	os.RemoveAll(dest) // a half-finished earlier unpack
	if err := os.Mkdir(dest, 0o700); err != nil {
		return "", err
	}
	if out, err := exec.Command("tar", "-xf", archive, "-C", dest).CombinedOutput(); err != nil {
		return "", fmt.Errorf("unpacking %s: %v\n%s", filepath.Base(archive), err, out)
	}
	return dest, os.WriteFile(stamp, []byte(sha), 0o600)
}

// prepareAppImage copies an AppImage into the private folder, hashing while copying, so the file that runs
// is the file that was verified. A copy from an earlier launch is reused if it still matches.
func prepareAppImage(src, sha string) (exe string, env []string, err error) {
	base, err := privateDir()
	if err != nil {
		return "", nil, err
	}
	exe = filepath.Join(base, filepath.Base(src))
	if VerifyHash(exe, sha) != nil {
		if err := copyVerified(src, exe, sha); err != nil {
			os.Remove(exe)
			return "", nil, err
		}
	}
	if !hasFUSE2() { // Debian Live ships without FUSE 2; the AppImage runtime can extract itself instead
		env = []string{"APPIMAGE_EXTRACT_AND_RUN=1"}
	}
	return exe, env, nil
}

func copyVerified(src, dst, sha string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o700)
	if err != nil {
		return err
	}
	h := sha256.New()
	_, err = io.Copy(out, io.TeeReader(in, h))
	if cerr := out.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return err
	}
	if got := hex.EncodeToString(h.Sum(nil)); !strings.EqualFold(got, sha) {
		return fmt.Errorf("checksum mismatch for %s\nexpected %s\ngot      %s", filepath.Base(src), sha, got)
	}
	return nil
}

func hasFUSE2() bool {
	for _, p := range []string{"/lib/*/libfuse.so.2*", "/usr/lib/*/libfuse.so.2*", "/usr/lib/libfuse.so.2*", "/lib64/libfuse.so.2*", "/usr/lib64/libfuse.so.2*"} {
		if m, _ := filepath.Glob(p); len(m) > 0 {
			return true
		}
	}
	return false
}
