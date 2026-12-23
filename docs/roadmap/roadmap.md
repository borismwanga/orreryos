# Roadmap — Orrery OS (V1, V1.1 released 2026-12-23)

Each phase ends with something that runs and can be seen. Every platform ships a guided setup like
`platforms/windows/Install Orrery.cmd` (D14).
**Order (owner-agreed 2026-12-10):** Windows first, because development happens on the Windows PC and every
result can be tested there. Then the web pieces, the engine, and the remaining platforms.

## Phase 0 — Discovery ✅ 2026-12-06
Inventory, reference catalog, architecture proposal, palette study.

## Phase 1 — Identity & tokens (finishing)
- ✅ Structure, tokens (3 palettes × 2 type modes), zero-dep generator with `--check`.
- ✅ Linux rice and NOMAD Control Center read generated tokens.
- ✅ Written conventions → `docs/design-system/conventions.md`.
- ✅ Logo: ARM (04) → `assets/brand/`.
- ⏳ Visual check of NOMAD on the stick; palettes B/C on the Debian laptop.

## Phase 2 — Windows 11 (`platforms/windows/`) · tested on 0xD01 — first pass installed 2026-12-10
Done: Terminal (all profiles), Starship, fastfetch at launch, Rainmeter panels, moving orrery, palette grounds,
lock screen, icon pack, Windows colours, admin extras (drive icons, sharp sign-in), guided setup +
installer/uninstaller. **Phase complete on 0xD01, 2026-12-12** — pending the owner's visual review.
Hardware: main 2560×1440 + two portrait 1080×1920 screens.
1. Windows Terminal colour schemes A/B/C + profile defaults (font, padding, no acrylic).
2. Starship prompt (shared config with Linux) for PowerShell; PowerShell 7 optional.
3. fastfetch config (shared with Linux, fixes the missing stage 10).
4. Rainmeter skins: PROCS, SYS, CHRONO, ORBIT, NET, using the same panel grammar; layout for the 3-monitor setup.
5. Wallpapers (flat ground + optional orrery) at 2560×1440 and 1080×1920.
6. `install.ps1`: user-level only, reversible, `-Palette a|b|c`.
**Done when:** a fresh install on this PC matches the Linux desktop's look in all three palettes.

## Phase 3 — Orrery Web homepage (`web/`) — v1 built 2026-12-12
Done: `@orrery/ui` (Panel, KV, Rule, StatusDot, Bar, Orrery with real positions, useNow), homepage with chrono +
Open-Meteo weather, command bar (shortcuts by name/number, engine prefixes, /commands, import/export), 16 shortcuts
seeded from SOL's gethomepage, SOL reachability probes, notes; works as a new-tab extension and as a SOL container.
Open: living style guide page, screenshot tests, owner review.
1. `@orrery/ui` components on `dist/tokens.css`: Panel, Rule, KV, Table, Bar, StatusDot, Orrery, Chrono, CommandBar, Tabs, Modal, Toast.
2. Living style guide (also the screenshot-test baseline).
3. Homepage v1: chrono, command bar, shortcuts, weather (Open-Meteo, no key), settings import/export, palette/type switch.
**Done when:** it's the new-tab page in your browsers, at 1440p, on the portrait screens and on a phone.

## Phase 4 — Orrery Home + Orrery Control (`server/control` + `web/apps/control`) ✅ 2026-12-13
One Go service, two stacks on jupiter. **Home** (`home.sol.lan`, replaces gethomepage): public status board, no
login, the server sends names, up/down and load only. **Control** (`control.sol.lan`): full dashboard behind a login,
actions on VMs, containers, Git stacks and Earth, with confirmations and an ntfy audit. Sources: inventory file,
probes, Proxmox, Portainer, ntfy, AdGuard, Uptime Kuma, windows_exporter.
Open for the next version: Earth's Wake-on-LAN (see PROJECT_STATUS known issues); AdGuard and Kuma credentials.

## Phase 5 — Orrery Engine (`engine/`) ✅ 2026-12-15
Blender 5.1 headless + Line Art (no add-ons) → projected 2D lines → Node styler (no packages): presets hidden-line,
silhouette, wireframe, blueprint × palettes A/B/C, draw-on SVG. Scenes: orrery (real positions), mark (ARM logo in
3D), probe, earth, sol. Exports: illustrations, icons (3D mark = iOS home-screen icon of the web pages), 3D wallpapers
(desktop, portrait, iPhone), Debian Plymouth boot splash (untested on a real boot), `<EngineDraw/>` on the web.

## Phase 6 — Debian (`platforms/linux/`) ✅ 2026-12-15
Tested on 0xL13 over SSH. Guided `setup.sh` with backup and uninstall (R1–R10 fixed), host code at install, cached
weather, ORBIT panel with real positions, Plasma colours + icons + 1 px window frame per palette, auto-hiding dock,
lock screen, splash after login; `setup-system.sh` (sudo): SDDM login theme and Plymouth boot splash.
Hyprland/Waybar kept out of V1 (`--hyprland`).

## Phase 7 — Apple designs, then builds
macOS (terminal, Starship, Übersicht widgets, wallpapers, icons) · iOS / iPadOS (widgets, wallpapers, tinted icons,
lock-screen clock style) · watchOS (Orrery watch app + complications).

## Phase 8 — Integration & polish → V1.1 (released 2026-12-23; Orrery Health continues after it)
Shared settings on SOL (D17: palette, type, location, units, bookmarks; host code stays per machine), read by every
surface; installers asking the same questions; performance; accessibility (text contrast ≥ 4.5:1, reduced motion);
release **V1.1** (D16: V10 is the next redesign).

### Orrery Health (planned, D18 proposed — not started)
A private health dashboard with the Orrery panel grammar, tokens and palettes A/B/C: **vitals** (resting heart
rate, HRV, SpO2, breathing rate), **sleep** (time asleep, stages), **activity** (steps, calories, active zone
minutes, exercises), the **workout plan** (the week, ticked off when a matching exercise is recorded) and the
**diet routine** (the meal plan, compared with the meals logged in Google Health). Data from the Fitbit Air through
the Google Health API v4 (OAuth 2.0, read-only scopes; not the old Fitbit Web API, shut down in November 2026);
plans from a local `plan.json`.
1. Owner: Google Cloud project with the Google Health API, a Desktop OAuth client, the app "In production";
   access checked with Google's `ghealth` CLI (https://github.com/Google-Health-API/google-health-cli).
2. Server: a separate stack on jupiter, `health.sol.lan`, behind a login, reusing the `server/control` patterns
   (Go, no third-party packages, polled sources about every 15 min: data only arrives after the band syncs to
   the phone). Never on Orrery Home.
3. Secrets and data git-ignored (OAuth client file, tokens, `plan.json`, history); only example files with fake
   data are committed.
4. Page: VITALS · SLEEP · ACTIVITY · WORKOUT · DIET panels. OFF / STALE / NO.SIGNAL as elsewhere; a missing day
   is "no data", never 0, and stays out of averages.
**Done when:** `health.sol.lan` shows today's vitals, last night's sleep and this week's plan ticked off from real
Fitbit Air data, behind a login; a missing day shows as no data; nothing health-related is on Home or in git.
