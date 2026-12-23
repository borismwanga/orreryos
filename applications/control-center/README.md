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

## Orrery tokens
Colours come from `orrery_tokens.go`, generated from `design-system/tokens/orrery.tokens.json`
(run `node design-system/build/build.mjs` from the repo root; never edit the generated file).
Pick a palette at launch with `ORRERY_PALETTE=a|b|c`: `a` strict mono (default), `b` blue, `c` mono + blue signal.

Moving to the tokens changed palette A slightly compared with the 2026-11 builds. The old values had been
sampled from a screenshot; the tokens use the exact values from the Linux configs:

| Role | Before | Now (A) |
|---|---|---|
| line | `#2E2E2E` | `#2A2A2A` |
| accent (nav marker `›`, focus) | khaki `#ADAF8C` | white `#FFFFFF` |
| cool (offline / loopback readouts) | steel `#97A1A2` | white `#FFFFFF` (`ok` token) |
| danger | `#D06A5E` | `#FF5555` |
| selection highlight | white at 5% | white at 9% |

In this repo, build into `bin\` (git-ignored) instead of the stick root:
`go build -ldflags "-H=windowsgui -s -w" -o bin\NOMAD-ControlCenter.exe .`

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
- [x] orreryOS visual language (Orrery tokens, palettes A/B/C, OpenMono Nerd embedded, `// NAME.0x001` panels; V1.1, 2026-12-23)
- [x] Media library (`Media/`) with preview panel; audio/video play through the verified VLC
- [ ] Launch test of each app from the UI
- [x] Linux x86-64 build (WSL Ubuntu 24.04, 2026-11-16): `NOMAD-ControlCenter-linux-x64`, runs under WSLg; apps
      from AppImages / tar archives are prepared in a private temp folder (`unpack_other.go`, tested)
- [ ] Linux build tested in Debian Live on real hardware (the key risk test)
- [ ] Linux arm64 build
- [ ] macOS build (Gatekeeper / App Translocation test)
- [ ] Real vault mount detection, system info panel
