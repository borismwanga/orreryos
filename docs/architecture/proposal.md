# Architecture Proposal

Status: **PROPOSED — awaiting owner approval** · 2026-12-06

## 1. Principles
1. **Tokens are the only shared code.** Platforms differ (QML/Conky, Fyne, React, Rainmeter); what they share is
   one token file plus written conventions, compiled into each platform's native format.
2. **Build on what runs.** The Linux desktop already works on Plasma + Conky + Plank + kitty, and the NOMAD Control
   Center already ships the identity. Theme and extend these; don't replace them.
3. **Real data or nothing.** Every readout names its source. A widget without a working source shows `NO.SIGNAL`, never a sample value.
4. **Small dependency surface.** No Style Dictionary, no shadcn, no Tailwind requirement. Plain CSS custom
   properties are enough for the web.

## 2. Proposed directory structure
```
orreryos/
├── README.md · PROJECT_STATUS.md
├── docs/            vision/ architecture/ (incl. decisions/ ADRs) design-system/ discovery/ roadmap/
├── references/      desktop/ applications/ server/ illustrations/ linux-dotfiles/   ← REF-xxx images + configs
├── design-system/
│   ├── tokens/orrery.tokens.json        ← single source of truth (W3C design-tokens format)
│   ├── build/                           ← ~150-line Node script, zero deps → writes dist/
│   ├── dist/                            ← GENERATED: css, ts, go, conky.lua, kitty.conf, KDE .colors,
│   │                                       Windows Terminal json, starship.toml, rainmeter .inc, svg-style
│   ├── fonts/                           ← JetBrains Mono (+ sans if chosen), OFL licences
│   └── guide/                           ← living style guide (static HTML, built from the web package)
├── web/                                 ← pnpm workspace
│   ├── packages/ui/                     ← @orrery/ui: Panel, Readout, KV, Rule, Orrery, Progress … (React + CSS)
│   ├── apps/homepage/                   ← Orrery Web (static Vite build, works from file:// or a tiny server)
│   └── apps/control/                    ← Orrery Control frontend
├── server/control-api/                  ← Go service: Proxmox/Docker/metrics adapters, REST + WebSocket, Dockerfile
├── engine/                              ← Orrery Engine (Python + Blender headless)
│   ├── render/        blender_freestyle.py (runs inside Blender)
│   ├── svg/           restyle.py, layer/class tagging, svgo.config.js
│   ├── animate/       stroke-draw / scan helpers consumed by @orrery/ui
│   └── presets/       wireframe.toml, hidden-line.toml, blueprint.toml …
├── assets/          models/ (source .blend/.glb) · illustrations/ · icons/ · wallpapers/ (GENERATED, committed)
├── platforms/
│   ├── linux/       conky/ kitty/ plank/ kde/ (color scheme, Aurorae, Kvantum) sddm/ plymouth/ install.sh
│   ├── windows/     terminal/ powershell/ rainmeter/ icons/ install.ps1
│   └── macos/       terminal/ ubersicht/ icons/ install.sh
└── applications/
    └── control-center/                  ← the NOMAD Control Center, imported here (see decision D3)
```

## 3. Per-platform technology choices

| Platform | Recommendation | Why / alternatives |
|---|---|---|
| **Design tokens** | JSON (W3C DTCG) → custom Node generator | Style Dictionary does the same but adds a dependency and config for ~10 small output formats. |
| **Linux desktop** | Import the existing **orrery-rice** as `platforms/linux/` and keep its stage model, `orrery-deploy.sh` and `rice-status`. Generate its colour values and host ID from tokens, then fix defects R1–R10. Then add the missing layers: KDE colour scheme, SDDM, Plymouth, icon set, fastfetch. | Writing a new shell is months of work. The rice already runs two sessions: Plasma/X11 (Conky + Plank) and Hyprland/Wayland (Waybar). **Risk:** Conky and Plank only run through X11/XWayland. The four panels are the identity, so they should eventually exist natively on Wayland. Options: **Quickshell** (QML, runs on both Hyprland and KWin) or Plasma plasmoids (Plasma only). Recommendation: Quickshell, decided in Phase 4a. |
| **Browser homepage** | **Vite + React + TypeScript**, static output, plain CSS with tokens. Settings in `localStorage` plus an import/export JSON file. | Next.js brings a server and routing a start page doesn't need. Vanilla TS would be lighter, but then the server dashboard couldn't share its components. |
| **Server dashboard** | Frontend: same React UI package. Backend: **Go** service (single binary, Docker image). | Go matches the Control Center skills you already use. The backend holds all credentials; the browser never sees a Proxmox token. |
| **Server data sources** | Proxmox VE API (API token, **PVEAuditor** read-only role) · Docker via read-only socket proxy · optional Prometheus/node-exporter · HTTP/TCP probes for service availability. | Pushes changes to the browser over WebSocket; polls the sources on fixed intervals. |
| **Orrery Engine** | **Blender 5.1 headless** (`blender -b -P`) + Freestyle with the bundled **Freestyle SVG Exporter** → Python restyle pass (stroke widths, visible/hidden layers, CSS classes) → **SVGO**. | Freestyle gives true hidden-line and silhouette edges with per-edge-type selection. OpenCV edge detection only sees pixels and returns raster edges, so it's a fallback at most. |
| **Animation** | CSS + SVG (`stroke-dasharray` draw-on, transform rotation from pre-rendered angle frames), honouring `prefers-reduced-motion`. | No GSAP or Framer needed for line-drawing effects. |
| **Windows 11** | Windows Terminal scheme, **Starship** prompt (one config shared with macOS/Linux), **Rainmeter** skins for the corner panels, icon pack (.ico) + wallpapers, Control Center as companion app. | All supported, all user-level; no system file patching. |
| **macOS** | Terminal/iTerm2/kitty themes, Starship, **Übersicht** widgets (HTML, so they can reuse `@orrery/ui` CSS), wallpapers, app icon overrides via Finder (documented, optional). | Respects SIP; nothing replaces system components. |
| **Wallpapers** | Generated by the engine + SVG composer, rasterised to 1080p / 1440p / 4K / 5K / phone. | One source per wallpaper, all resolutions reproducible. |

## 4. Data flow
```
orrery.tokens.json ──build──► css · ts · go · lua · conf · json · toml · .colors · .inc
                                 │      │     │     │
              web/@orrery/ui ◄───┘      │     │     └─► platforms/linux (conky, kitty, kde)
     applications/control-center ◄──────┘     └──────► conky.lua / rainmeter / windows terminal
assets/models/*.blend ──engine──► assets/illustrations/*.svg ──► ui, wallpapers, boot splash, icons
server/control-api ──REST/WS──► web/apps/control
```

## 5. Proposed decisions (to become ADRs once approved)
- **D1** Monorepo `orreryos/` under git; generated artefacts in `dist/` and `assets/` are committed so platforms
  install without a Node toolchain.
- **D2** Tokens in DTCG JSON; custom generator; no runtime theming library.
- **D3** Bring the NOMAD Control Center under `applications/control-center/` (copied from the newest backup,
  `2026-11-16_1554`), switch its `theme.go` to the generated Go tokens. The NOMAD stick keeps its own build/release flow.
- **D4** Linux: import orrery-rice as `platforms/linux/`, drive it from tokens, fix R1–R10. Decide the native
  Wayland widget layer (Quickshell recommended) as a separate step in Phase 4a.
- **D5** Web: React + Vite + plain CSS; no Next.js, no Tailwind, no shadcn.
- **D6** Server backend in Go; read-only credentials; secrets in `.env` outside git, documented in `server/README.md`.
- **D7** Engine: Blender Freestyle → SVG → Python restyle → SVGO; presets as TOML.

## 6. Decided by owner (2026-12-06)
- **All three palettes ship on every device.** A (strict mono) is the default; B (blue) and C (mono + signal) are
  optional themes. Type: mono is the default, mono + Inter is optional.
  → Tokens get two mode axes: `palette: a | b | c` and `type: mono | sans`. Each generator writes every mode
  (e.g. three kitty themes, three Conky colour files, three Windows Terminal schemes). Each platform gets one
  switch, e.g. `orrery-theme b sans`, that swaps them in place.
- **Host codes are per machine.** Screen size doesn't work for multi-monitor PCs. Proposal (awaiting confirmation):
  size for devices with one built-in screen (L13, T11, P61, W46), index for everything else (D01, S01, U01),
  Proxmox VMID for VMs (V100).
- **Apple:** design first, build later. Scope is only what Apple lets us control: wallpaper, widgets, custom fonts
  inside widgets, tinted icons, lock-screen clock colour/style, watch complications, plus an Orrery watch app.

## 6b. Original options (kept for history)
1. **Accent colour and ground tone.** The rice configs confirm the reference is **strictly achromatic**: every
   UI colour is a neutral grey, and even terminal ANSI colours are mapped to grey. The only hues are a warning
   amber and danger red. (The khaki/steel seen earlier were screenshot artefacts.) The brief proposes cool
   blue-grey neutrals with a `#7DABCA` accent. Options:
   - **A. Strict monochrome:** neutral greys only. Hue only for state: warning amber, danger red, maybe an
     "ok/live" tone. Interactivity is shown through brightness (`#AAA` → `#FFF`) and inverted cells.
   - **B. Brief palette:** blue-tinted neutrals, `#7DABCA` as the interactive/selection accent.
   - **C. Monochrome + signal accent:** neutral greys as A, plus one desaturated blue (≈ `#7DABCA`) used *only*
     where a desktop has nothing comparable: focus rings, text-input caret, selected item in the web/server UIs.
   - Recommendation: **A as the core identity**, with C's blue as an optional theme variant. Your desktop
     already makes a convincing case for A, and the existing NOMAD build fits it.
2. **Typography.** Reference = JetBrains Mono only (confirmed in every config). Brief = mono + refined sans. Recommendation: **JetBrains Mono for
   all telemetry, labels and panels** (matches the reference and NOMAD), plus **Inter only for long-form reading**
   (settings descriptions, docs, notifications with sentences). Alternative: mono-only everywhere.
3. **Host-ID convention** (`// SYS.0xL13`): adopt as a system-wide rule with one ID per machine?
