# Discovery — Inventory of Existing Work

Phase 0 · 2026-12-06 · read-only investigation, nothing was moved or modified.

## 1. Inside `orreryos/`

| Path | What it is |
|---|---|
| `example/jtooyiosg8ph1.png` | 1920×1080 screenshot of the live orreryOS Linux desktop (192 KB). Now `references/desktop/REF-001-linux-desktop-0xL13.png`. |
| `example/orrery-rice-20261030-…/orrery-rice-20261030/` | **The Linux desktop itself** ("orrery-rice"): Conky ×4, kitty, Plank, Starship, KWin rules, Polonium, plus a Hyprland/Waybar session, `orrery-deploy.sh` and the `rice-status` health check. Added 2026-12-06. Now `platforms/linux/`. |

The repository is not under version control yet (`git` not initialised).

### 1.1 orrery-rice: state and defects found
Works on the author's machine (REF-001 proves it). Problems on a **fresh** install:

| # | Problem | Effect |
|---|---|---|
> **All fixed in Phase 6 (2026-12-15)** by `platforms/linux/setup.sh`, the templates and `orrery-weather`; tested on 0xL13.

| R1 | Deploy copies `polonium/` into `~/.local/share/kwin/scripts/` without creating that folder. | `cp` fails and `set -e` aborts the deploy at the last step. |
| R2 | Deploy never sets the Plank gsettings `theme=Orrery` / `hide-mode=dodge-maximized`, nor any dock launchers. | `rice-status` stages 06 and 11 report FAIL. |
| R3 | fastfetch config isn't in the bundle, but `rice-status` checks it. | Stage 10 always FAILs. |
| R4 | `rice-status` stage 14 reads `/sys/class/power_supply/BAT0` directly (deploy rewrites `BAT0` elsewhere, but not here). | Wrong/empty battery on machines with `BAT1`. |
| R5 | Wallpaper step uses `dconf`/`gsettings` GNOME keys, which have no effect on Plasma. | Wallpaper must be set by hand. |
| R6 | Colours are hard-coded in ~10 files (`#666666` alone 17 times); two different danger reds. | Every palette change is manual and drifts. |
| R7 | Host ID `0xL13` hard-coded in 5 places. | Wrong label on any other machine. |
| R8 | Weather runs 5 separate `curl` calls to wttr.in every 30 min. | 5 requests, values can disagree; no offline state. |
| R9 | Stale comments ("own_window_type='override'") contradict the actual `normal` setting. | Confusing for maintenance. |
| R10 | Dock icon theme and Plank launchers aren't in the bundle. | The dock in REF-001 can't be rebuilt from the bundle alone. |

## 2. Related work outside the repo

### 2.1 POLARIS / NOMAD Control Center — the most relevant prior work
Location: `~/Documents/NOMAD-Backup/<date>/` (three dated rebuild kits; **`2026-11-16_1554` is the newest**,
the device was renamed POLARIS → NOMAD in it).

- **What:** home-screen app for a bootable USB "personal computing unit": app launcher with SHA-256-verified
  launching, media library, offline llama.cpp assistant, docs reader, disk readouts.
- **Stack:** Go 1.27 + **Fyne 2.8** (cgo/OpenGL), one codebase for Windows / Linux / macOS. Built binaries:
  `POLARIS-ControlCenter.exe` (Windows, 25.8 MB), `NOMAD-ControlCenter-linux-x64` (tested under WSLg).
- **Already implements the orreryOS visual language** (`theme.go`, `fui.go`, `nav.go`):
  - palette *sampled from the orreryOS screenshot*. Its khaki/steel accents are anti-aliasing artefacts that
    aren't in the rice configs (see reference catalog §2),
  - embedded **JetBrains Mono** (Regular + Bold, OFL) as the only typeface,
  - panel grammar helpers: `sectionHeader("SYS", "QUALIFIER")` → `// SYS.0x001 — QUALIFIER` + short rule,
    `kv()` key/value rows, `caption()` footers, `› 01 BROWSER   03` index rows,
  - square corners everywhere, no list dividers, red reserved for danger.
- **Design rules worth keeping:** offline by default, untrusted manifest, never write to removable media,
  find resources by marker file not by path.
- **Reuse verdict:** this is a working, shipped implementation of the Orrery identity on the Fyne toolkit.
  It should become the first *consumer* of the shared design tokens (its hard-coded `color.NRGBA` values get
  generated from `design-system/tokens`), not be rewritten.

### 2.2 Other repos in `~/Documents/Git`
| Repo | Stack | Relevance |
|---|---|---|
| `polaris-core` | Next.js 15, Tailwind 3, raw Three.js, Framer Motion | Particle sphere + "brutalist telemetry overlay". Useful prior art for 3D-in-browser; its look differs (more effect-heavy). |
| `yOS` | Next.js 15, Tailwind 4 | Personal site. Not related to the identity. |
| `skyindex` | Next.js 16, Firebase, Stripe | SaaS product. Not related. |

### 2.3 Home server
Only signal found on this PC: `~/Downloads/proxmox-ve_9.3-1.iso`. No inventory, configs or API details of the
server were found — **needed from the owner** (see §4).

## 3. Toolchain available on this PC (Windows 11)
| Tool | Version | Use |
|---|---|---|
| Blender | 5.1 (`C:\Program Files\Blender Foundation`, not on PATH) | Orrery Engine (Freestyle SVG, headless Python) |
| Node.js | 22.21 | web builds, SVGO, token generator |
| Go | 1.27.4 | Control Center, server backend |
| Python | 3.14.4 (no Pillow installed) | engine post-processing |

## 4. Missing inputs (cannot be found on this machine)
1. ~~Linux desktop configs~~ — received (orrery-rice bundle). Still missing from it: fastfetch config, Plank
   launchers (`~/.config/plank/dock1/launchers/`), the dock icon theme name, SDDM theme.
2. **More reference images.** Only one exists. Mockups for apps, file manager, browser homepage, server dashboard
   and illustrations would each get their own section in the reference catalog.
3. **Home-server inventory:** Proxmox node(s), VMs/LXCs, Docker hosts, services and their URLs, whether
   Prometheus / node-exporter / Uptime Kuma or similar already run.

## 5. Missing architectural foundations
- No version control.
- No single source of truth for design tokens (palette currently lives as Go literals in one app).
- No component conventions written down (the panel grammar exists only as Go code).
- No asset pipeline; no 3D models; no generated illustrations.
- No browser homepage or server-dashboard code at all.
