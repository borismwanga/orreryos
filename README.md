<p align="center"><img src="assets/brand/png/tile-a-256.png" width="96" alt="Orrery OS mark"></p>

# ORRERY OS — V1

One identity across every screen: desktops, the browser, the home server and Apple devices. The look comes from
spacecraft computers, engineering workstations and astronomical instruments. **Precision · clarity · consistency ·
functionality.** Nothing on a panel is invented: live data, or a clear OFF / STALE / NO.SIGNAL.

**Status:** Phases 1–6 done (identity, Windows, web, Home + Control, Engine, Debian). Next: Apple builds. See
[`PROJECT_STATUS.md`](PROJECT_STATUS.md) and the [roadmap](docs/roadmap/roadmap.md).

## Three palettes, everywhere

Every surface ships all three. **A** is the default; the accent marks what is live or where you are (the caret,
the focused field, the bar fill, Earth on the orrery).

![Palettes A, B and C](docs/images/palettes.png)

## Machines

Each machine has a host code that appears in its panel headers (`// SYS.0xD01`). Screen size for devices with one
built-in screen, an index otherwise, the Proxmox VM id for VMs.

| Code | Machine | What it is | Orrery |
|---|---|---|---|
| `0xD01` | **Earth** | Main PC: Windows 11, Ryzen 7 7800X3D, RTX 5070, three screens | Windows desktop, installed · a planet in Home and Control |
| `0xL13` | Laptop 13" | Debian 13, KDE Plasma | Linux desktop (orrery-rice) |
| `0xS01` | **sol** | Proxmox host, the sun of the system | Data source for Home and Control |
| `0xV100` | **jupiter** | Debian VM, Docker: Portainer, AdGuard, NPM, Kuma, Dozzle, ntfy, Diun | Runs Orrery Home and Orrery Control |
| `0xV101` | **mercury** | Windows 11 VM, remote desktop | A planet in Home and Control |
| `0xU01` | NOMAD | USB stick with the NOMAD Control Center | Control Center reads the Orrery tokens |
| `0xP61` · `0xT11` · `0xW46` | iPhone 6.1" · iPad 11" · Apple Watch 46 mm | Apple devices | Icons, wallpapers, layouts: design done, app later |
| — | Mac | macOS | Planned (Phase 7) |

## Derivations

### Windows 11 — `platforms/windows/` (installed on Earth)
Rainmeter panels (PROCS, SYS, CHRONO, ORBIT) on the main screen or the side screens, a moving orrery backdrop,
Windows Terminal with Starship and fastfetch, a 26-glyph icon pack for Explorer, system colours and a lock screen
with the real planet positions. A guided setup (`Install Orrery.cmd`) checks requirements and asks palette and
layout; `uninstall.ps1` restores everything.

![Wallpaper, palette B](assets/wallpapers/png/orrery-b-1920x1080.png)

![Desktop icon pack, palettes A, B and C](assets/icons/contact-sheet.png)

_A desktop screenshot of Earth will be added here._

### Linux — `platforms/linux/` (Debian laptop, `0xL13`)
Four corner panels (processes, system, clock and weather, the orbit with real planet positions), an auto-hiding dock,
Orrery colours, icons and a 1 px window frame, the lock and login screens, and a boot sequence from the splash to
the desktop. A guided installer (`bash platforms/linux/setup.sh`, `sudo … setup-system.sh`) backs everything up
and `--uninstall` puts it all back. Tested on the laptop itself.

![Linux desktop, 0xL13, palette A](docs/images/linux-0xL13.png)

### Browser homepage — `web/apps/homepage`
New-tab page (browser extension) or a static site: clock and weather (Open-Meteo), command bar, shortcuts and your
most visited sites, five notes, a moving orrery, reachability of the server's services. Follows the system palette
when Orrery is installed.

![Browser homepage](docs/images/homepage.png)

### Orrery Home — `home.sol.lan`
The server's public status board, for anyone on the network: one verdict line, the system drawn as an orrery
(sol is the sun, the VMs and Earth are planets, the services are moons), the services as links. The server sends it
names, up/down and load only. No IP addresses, notes or container names.

![Orrery Home](docs/images/home.png)

### Orrery Control — `control.sol.lan`
The full dashboard, behind a login: the node, VMs, Earth (CPU, GPU, disks, network), services, containers, stacks,
DNS, monitors, alerts. Actions on VMs (Proxmox), containers and Git stacks (Portainer) and Earth (sleep · restart ·
shut down), each confirmed and posted to ntfy. One Go service with no third-party packages; see
[`server/control/README.md`](server/control/README.md).

![Orrery Control, palette B](docs/images/control.jpg)

### iPhone, iPad, Apple Watch — design (build in Phase 7)
Only what Apple lets us change: home-screen icons (as Shortcuts bookmarks), wallpapers, the lock-screen clock colour,
watch faces. 35 app icons per palette, wallpapers for iPhone, iPad (any orientation) and the watch.
[How to apply the icons](assets/icons/mobile/README.md).

![Apple layout reference, palette A](docs/design-system/previews/mobile/overview-a.png)

![Mobile icons, palettes A, B and C](assets/icons/mobile/contact-sheet.png)

Palettes B and C: [`overview-b.png`](docs/design-system/previews/mobile/overview-b.png) ·
[`overview-c.png`](docs/design-system/previews/mobile/overview-c.png).

## Repository

```
design-system/   tokens (single source of truth) + zero-dependency generator → css, json, go, platform configs
platforms/       linux (orrery-rice) · windows (Rainmeter, Terminal, icons, installers) · shared (Starship, fastfetch)
web/             @orrery/ui · homepage (new tab / site) · control (the Home and Control page)
server/control/  the Orrery Home / Control service (Go) and its Portainer stacks
applications/    NOMAD Control Center (Go + Fyne)
assets/          brand mark, icon packs (desktop + mobile), wallpapers, layout references
docs/            discovery, design system, architecture & decisions, roadmap, images
references/      reference images (REF-xxx)
```

Regenerate after editing tokens, and rebuild the images:

```bash
node design-system/build/build.mjs            # write every generated file
node design-system/build/build.mjs --check    # fail if anything is stale
node assets/icons/build.mjs                   # desktop icon pack
node assets/icons/build-mobile.mjs            # mobile icon pack
node assets/wallpapers/build.mjs [--mobile]   # wallpapers (real planet positions for today)
node assets/mockups/mobile.mjs                # Apple layout references
node assets/mockups/palettes.mjs              # the palette card above
```

| Start here | |
|---|---|
| [`design-system/README.md`](design-system/README.md) | Tokens, palettes, panel grammar, host codes |
| [`docs/design-system/conventions.md`](docs/design-system/conventions.md) | Panels, states, the accent rule |
| [`docs/architecture/decisions.md`](docs/architecture/decisions.md) | Accepted decisions |
| [`docs/roadmap/roadmap.md`](docs/roadmap/roadmap.md) | Phased plan |
| [`docs/discovery/inventory.md`](docs/discovery/inventory.md) | What existed before V1 work started |
