# PROJECT STATUS — Orrery OS

_Last updated: 2026-12-06_

## Current phase
**Phase 0 — Discovery: complete.** Waiting for owner approval of the architecture and the open design decisions
before Phase 1.

## Rules confirmed by owner (2026-12-06)
- **Version:** this is **V1**. Releases count in binary: V1, V10, V11, V100, V101 …
- **Host code:** every machine stamps its own code in panel headers. `0xL13` = laptop, 13-inch screen. Other
  machines get their own code (proposed scheme `0x<form><size>`, see palette study §05).
- **Platforms added:** iOS, iPadOS and watchOS. watchOS allows no third-party faces, so the plan is an Orrery watch
  app plus complications.
- **Server today:** Proxmox → Debian VM → Portainer → AdGuard Home, Dozzle, Nginx Proxy Manager, ntfy, all on
  custom local URLs.

## Completed
- Visual palette study (A/B/C × every surface) → `docs/design-system/previews/palette-study-v1.html`,
  published at https://claude.ai/artifact/DG6jPoX5nL6L2D4bHhEGfo
- Repository inventory and survey of related work → `docs/discovery/inventory.md`
- Reference analysis of REF-001 (orreryOS desktop) → `docs/design-system/reference-catalog.md`
- Architecture + directory structure proposal → `docs/architecture/proposal.md`
- Phased roadmap → `docs/roadmap/roadmap.md`
- Analysis of the orrery-rice Linux config bundle (REF-002): exact palette, panel grammar, defects R1–R10
  → reference catalog + inventory §1.1

## In progress
— (blocked on approval)

## Decided
- Palettes: A default, B and C optional, on every device. Type: mono default, mono + Inter optional. (proposal §6)

## Awaiting owner decision
1. Host-code scheme: size for single-screen devices, index for multi-monitor/headless, VMID for VMs. Real codes
   for the Windows PC, Mac(s), iPhone, iPad, Watch.
2. Approval of the structure and decisions D1–D7 (incl. `git init` and importing the NOMAD Control Center).

## Inputs needed from owner
- ~~Linux dotfiles~~ received. Still missing: fastfetch config, Plank launchers, dock icon theme name, SDDM theme
- Additional reference images (apps, file manager, homepage, server dashboard, icons)
- Home-server inventory (Proxmox nodes, VMs/LXCs, Docker hosts, services, existing monitoring)

## Known issues / risks
- Repo not under version control.
- orrery-rice fails on a fresh install (R1 aborts the deploy; R2/R3 fail rice-status). See inventory §1.1.
- Conky and Plank only run through X11/XWayland; the Hyprland session has no corner panels yet.
- Only one reference image; directions for apps, file manager and server UI are extrapolated.

## Next priorities (after approval)
1. `git init` + structure + tokens + generator (Phase 1)
2. NOMAD Control Center switched to generated tokens (validation that tokens work)
3. `@orrery/ui` + style guide + homepage v1 (Phase 2)

## Architectural decisions
Proposed D1–D7 in `docs/architecture/proposal.md` §5. None accepted yet.
