# Roadmap

Each phase ends with something that runs and can be seen. Order follows the brief: Linux desktop and browser homepage first.

## Phase 0 — Discovery ✅ (2026-12-06)
Inventory, reference catalog, architecture proposal, this roadmap. → `docs/discovery`, `docs/design-system`, `docs/architecture`.

## Phase 1 — Identity & tokens (in progress since 2026-12-10)
Done: steps 1–3 and 6 (structure, tokens with 3 palettes × 2 type modes, generator, Linux rice + NOMAD on tokens).
Open: step 4 (written conventions), step 5 (logo), visual check of NOMAD and of palettes B/C on Linux.
1. `git init`, create the approved structure, move `example/` → `references/desktop/REF-001-orreryos-desktop.png`.
2. `orrery.tokens.json` (colour, type scale, spacing grid, rule lengths, motion durations, z-layers).
3. Token generator → CSS, TS, Go, Conky Lua, kitty, KDE `.colors`, Windows Terminal, Starship.
4. Written conventions: panel grammar, key naming (`CPU.LOAD`), units, time notation, host IDs, states (`NO.SIGNAL`, `STALE`, `FAULT`).
5. Logo mark derived from the orrery widget.
6. Import orrery-rice → `platforms/linux/`; its colours and host ID come from generated files.
**Done when:** NOMAD Control Center and orrery-rice both build from the generated tokens and look identical; style guide page renders all tokens.

## Phase 2 — Web foundation (`@orrery/ui` + homepage)
1. Components: Panel, Header, Rule, KV/Readout, Table, Progress, StatusDot, Orrery (real ephemeris), Clock/Chrono, Command bar, Tabs, Modal, Tooltip, Toast.
2. Living style guide (also the visual regression baseline, Playwright screenshots).
3. **Orrery Web homepage v1:** chrono, search/command bar, shortcuts, bookmarks, orrery, optional weather (Open-Meteo, no key), settings import/export.
**Done when:** set as the new-tab page in Zen/Brave and used daily, at both 1080p and on a phone.

## Phase 3 — Orrery Engine v1
1. Headless Blender script: model → Freestyle SVG (visible silhouette/crease/border + hidden lines as a separate layer).
2. Restyle pass + SVGO; presets: wireframe, hidden-line, silhouette, blueprint; ortho + isometric cameras.
3. 3 test models (CC0 satellite, planet sphere with graticule, a workstation/computer).
4. Draw-on and scan animations in `@orrery/ui`.
**Done when:** one command regenerates all illustrations deterministically; the satellite appears on the homepage with a draw-on.

## Phase 4 — Platform experiences
- **4a Linux:** orrery-rice (already imported and token-driven in Phase 1) gets defects R1–R10 fixed, so `rice-status` is all-OK on a fresh Debian 13 VM. Then add: KDE colour scheme, SDDM, Plymouth boot animation (engine-rendered), icon set, fastfetch, real-ephemeris orbit. Decide on Quickshell for native Wayland panels.
- **4b Orrery Control:** Go API (Proxmox, Docker, probes) + dashboard. Starts read-only.
- **4c Windows:** Terminal + Starship + Rainmeter corner panels + icons + wallpapers + `install.ps1`.
- **4d macOS:** terminal themes, Starship, Übersicht widgets, wallpapers.

## Phase 5 — Integration
Shared settings file (host ID, location, units, bookmarks) read by all surfaces; homepage ↔ Control links; one-command theme rebuild.

## Phase 6 — Polish
Performance budgets, accessibility (contrast ≥ 4.5:1 for text, reduced motion), installers, docs, release tags.
