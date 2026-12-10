#!/usr/bin/env bash
# NOMAD: build the Linux x86-64 Control Center (run in WSL Ubuntu on the Windows PC, or on any Ubuntu/Debian).
# One-time setup (as root):
#   apt-get install build-essential pkg-config libgl1-mesa-dev xorg-dev libwayland-dev libxkbcommon-dev wayland-protocols
#   + Go from https://go.dev/dl (verify its SHA-256) unpacked to /usr/local/go
# WSL doesn't mount USB sticks by itself:  sudo mkdir -p /mnt/e && sudo mount -t drvfs E: /mnt/e
# Usage:  bash /mnt/e/Scripts/ControlCenter/tools/build-linux.sh
# Offline (no internet in WSL): GOPROXY=file:///mnt/c/Users/<you>/go/pkg/mod/cache/download GOSUMDB=off bash …
set -euo pipefail
export PATH=/usr/local/go/bin:$PATH
src="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
root="$(cd "$src/../.." && pwd)"
work="$HOME/nomad-cc"   # build on the Linux disk: much faster than building on exFAT
rm -rf "$work"; mkdir -p "$work"
cp -r "$src"/. "$work"/
cd "$work"
go vet .
NOMAD_ROOT="$root" go test .
CGO_ENABLED=1 go build -ldflags "-s -w" -o NOMAD-ControlCenter-linux-x64 .
cp NOMAD-ControlCenter-linux-x64 "$root/"
echo "built $root/NOMAD-ControlCenter-linux-x64"
