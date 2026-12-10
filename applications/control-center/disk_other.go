//go:build !windows

package main

import (
	"path/filepath"
	"syscall"
)

// volumeInfo on Linux/macOS: the mount point's name stands in for the volume label
// (e.g. /media/user/Ventoy). Filesystem type detection is left for the Linux stage.
func volumeInfo(path string) (VolInfo, error) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(path, &st); err != nil {
		return VolInfo{}, err
	}
	bs := uint64(st.Bsize)
	return VolInfo{Label: filepath.Base(path), FS: "—", Total: uint64(st.Blocks) * bs, Free: uint64(st.Bavail) * bs}, nil
}
