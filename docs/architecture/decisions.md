# Architecture Decisions

Accepted 2026-12-10 by the owner. Proposals and context: `proposal.md`.

| # | Decision | Status |
|---|---|---|
| D1 | Monorepo `orreryos/` on GitHub (`borismwanga/orreryos`, branch `master`). Generated outputs are committed so platforms install without Node. | Done |
| D2 | Tokens in one JSON file (`design-system/tokens/orrery.tokens.json`); zero-dependency generator `design-system/build/build.mjs` with a `--check` mode. | Done |
| D3 | NOMAD Control Center lives in `applications/control-center/` (imported from backup `2026-11-16_1554`) and reads generated Go tokens. | Done |
| D4 | Linux: the V1 rice lives in `platforms/linux/`; configs are templates in `src/`, rendered per palette into `dist/`. Defects R1–R10 and the Wayland widget layer come in Phase 4a. | Templates done |
| D5 | Web: React + Vite + plain CSS on `dist/tokens.css`; no Next.js, Tailwind or shadcn. | Phase 2 |
| D6 | Server backend in Go; read-only credentials; secrets only in git-ignored `.env` files. | Phase 4b |
| D7 | Engine: Blender Freestyle → SVG → Python restyle → SVGO. | Phase 3 |
| D8 | All three palettes ship on every device: A (strict mono) default, B and C optional. Type: mono default, mono + Inter optional. | Done in tokens |
| D9 | Host code per machine: screen size for single built-in screen, index otherwise, Proxmox VMID for VMs. | Accepted |
| D10 | Versions count in binary: V1, V10, V11, V100 … Each is a design overhaul; small updates are decimals: V1.1, V10.1, V10.2 … (owner, 2026-12-23). | Accepted |
| D11 | Apple platforms: design first; scope limited to what Apple allows (widgets, fonts in widgets, icons, lock-screen clock style, complications, watch app). | Accepted |
| D12 | Logo: the ARM mark (study option 04). Masters and exports in `assets/brand/`, built by `assets/brand/build.mjs`. | Done |
| D13 | Palettes show on passive surfaces: the `accent` token also marks "live / you are here" (clock, Earth in the orbit, prompt `▸`, cursor, fastfetch `›`). Palette A output is unchanged (its accent is white). | Done |
| D14 | Every platform gets a guided setup: check requirements (never install third-party software silently, say how), then ask host code, palette, layout, wallpaper and terminal options; every answer also works as a flag. | Done: Windows, Linux, macOS |
| D15 | Icons are 2D line glyphs drawn in code (`assets/icons/glyphs.mjs`), not engine output; the engine is for illustrations from 3D models. Each glyph has one accent "signal" element. | Done |
| D16 | Phase 8 (integration & polish) ships as **V1.1**, not V10: it changes no design. V10 stays for the next redesign. Light mode joins V1.1 (owner, 2026-12-23; D19). | Accepted 2026-12-23 |
| D17 | Shared settings live on SOL (`/opt/orrery/settings/settings.json`): default palette and type, location, units, bookmarks. Home serves them to the network (`GET /api/settings`), Control edits them behind the login (`PUT`, audited). Each machine keeps only its host code and an optional palette override. | Server done |
| D18 | **Orrery Health**: a private health dashboard (vitals, sleep, activity, workout plan, diet routine) as a separate stack on jupiter, `health.sol.lan`, behind a login, reusing the `server/control` patterns (Go, no third-party packages, sources polled about every 15 min). Data from the Fitbit Air through the Google Health API v4 (OAuth 2.0, read-only scopes), plans from a local `plan.json`. Never shown on Orrery Home. OAuth client, tokens, `plan.json` and health history are git-ignored; only examples with fake data are committed. A missing day is "no data", not 0, and stays out of averages. | Proposed |
| D19 | **Light mode** (V1.1): each palette A, B, C gets a light version on "instrument paper" with the same roles (`palette.<id>.light` in the tokens), plus light warn/danger and stronger orbit opacities. Every text role is ≥ 4.5:1. It **follows each device's own light/dark setting**; a machine can force one (`data-mode` on the web, a setup flag on the desktops). The build writes `palette-<id>-light` next to each `palette-<id>`. | Accepted 2026-12-23; tokens, build, web, Windows, macOS done; Linux built (to test on 0xL13); icons, Ariel, phone widgets done |
| D20 | **V10 direction**: black and white base with five accent families (SIGNAL, MESA, BELTER, TESSERACT, PULSE), dark / light / auto, a monospace to choose (Martian, Space, Geist, Azeret, Plex or OpenMono), more 3D wireframe marks, HOME with a 3D centrepiece (orrery, Earth + Moon, starship, Saturn, comet or station) and an open Ariel line, Ariel's Rehoboam-style call, Health with a heart or a body, iPhone / iPad / Watch screens; a TERMINAL design for the terminal window; HOME's design also serves the web Home and Control, and NOMAD. Everything in `docs/v10/` (spec and mockup source). | Proposed 2026-12-23; build later |
