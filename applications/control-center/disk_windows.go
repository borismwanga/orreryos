//go:build windows

package main

import "golang.org/x/sys/windows"

// Probing drive letters must not pop "no disk in drive" dialogs for empty card readers.
func init() { windows.SetErrorMode(windows.SEM_FAILCRITICALERRORS | windows.SEM_NOOPENFILEERRORBOX) }

func volumeInfo(path string) (VolInfo, error) {
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return VolInfo{}, err
	}
	var avail, total, free uint64
	if err := windows.GetDiskFreeSpaceEx(p, &avail, &total, &free); err != nil {
		return VolInfo{}, err
	}
	name := make([]uint16, windows.MAX_PATH+1)
	fs := make([]uint16, windows.MAX_PATH+1)
	_ = windows.GetVolumeInformation(p, &name[0], uint32(len(name)), nil, nil, nil, &fs[0], uint32(len(fs)))
	return VolInfo{Label: windows.UTF16ToString(name), FS: windows.UTF16ToString(fs), Total: total, Free: free}, nil
}
