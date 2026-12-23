<p align="center"><img src="assets/brand/png/tile-a-256.png" width="96" alt="Orrery OS mark"></p>

# ORRERY OS — V1.1

One identity across every screen: desktops, the browser, the home server and Apple devices. The look comes from
spacecraft computers, engineering workstations and astronomical instruments. **Precision · clarity · consistency ·
functionality.** Nothing on a panel is invented: live data, or a clear OFF / STALE / NO.SIGNAL.

**Status:** **V1.1** (2026-12-23): light mode that follows each device, light icons, shared settings on the home
server, one guided setup per platform, OpenMono, WCAG AA contrast, reduced motion, lighter moving wallpapers. What
changed and what's known: [`CHANGELOG.md`](CHANGELOG.md). Progress: [`PROJECT_STATUS.md`](PROJECT_STATUS.md), the
[roadmap](docs/roadmap/roadmap.md).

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
| `0xM13` | Mac 13" | MacBook M1, macOS 27 | macOS desktop, installed |
| `0xP61` · `0xT11` · `0xW46` | iPhone 6.1" · iPad 11" · Apple Watch 46 mm | Apple devices | Icons, wallpapers, layouts; widgets built (Scriptable) |

## Derivations

### Windows 11 — `platforms/windows/` (installed on Earth)
Rainmeter panels (PROCS, SYS, CHRONO, ORBIT) on the main screen or the side screens, Windows Terminal with Starship
and fastfetch, a 26-glyph icon pack for Explorer, system colours, 1 px window frames like the Linux desktop, and a
lock screen with the real planet positions. Wallpapers: flat, the 2D orrery, the 3D orrery or the 3D mark, one image
per screen. **Moving:** the chosen wallpaper itself moves on the main screen (the 3D planets travel along the
engine's orbits, drawn live through its camera projection). A guided setup (`Install Orrery.cmd`) checks
requirements and asks palette, layout and wallpaper; `uninstall.ps1` restores everything.

![Wallpaper, palette B](assets/wallpapers/png/orrery-b-1920x1080.png)

![Desktop icon pack, palettes A, B and C](assets/icons/contact-sheet.png)

_A desktop screenshot of Earth will be added here._

### Linux — `platforms/linux/` (Debian laptop, `0xL13`)
Four corner panels (processes, system, clock and weather, the orbit with real planet positions), an auto-hiding dock,
Orrery colours, icons and a 1 px window frame, the lock and login screens, and a boot sequence from the splash to
the desktop. The same wallpapers as Windows; the moving one is a Plasma wallpaper plugin (it stands still on
battery). A guided installer (`bash platforms/linux/setup.sh`, `sudo … setup-system.sh`) backs everything up and
`--uninstall` puts it all back. Tested on the laptop itself.

![Linux desktop, 0xL13, palette A](docs/images/linux-0xL13.png)

### macOS — `platforms/macos/` (Mac, `0xM13`)
Übersicht panels with the same rows as Linux, kitty as the default terminal (opens centred) with Starship and
fastfetch, Orrery folder icons, the Dock hiding, the palette's highlight colour, and the same wallpapers, moving
ones included (an Übersicht layer behind the panels). `bash platforms/macos/setup.sh` is guided and records
everything for `--uninstall`. Tested on the Mac itself.

_A desktop screenshot of the Mac will be added here._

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

### iPhone, iPad, Apple Watch — `platforms/apple/`
Only what Apple lets us change: home-screen icons (as Shortcuts bookmarks), wallpapers, the lock-screen clock colour,
watch faces. 35 app icons per palette, wallpapers for iPhone, iPad (any orientation) and the watch.
[How to apply the icons](assets/icons/mobile/README.md). **Widgets** (Scriptable, no Mac or developer account):
home screen small / medium / large with the orrery at today's positions and the server's status from Orrery Home,
lock-screen gauges, the next calendar event. Away from home they say NO SIGNAL.
[Install](platforms/apple/README.md).

![Widgets, palette A (preview on a PC, the server's status live)](docs/design-system/previews/mobile/widgets-a.png)

![Apple layout reference, palette A](docs/design-system/previews/mobile/overview-a.png)

![Mobile icons, palettes A, B and C](assets/icons/mobile/contact-sheet.png)

Palettes B and C: [`overview-b.png`](docs/design-system/previews/mobile/overview-b.png) ·
[`overview-c.png`](docs/design-system/previews/mobile/overview-c.png).

## Install

One guided setup per platform. Each checks what it needs (and says how to install anything missing, never installing
it silently), then asks the same questions in the same order: **host code · palette · mode · wallpaper · make it move ·**
then that platform's own, each a yes / no. Every answer is also a flag for an unattended run, and every setup undoes
itself completely. The palette offered first is the shared one from SOL (Control → SETTINGS) when it can be reached.

| Platform | Run | Its own questions |
|---|---|---|
| Windows 11 | `platforms\windows\Install Orrery.cmd` | layout, lock screen, icons, colours, window frames, admin extras, Terminal, fastfetch |
| Debian / KDE | `bash platforms/linux/setup.sh` (+ `sudo … setup-system.sh` for login and boot) | colours, icons |
| macOS | `bash platforms/macos/setup.sh` | Dock, folder icons, default terminal |

The typeface everywhere is **OpenMono Nerd** (SIL OFL 1.1), installed for the user by each setup.

**Light mode** (V1.1): every palette also comes on "instrument paper". With mode **auto** (the default) Orrery
follows the system: Windows' app mode, macOS' appearance, or the Plasma colour scheme you pick on Linux (Orrery A/B/C
Light are installed). Panels, wallpapers, lock screen, terminal and the web pages switch within seconds; **dark** or
**light** fixes one.

## Built on Orrery OS

### Ariel — [`borismwanga/ariel`](https://github.com/borismwanga/ariel)
A personal AI companion that runs at home, on Uranus (the AI host of the Sol system). Her pages, the chat and the
memory inspector, wear the Orrery look: the panel grammar, JetBrains Mono, and the design tokens of all three
palettes (her `static/orrery.css` is a copy of [`design-system/dist/tokens.css`](design-system/dist/tokens.css)).
A **PAL** button switches the palette per browser; the header shows the host she runs on.

![Ariel, chat, palette A (sample conversation)](docs/images/ariel-chat.png)

![Ariel, memory inspector, palette B (sample memories)](docs/images/ariel-memory.png)

## Repository

```
design-system/   tokens (single source of truth) + zero-dependency generator → css, json, go, platform configs
platforms/       linux (orrery-rice, Plasma) · windows (Rainmeter, Terminal, frames, installers) · macos (Übersicht,
                 kitty, setup) · apple (Scriptable widgets) · shared (Starship, fastfetch)
engine/          Blender (headless) → line drawings: illustrations, icons, 3D wallpapers, boot frames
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
node engine/wallpapers.mjs [--scene mark]     # 3D wallpapers (orrery or mark); --moving: the moving one's still layer + data
node platforms/apple/scriptable/build.mjs     # the iPhone / iPad widget script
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
