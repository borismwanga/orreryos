# OrreryOS Rice

Monochrome FUI desktop rice for Debian 13 + KDE Plasma 6.
Named after a mechanical model of the solar system — the central orbital widget.

```
// ORRERY.0xL13
────────────────────────────────────────
  PROCS top-left      CHRONO bottom-left
  SYS   top-right     ORBIT  bottom-right
────────────────────────────────────────
```

---

## What's included

| Stage | Component | Config path |
|-------|-----------|-------------|
| 06 | Plank dock (transparent, dodge-maximized) | `src/rice/plank/dock.theme` |
| 07–15 | Conky (4 widgets) | `src/rice/conky/` |
| 08 | Wallpaper (solid `#0a0a0a`) | applied via deploy script |
| 09 | Kitty terminal | `src/rice/kitty/kitty.conf` |
| 11 | Starship prompt | `src/rice/starship.toml` |
| 13 | Orbital widget (Cairo/Lua) | `src/rice/conky/orbital.{conf,lua}` |
| 16 | Borderless windows (KWin) | `src/rice/kde/kwinrulesrc` |
| 17 | Clock + weather (wttr.in) | `src/rice/conky/clock.conf` |
| 20 | Polonium BSP tiler | `src/rice/polonium/` |
| — | Waybar (Hyprland) | `src/rice/waybar/` |
| — | Hyprland WM | `src/rice/hypr/hyprland.conf` |
| — | Launcher wrappers + rice-status | `src/rice/bin/` |

---

## Palettes and generated configs

`src/rice/` holds the configs as templates: every colour is a token such as `{{muted}}` or `{{bg|plank}}`.
`dist/palette-a|b|c/` holds the rendered configs. Don't edit them; edit `src/` or
`design-system/tokens/orrery.tokens.json`, then run from the repo root:

```bash
node design-system/build/build.mjs          # regenerate
node design-system/build/build.mjs --check  # verify nothing is stale
```

| Palette | Look | Install |
|---|---|---|
| **a** (default) | strict mono, V1 desktop | `bash setup.sh --palette a` |
| b | blue-tinted greys, blue accent | `bash setup.sh --palette b` |
| c | mono, blue only for focus/caret/selection | `bash setup.sh --palette c` |

---

## Dependencies

Install these before running `setup.sh` (it checks them and says what is missing):

```bash
# Debian/Ubuntu
sudo apt install conky-all plank kitty curl fonts-jetbrains-mono

# Starship (via brew or official installer)
brew install starship
# or: curl -sS https://starship.rs/install.sh | sh

# Polonium tiler (KWin script, Plasma 6 only)
# Download v1.0rc from: https://github.com/zeroxoneafour/polonium
# Then: kpackagetool6 -t KWin/Script -i <path-to-extracted-pkg-dir>
```

For the **Hyprland** session (optional, separate from Plasma):

```bash
sudo apt install waybar hyprland hyprlock hypridle swaybg \
    dunst fuzzel wl-clipboard cliphist nm-applet pamixer brightnessctl playerctl
```

---

## Install

```bash
tar -xzvf orrery-rice-YYYYMMDD.tar.gz
cd orrery-rice-YYYYMMDD/
bash setup.sh            # guided: palette, host code, wallpaper · --uninstall puts everything back
```

The script auto-detects your network interface and battery name and rewrites them into the configs. After it finishes, log out and back in.

### Verify

```bash
~/.local/bin/rice-status
```

All stages should show `OK`. If any show `FAIL`, the script prints a one-line reason.

---

## Machine-specific values

These are auto-detected by `setup.sh` but can be set manually if detection fails:

| Value | Default | Where used |
|-------|---------|------------|
| Network interface | `wlp0s20f3` | `src/rice/conky/orrery.conf`, `rice/waybar/config` |
| Battery name | `BAT0` | `src/rice/conky/orrery.conf`, `rice/waybar/config` |
| Keyboard layout | `be` (Belgian) | `src/rice/hypr/hyprland.conf` — edit `kb_layout` |

---

## Layout

```
┌─────────────────────────────────────┐
│ PROCS (CPU/MEM ranked)  SYS telemetry│
│                                      │
│          [ Kitty / apps ]            │
│                                      │
│ CHRONO (clock/weather)  ORBIT        │
└──────────────── Plank dock ──────────┘
```

Conky widgets sit below all windows (`own_window_hints='below'`). They're visible on the empty desktop and hidden behind open apps.

Weather is pulled from `wttr.in` auto-detected by IP. No API key needed. Updates every 30 minutes.

---

## Plasma vs Hyprland

The rice runs on **both** sessions:

- **Plasma 6 + X11**: Plank, Conky (4 widgets), Polonium tiler, KWin borderless rules
- **Hyprland (Wayland)**: Waybar replaces Plank; Conky doesn't work natively on Wayland (use it only if running XWayland Plasma)

Switching: log out → choose session at SDDM.

---

## Keybindings (Plasma)

| Key | Action |
|-----|--------|
| `Meta` | KRunner (app launcher) |
| `Meta+H/J/K/L` | Polonium focus |
| `Meta+Shift+H/J/K/L` | Polonium insert |
| `Meta+Ctrl+H/J/K/L` | Polonium resize |
| `Meta+\|` | Cycle tiling engine |
| `Meta+Shift+L` | Lock session |

## Keybindings (Hyprland)

| Key | Action |
|-----|--------|
| `Super+Return` | Kitty |
| `Super+D` | Fuzzel launcher |
| `Super+Q` | Close window |
| `Super+F` | Fullscreen |
| `Super+L` | Hyprlock |
| `Print` | Screenshot selection (clipboard) |
| `Shift+Print` | Screenshot full (clipboard) |

## Setup (Phase 6)

```bash
bash platforms/linux/setup.sh                 # guided: palette, host code, wallpaper (flat · orrery · engine · keep)
sudo bash platforms/linux/setup-system.sh     # login screen (SDDM) + boot splash (Plymouth); reuses the palette
bash platforms/linux/setup.sh --uninstall     # everything back as it was (and setup-system.sh --uninstall)
```

`setup.sh` (no root) installs the rice and, on Plasma: the **colour scheme** Orrery A/B/C (switches Kvantum to
Breeze, which follows colour schemes), the **icon theme** Orrery A/B/C (places, devices, a few system apps; the rest
from your own theme), the **lock screen** (the orrery, real planet positions), the **splash after login**
(`org.orreryos.splash`: the boot splash's frames, a session line and Plasma's startup stages; test with
`ksplashqml --test org.orreryos.splash`) and the **wallpaper**. It records every
file and setting first (`~/.config/orrery/`), works over SSH (borrows the running Plasma session) and reloads the
panels, dock, KWin and kitty. `--no-colors` / `--no-icons` skip those parts; `--dry-run` shows what would change.

`setup-system.sh` (sudo) installs the **Orrery login theme** (mono clock, one panel, the orrery behind; test with
`sddm-greeter-qt6 --test-mode --theme /usr/share/sddm/themes/orrery`) and the **boot splash** (`plymouth/`), adds
`splash` to the kernel command line if missing, and records the previous state in `/var/lib/orrery`.

Tested on 0xL13 (Debian 13, Plasma X11), 2026-12-15: install, re-install, uninstall; palettes A, B, C; panels,
colours, icons, lock screen, login theme in test mode. The boot splash is tested by a reboot.
