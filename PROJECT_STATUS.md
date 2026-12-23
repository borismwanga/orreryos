# PROJECT STATUS — Orrery OS V1.1

_Last updated: 2026-12-23_

## Current phase
**V1.1 released 2026-12-23** (Phase 8, integration & polish; `CHANGELOG.md`, tag `v1.1`). Phases 1–7 done (Apple
except the watch app). Still open after V1.1: the Linux run on 0xL13 (light mode tested only in simulation) and
**Orrery Health** (D18, proposed; waiting for the owner's inputs below), which continues after V1.1.

## Rules (owner-confirmed)
- **Version:** V1.1 (2026-12-23). Releases count in binary: V1, V10, V11, V100 …, each a redesign; small updates are V1.1, V10.1 … (D10, D16).
- **Palettes:** A strict mono (default), B blue, C mono + signal — all three on every device. Type: mono default, mono + Inter optional.
- **Host code per machine:** `0xL13` laptop 13" · `0xT11` · `0xP61` · `0xW46` · `0xD01` Windows PC (multi-monitor) · `0xM13` Mac (Uranus) · `0xS01` Proxmox host · `0xV100` Debian VM · `0xU01` NOMAD.
- **Platforms:** Linux, macOS, Windows 11, browser homepage, server homepage, iOS, iPadOS, watchOS (design first, build later; only what Apple lets us control).
- **Server today:** Proxmox → Debian VM → Portainer → AdGuard Home, Dozzle, Nginx Proxy Manager, ntfy (custom local URLs).

All decisions: `docs/architecture/decisions.md`.

## Completed
- Phase 0 discovery: inventory, reference catalog, architecture proposal, roadmap.
- Palette study, all surfaces × A/B/C → `docs/design-system/previews/palette-study-v1.html`
  (https://claude.ai/artifact/DG6jPoX5nL6L2D4bHhEGfo).
- Repo restructured: `references/`, `platforms/linux/`, `applications/control-center/`, `design-system/`.
- `design-system/tokens/orrery.tokens.json`: 3 palettes, 2 type modes, state, ANSI, orbit, sizes, space, motion.
- `design-system/build/build.mjs`: generates CSS, JSON, Go, and 3 Linux config trees; `--check` detects stale output.
- Linux rice templated. Palette A output matches V1 byte-for-byte in 28 of 31 files; 3 files carry 4 intended
  snaps to the shared scale (Waybar text/red, kitty inactive tab, Hyprland inactive border).
- Deploy picks a palette: `ORRERY_PALETTE=a|b|c bash platforms/linux/orrery-deploy.sh`.
- NOMAD Control Center reads generated tokens (`ORRERY_PALETTE`). `gofmt` and `go vet` clean, `go test` passes,
  Windows build OK (25.8 MB).

- Component conventions → `docs/design-system/conventions.md`.
- Logo study, six marks → `docs/design-system/previews/logo-study-v1.html` (https://claude.ai/artifact/Fs9UQwWvnFCGJJHwsUVZy7).
- Logo chosen: **ARM** (04). SVG masters, PNGs for all palettes, app tiles and `favicon.ico` → `assets/brand/`.
- Build order agreed: Windows → browser homepage → Orrery Control → Engine → Debian → Apple (see roadmap).

- **Phase 2 Windows (first pass), installed on 0xD01:** Rainmeter PROCS/SYS/CHRONO/ORBIT with live data, Windows
  Terminal profile + schemes A/B/C, Starship + fastfetch (configs shared with Linux), flat wallpaper,
  `install.ps1` (palette, layout main|sides, host code) and `uninstall.ps1`. See `platforms/windows/README.md`.
- Linux deploy now installs fastfetch (fixes R3).

- **Phase 2 Windows complete (0xD01, 2026-12-12):** guided setup (`Install Orrery.cmd`), Rainmeter panels + moving
  orrery, all Terminal profiles themed + fastfetch at launch, palette grounds (A black, B dark blue, C charcoal),
  lock screen with real planet positions, 26-glyph icon pack, Windows colours, admin extras, full uninstall.

- **Phase 4 Home + Control (SOL, 2026-12-13):** one Go service, two stacks.
  - **Home** (`home.sol.lan`, replaces gethomepage): public status board, no login. The server sends it names,
    up/down and load only (`public.go`).
  - **Control** (`control.sol.lan`): full dashboard behind a login. Actions on VMs (Proxmox), containers and Git
    stacks (Portainer), and Earth (sleep · restart · shutdown over a restricted SSH key); confirmations, ntfy audit.
  - Sources: inventory file, probes, Proxmox, Portainer, ntfy, AdGuard, Uptime Kuma, windows_exporter (Earth).
  - Earth is a planet (`machines` in the inventory). **Sleep works** end to end.

- **Apple design pass (2026-12-13, approved):** 35 mobile app icons × A/B/C, wallpapers for iPhone / iPad / Watch,
  layout references (`docs/design-system/previews/mobile/`). README rebuilt with an image per derivation.
- **Phase 5 Engine (2026-12-15):** Blender headless + Line Art → SVG in 4 presets × 3 palettes + draw-on. Scenes
  orrery, mark, probe, earth, sol. Illustrations, icons (iOS home-screen icon of the web pages), 3D wallpapers,
  Plymouth boot splash (to test on the laptop), EngineDraw on Control's login and loading screens.
- **Phase 6 Linux (2026-12-15):** guided setup / uninstall tested on 0xL13 (palette A daily, B and C tested), frames,
  dock auto-hide, Orrery icons, SDDM, Plymouth, splash after login. Windows got the same 1 px frames (`frames.ps1`).
- **Wallpapers on every desktop (2026-12-15):** flat · orrery (2D) · engine (3D orrery) · mark (3D ARM logo, new) on
  Windows (one image per screen) and Linux; a moving orrery on both: Rainmeter Backdrop on Windows, a Plasma
  wallpaper plugin on Linux. `-Moving` / `--moving` makes the chosen wallpaper itself move: engine → the 3D orrery
  with the planets drawn live through the engine camera's projection (`engine/wallpapers.mjs --moving`; Rainmeter
  skin `Moving3D` + Lua, Plasma plugin engine mode); orrery/flat → the 2D orrery. With it the ORBIT panel is left
  out (`-KeepOrbit` / `--keep-orbit` keeps it). Installed and running on 0xD01 (no script errors, ~7 % of one core);
  the Plasma paint code checked in a browser harness; **Linux plugin not yet tested on 0xL13** (laptop offline).
  Linux: tested on 0xL13 — moves at 10 fps on AC (~1 % of a core in plasmashell, ~1–3 % in KWin), stands still on
  battery (0 %). (Earlier figures of 70–180 % in commit messages were a measuring error, ticks × 10 instead of ÷ 10.)
  Still to do: the mark (3D logo) turning, from the boot splash's turntable frames.

- **Phase 7 Apple, started (2026-12-15):** iPhone / iPad widgets in Scriptable (`platforms/apple/scriptable`):
  home small/medium/large and lock-screen circular/rectangular/inline; SOL from Orrery Home's public snapshot
  (NO SIGNAL away from home); previewed on the PC with live SOL data. Not yet on a phone.
- **macOS (2026-12-15):** `platforms/macos/setup.sh` (guided, uninstall) installed on 0xM13 (MacBook M1, macOS 27):
  kitty, Starship, fastfetch, Übersicht PROCS/SYS/CHRONO/ORBIT, Dock auto-hide, highlight, engine wallpaper. Panels
  not yet seen by the owner. The Intel Mac was dropped (Homebrew builds from source there).
  Then: kitty default terminal (duti) and in the Dock, opens centred; Orrery folder icons; moving wallpaper
  (engine 3D) as an Übersicht layer, ~3 % of a core. Awaiting the owner's look (screenshot).

## In progress / next
Phase 7 (Apple) is built except the watch; Phase 8 (Integration & polish → V1.1) is in progress.

Loose ends, on the devices (owner):
1. ~~Re-run the setups~~ done on Earth, 0xL13 and 0xM13 (2026-12-23).
2. Look and confirm: the Mac's folder icons; the iPhone / iPad Scriptable widgets (not installed yet).
3. Screenshots for the README: Earth's desktop, the Mac's desktop.
4. Orrery Control: an AdGuard login and an Uptime Kuma API key in the stack (also gives Ariel's monitor a place).
   In Kuma: an HTTP monitor for Ariel (`http://192.168.1.46:8740/health`).

Still to build:
5. ~~`mark` as a moving wallpaper~~ built (`engine/turntable.mjs`, 48 frames per palette) and tested on all three:
   Earth (Rainmeter `MarkTurn`, ~13 % of a core), 0xL13 (Plasma, ~7 %, frames scaled once with ImageMagick),
   0xM13 (Übersicht, ~9 % with the ORBIT panel; still on battery). Each machine is back on its moving engine.
   On the Mac the ORBIT panel and the 2D moving orrery now compute positions (5 / 10 fps) instead of CSS animation.
6. Apple Watch: complications need a watch app (Xcode on the Mac); the watch face stays a Photos face for now.
7. Next version: fix Earth's Wake-on-LAN (see Known issues).

Phase 8 — Integration & polish (V1.1):
- ~~Shared settings on SOL (D17)~~ steps 1–2 done: served by Home, edited in Control; read by the CHRONO panels on
  Windows, Linux and macOS (weather place and units, 12/24 h with AM/PM), the homepage (also shared bookmarks and
  the palette fallback), the phone widgets (palette) and the guided setups (default palette). Deployed on Earth
  and 0xM13; 0xL13 picks it up at its next setup run.
- ~~Step 3, installers~~ done: the same questions in the same order on every platform (host code, palette,
  wallpaper, moving, then the platform's own yes/no), the same summary before applying (README → Install).
  Guided macOS run checked (dry run); Linux to check when 0xL13 is back. Next: light mode (below), step 4
  accessibility, step 5 performance, then V1.1.
- **Typeface: OpenMono Nerd** (owner, 2026-12-23) replaces JetBrains Mono everywhere (SIL OFL 1.1, v1.002 from
  github.com/anomalyco/openmono). The Nerd build because every symbol Orrery uses is one cell wide there (plain
  OpenMono draws 17 of them, ▸ → — … ●, two cells wide); full fonts installed per user by every setup, a subset
  (~70 KB woff2) for the web, the Control Center and the image builders. ♪ isn't in the font (Control Center: ∿).
- **Light mode** (D19, approved 2026-12-23: "instrument paper", follows each device's light/dark setting; a machine
  can fix one). Preview `docs/design-system/previews/light-mode-v1.1.png`.
  - ~~Stage 1~~ tokens (`palette.<id>.light`, light warn/danger, orbit opacities), `palette-<id>-light` build
    outputs, Terminal "Orrery A/B/C Light", web follows `prefers-color-scheme` (homepage checked both ways).
  - Stage 2, Windows: light wallpapers, lock screens and turntable frames (`<palette>-light` in every image
    builder); `install.ps1 -Mode auto|dark|light` (setup asks it after the palette); the Rainmeter skin
    `Orrery\Mode` runs `orrery-mode.ps1` when Windows' app mode changes (palette, wallpapers, lock screen, refresh);
    Terminal scheme pair + theme "system"; window frames repaint on the change; new terminals pick the light
    starship/fastfetch. `-Colors` no longer forces dark mode unless `-Mode dark`.
  - Stage 3: macOS `setup.sh --mode` (asked after the palette): widget sets per mode in `~/.config/orrery/mode/`,
    `orrery-mode.sh` run by the invisible Übersicht widget `orrery/mode.jsx` (every 3 s, does nothing unless the
    appearance changed): widgets, wallpaper, highlight colour; kitty `dark-/light-theme.auto.conf` (kitty's colours
    now in `theme.conf`); light starship/fastfetch in new shells. Tested on 0xM13 (forced light, back to dark in 8 s).
    Linux `setup.sh --mode`: colour schemes Orrery X and Orrery X Light; `orrery-mode --watch` (autostart) listens to
    the portal's color-scheme and swaps conky, Plank, Aurorae, wallpaper (colour, image or the moving plugin, which
    restarts plasmashell) and lock screen; kitty auto themes; zsh light prompt. Tested in WSL with stand-ins for the
    KDE tools (install, switch, uninstall); to test on 0xL13 when it's back.
  - ~~Icons~~: light icon sets (`assets/icons/{ico,png}/<palette>-light`, Linux `Orrery-X-Light` themes) and the
    mode scripts switch them: Windows folders, desktop icons, Explorer's sidebar and pins (tested on Earth; the
    admin-only drive icons stay dark); Linux icon theme (WSL test); macOS folder icons (tested from a terminal).
    On macOS, Desktop/Documents/Downloads are protected: Übersicht (the watcher) needs the owner's one-time "Allow"
    for folder icons to follow automatically; until then they stay as set and the rest still switches (10 s guard).
  - ~~Stage 4~~: Ariel (its own repo, 1abe321): tokens with the light blocks, OpenMono replaces JetBrains Mono, the
    theme colour and 3D Uranus follow the system; deployed on 0xM13. Phone widgets: every colour a Color.dynamic
    pair (iOS switches them); the orrery drawn white and tinted with the dynamic orbit colour (Scriptable can't
    tell a widget its appearance), Earth ringed instead of the accent; previews per palette in both appearances.
    Phone wallpapers: `assets/wallpapers/mobile/orrery-<palette>-light-*` (set by hand, as before).
- ~~**NOMAD** (`0xU01`)~~ done 2026-12-23: the Control Center rebuilt with the Orrery tokens and OpenMono (Windows:
  Go 1.27.4 + gcc 16.2; Linux x64 in WSL; vet and tests pass), put on the stick with its source, the stick's
  CHANGELOG and DEVELOPER_GUIDE updated, and a new backup snapshot `NOMAD-Backup\2026-12-23_1913` taken with
  `Scripts\nomad-backup.ps1` (verified against the stick). Still the owner's: a look at it on the stick.
- **Orrery Health** (D18, proposed, documentation only): a private health dashboard in the Orrery style
  (`health.sol.lan`, behind a login): vitals, sleep, activity, the weekly workout plan and the diet routine, from
  the Fitbit Air through the Google Health API v4, plans from a local `plan.json`. Waiting for the inputs below.
  See the roadmap, Phase 8.
- Installers: one entry point per OS, the same questions everywhere.
- ~~Accessibility (V1.1 step 4)~~ done 2026-12-23: the token build checks every palette, dark and light (text roles
  ≥ 4.5:1 on bg and surface, state dots ≥ 3:1, text on the accent ≥ 4.5:1) and stops on a failure. Fixed to pass:
  muted A #666666→#7D7D7D, B #56636F→#79838D, C #858585 (with C's link #8A8A8A and header #929292 one step up);
  placeholders use muted (faint is for inactive things). Reduced motion: the web pages and Ariel (prefers-reduced-
  motion), Windows (Animation effects off → Motion.inc: the moving skins drawn once; Rainmeter 11.4 % → 4.2 % of a
  core on Earth), macOS (Reduce Motion pauses the moving wallpaper), Linux (animation speed Instant pauses it).
- ~~Performance pass (V1.1 step 5)~~ done 2026-12-23, measured: the moving orrery was the cost (the panels together
  ~4 % of a core). Now 5 fps on all three desktops (smooth at 1 year = 4 min; the turning mark keeps ~6 fps), the
  time-lapse clock follows the frame rate, the caption is set only when its date changes. Earth (2560x1440):
  Rainmeter 16–19 % → 10–13 % of one core; 0xM13: Übersicht + WebKit 12.4 % → 9.7 %. Still or on battery: ~4 %.

## Next: V10 (planned, not started)
Direction agreed 2026-12-23 (D20, proposed): `docs/v10/README.md` and the mockup source in `docs/v10/mockup/`
(live: https://claude.ai/artifact/4HyRWEQrB4VRLeQet84qRL). To choose before building: the typeface, the accent
family, the HOME centrepiece.

## Inputs needed from owner
- The device checks and screenshots above.
- Kuma API key and AdGuard login for Orrery Control (Portainer stack variables, never committed).
- Orrery Health (never paste tokens or secrets in the chat; they stay in git-ignored files on jupiter). Step by
  step: `server/health/README.md`; example files with made-up data in `server/health/examples/`:
  - a Google Cloud project with the Google Health API enabled, and a Desktop OAuth client;
  - the OAuth app set to "In production" (in Testing, the login expires after 7 days);
  - `ghealth` tested with the Fitbit Air data;
  - the goal, training days, equipment and foods to avoid (for `plan.json`).

## Known issues / risks
- **Earth doesn't wake from the network (deferred to the next version).** Found so far (2026-12-12):
  - Control sends the magic packet (`done` on ntfy). A packet sent straight from jupiter's shell doesn't wake
    Earth either, so it is not the container or Orrery's code.
  - jupiter's neighbour entry for Earth is `PERMANENT`; Earth sleeps in real S3; Windows has the Realtek NIC
    wake-armed with Wake on Magic Packet on; driver 1125.26.50.2025. Every wake so far came from USB.
  - Still to check: BIOS (Settings → Platform Power: Wake on LAN / Resume by PCI-E Device enabled, ErP disabled);
    the NIC's sleep link (`WOL & Shutdown Link Speed: Not Speed Down`, Green Ethernet and Power Saving Mode off);
    whether Earth's port lights stay on while asleep; whether the router keeps a 10 Mbps link.
- Earth's sleep needed a fix on Earth's side: sshd ends every process of the session when it closes, so
  `power.ps1` now starts the scheduled task `\Orrery\Orrery sleep` (sol repo, `nodes/earth`).
- ~~orrery-rice fails on a fresh install~~ fixed in Phase 6 (setup.sh; R1–R10 all closed).
- ~~Host code hard-coded in the Linux templates (R7)~~: set at install since Phase 6.
- Conky and Plank run on X11 (Plasma); Hyprland is not part of V1.
- Repo is **public**: never commit server credentials (`.env` is git-ignored). The REF-001 screenshot shows your Wi-Fi SSID and city.
