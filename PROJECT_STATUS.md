# PROJECT STATUS — Orrery OS V1

_Last updated: 2026-12-12_

## Current phase
**Phase 4 — Orrery Control: deployed on SOL** (Proxmox, Portainer, ntfy, inventory, probes live; AdGuard + Uptime Kuma sources built, need credentials). Phases 1–3 done.

## Rules (owner-confirmed)
- **Version:** V1. Releases count in binary: V1, V10, V11, V100 …
- **Palettes:** A strict mono (default), B blue, C mono + signal — all three on every device. Type: mono default, mono + Inter optional.
- **Host code per machine:** `0xL13` laptop 13" · `0xT11` · `0xP61` · `0xW46` · `0xD01` Windows PC (multi-monitor) · `0xS01` Proxmox host · `0xV100` Debian VM · `0xU01` NOMAD.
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

## In progress / next
1. Owner's visual review of Windows (Terminal tab icon, icons after sign-out, lock/sign-in screen).
2. Owner tries the homepage as new tab (load `web/apps/homepage/dist` unpacked) and/or as a SOL stack.
3. Orrery Control: owner adds an AdGuard login and an Uptime Kuma API key to the stack, then Pull and redeploy.
4. Later (Linux phase): moving orrery, new grounds and accent markers on the laptop; R1–R10.

## Inputs needed from owner
- Still missing from the rice: fastfetch config, Plank launchers, dock icon theme name, SDDM theme.
- More reference images (apps, file manager, homepage, server dashboard, icons), if any.
- ~~Real local URLs~~ found in SOL's gethomepage (`*.sol.lan`). For Orrery Control: read-only API tokens (Proxmox PVEAuditor, Portainer).

## Known issues / risks
- orrery-rice fails on a fresh install (R1 aborts the deploy; R2/R3 fail rice-status). See inventory §1.1.
- Host code `0xL13` is still hard-coded in the Linux templates (R7); becomes a deploy-time value in Phase 4a.
- Conky and Plank only run through X11/XWayland; the Hyprland session has no corner panels yet.
- Repo is **public**: never commit server credentials (`.env` is git-ignored). The REF-001 screenshot shows your Wi-Fi SSID and city.
