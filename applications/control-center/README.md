# NOMAD // CONTROL CENTER (prototype)

The device's home screen: shows the app catalogue for the current platform, launches verified apps,
and links documentation, vault status and security reminders.

Stack: **Go + Fyne**, with a single codebase for Windows, macOS and Linux (x64 and ARM64).

| File | Purpose |
|---|---|
| `main.go` | UI: categories, app rows, docs and security panel, status bar |
| `theme.go` | NOMAD theme: black, off-white, amber accent, monospace, square corners |
| `manifest.go` | Loads `Config/apps.json` |
| `platform.go` | Platform key, NOMAD volume discovery, vault status |
| `launch.go` | Path confinement to `Apps/`, SHA-256 check, per-OS launching |
| `tools/gen-manifest.ps1` | Regenerates `Config/apps.json` (with hashes) after apps change |

## Design rules
- **Offline:** no network code, no telemetry.
- **No writes to the stick** while running. Fyne keeps its own small settings folder on the host.
- **`apps.json` is untrusted** (it is on a removable stick). The app only launches files inside
  `Apps/` whose SHA-256 matches the manifest. Limitation: this does not catch someone who edits
  both the program and the manifest. Signing the manifest is a later step.
- **Finds the stick by `Config/nomad.json`**, never by drive letter or mount path.

## Build (Windows, prototype)
Requirements on the build PC: Go 1.23+ and a 64-bit GCC (MinGW-w64), because Fyne uses cgo.

```
cd <NOMAD>\Scripts\ControlCenter
go mod tidy
go build -ldflags "-H=windowsgui -s -w" -o ..\..\NOMAD-ControlCenter.exe .
```

Keep Go's build cache on the PC (the default location), not on the stick.

## Status
- [x] Manifest format + generator (19 apps, 31 targets, all hashed)
- [x] First Windows build: Go 1.27.4, Fyne 2.8.2, `NOMAD-ControlCenter.exe` 23.8 MB (2026-11-15). Finds the root, loads the manifest and renders the theme.
- [x] orreryOS visual language (palette sampled from orreryOS, JetBrains Mono embedded, `// NAME.0x001` panels)
- [x] Media library (`Media/`) with preview panel; audio/video play through the verified VLC
- [ ] Launch test of each app from the UI
- [x] Linux x86-64 build (WSL Ubuntu 24.04, 2026-11-16): `NOMAD-ControlCenter-linux-x64`, runs under WSLg; apps
      from AppImages / tar archives are prepared in a private temp folder (`unpack_other.go`, tested)
- [ ] Linux build tested in Debian Live on real hardware (the key risk test)
- [ ] Linux arm64 build
- [ ] macOS build (Gatekeeper / App Translocation test)
- [ ] Real vault mount detection, system info panel
