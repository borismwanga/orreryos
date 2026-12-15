# Orrery OS — Linux (Debian 13 · KDE Plasma 6)

The V1 desktop on the laptop (0xL13): four corner panels, a dock, the Orrery colours, icons, window frame, lock and
login screens, and a boot sequence that continues from the splash to the desktop. Every palette (A, B, C) works.

![The Linux desktop on 0xL13, palette A, with the 3D engine wallpaper](../../docs/images/linux-0xL13.png)

```
// ORRERY.0xL13
────────────────────────────────────────
  PROCS  top left       SYS    top right
  CHRONO bottom left    ORBIT  bottom right
              dock (auto-hides)
────────────────────────────────────────
```

## Install

```bash
git clone https://github.com/borismwanga/orreryos.git && cd orreryos
bash platforms/linux/setup.sh                 # guided: palette, host code, wallpaper
sudo bash platforms/linux/setup-system.sh     # login screen + boot splash (needs root)
```

`setup.sh` checks what it needs and tells you how to install what's missing (it never installs packages itself):

```bash
sudo apt install conky-all plank kitty curl fonts-jetbrains-mono starship fastfetch
```

Unattended: `bash platforms/linux/setup.sh --palette a --host 0xL13 --wallpaper engine --yes`.
Wallpapers: `flat` (the palette's ground) · `orrery` (2D, today's planet positions) · `engine` (3D orrery) ·
`mark` (3D ARM logo) · `keep`. Add `--moving` to make it move (the guided setup asks): with `engine` the planets, the
Moon and Saturn's ring travel along the 3D orbits (drawn live through the engine camera's projection); with `orrery` or
`flat` the 2D orrery turns. Both start from today's real positions, 1 year = 4 min, with the simulated date in the
caption. It is a Plasma wallpaper plugin, also listed in System Settings → Wallpaper as "Orrery A (moving)". The ORBIT
panel is left out with it (it shows the same thing); `--keep-orbit` keeps it.
`--dry-run` prints what would change; `--no-colors` / `--no-icons` leave Plasma's colours / icons alone.
Re-running keeps your first backups and reuses your last choices.

### Undo

```bash
bash platforms/linux/setup.sh --uninstall
sudo bash platforms/linux/setup-system.sh --uninstall
```

Everything goes back as it was: every file written is listed in `~/.config/orrery/files.tsv` (originals in
`~/.config/orrery/backup/`), every setting changed in `~/.config/orrery/settings.tsv` with its previous value; the
system part records its own in `/var/lib/orrery`.

### Check

```bash
~/.local/bin/rice-status        # every stage should say OK; a FAIL says why in one line
```

## What it sets up

| Part | Details |
|---|---|
| Panels (conky) | PROCS (busiest processes), SYS (load, memory, network, battery, uptime), CHRONO (clock, date, weather), ORBIT (Mercury → Jupiter at their real positions, the Moon, a time-lapse of 1 year = 4 min with the simulated date). Normal windows kept below the others. |
| Weather | `orrery-weather`: one request to wttr.in every 30 min for all fields, cached; offline shows `--`, old readings `STALE`. |
| Dock (Plank) | Orrery theme, auto-hides (comes up at the bottom edge). Terminal, files, browser and settings use Orrery icons. Your launchers are kept; on an empty dock it adds those four. |
| Windows (KWin) | The Orrery decoration: no title bar, a 1 px frame, the accent on the focused window. New windows open centred. kitty opens centred at ~62 % × 65 % of the screen, then moves and resizes freely. Polonium tiling (bundled). |
| Colours | Plasma colour scheme Orrery A/B/C (windows, menus, dialogs). Kvantum is switched to Breeze, which follows colour schemes; uninstall restores it. |
| Icons | Icon theme Orrery A/B/C: places, folders, drives, terminal, browser, files, settings drawn from the Orrery glyphs; everything else from the theme you had. |
| Terminal | kitty in the palette (open windows reload), Starship prompt, fastfetch at launch. |
| Wallpaper · lock screen | Through Plasma itself (flat = plain colour). Lock screen: the orrery with today's planet positions. |
| After login | `org.orreryos.splash`: the boot splash's frames (the mark drawing on, then turning), `// SESSION.<host>`, and a rule that fills with Plasma's startup stages. |
| Login screen (sudo) | SDDM theme `orrery`: mono clock, one `// LOGIN.<host>` panel, the orrery behind, suspend · reboot · shut down. No on-screen keyboard. |
| Boot (sudo) | Plymouth `orrery-<palette>`: the mark draws itself on, then turns (from `engine/plymouth.mjs`); adds `splash` to the kernel command line if missing. |

## Windows without title bars

| Do | How |
|---|---|
| Move | **Meta + drag** (left button) |
| Resize | **Meta + right-drag** |
| Close | **Alt + F4** |
| Launcher | **Meta** (KRunner) |
| Tiling (Polonium) | Meta+H/J/K/L focus · Meta+Shift+H/J/K/L insert · Meta+Ctrl+H/J/K/L resize · Meta+\| cycle engine |
| Lock | Meta+Shift+L |

## Palettes and generated files

`src/` holds every config as a template (colours are tokens such as `{{muted}}`); `dist/palette-a|b|c/` holds the
rendered files. Edit `src/` or `design-system/tokens/orrery.tokens.json`, then from the repo root:

```bash
node design-system/build/build.mjs          # regenerate dist/
node design-system/build/build.mjs --check  # fail if anything is stale
node platforms/linux/build-icons.mjs        # icon themes → platforms/linux/icons/
node engine/plymouth.mjs                    # boot splash frames → platforms/linux/plymouth/
```

| Palette | Look |
|---|---|
| **a** (default) | strict mono: black ground, white accent |
| b | blue: dark-blue ground, blue accent |
| c | mono + signal: charcoal ground, blue only where something is live |

The host code (`0xL13`), network interface and battery are filled in at install.

## Not in V1

Hyprland + Waybar configs are kept in `src/rice/hypr` and `src/rice/waybar` for a later Wayland session; install
them with `--hyprland`.

## Tested

On 0xL13 (HP EliteBook 830 G8, Debian 13, Plasma 6 on X11), 2026-12-15, over SSH from Earth: install, re-install,
uninstall; palettes A, B, C; panels, weather, ORBIT motion, colours, icons, window frame, dock, lock screen, splash
after login (test mode), login theme (test mode), then a real reboot through boot splash, login and session.
