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
| 06 | Plank dock (transparent, dodge-maximized) | `rice/plank/dock.theme` |
| 07–15 | Conky (4 widgets) | `rice/conky/` |
| 08 | Wallpaper (solid `#0a0a0a`) | applied via deploy script |
| 09 | Kitty terminal | `rice/kitty/kitty.conf` |
| 11 | Starship prompt | `rice/starship.toml` |
| 13 | Orbital widget (Cairo/Lua) | `rice/conky/orbital.{conf,lua}` |
| 16 | Borderless windows (KWin) | `rice/kde/kwinrulesrc` |
| 17 | Clock + weather (wttr.in) | `rice/conky/clock.conf` |
| 20 | Polonium BSP tiler | `rice/polonium/` |
| — | Waybar (Hyprland) | `rice/waybar/` |
| — | Hyprland WM | `rice/hypr/hyprland.conf` |
| — | Launcher wrappers + rice-status | `rice/bin/` |

---

## Dependencies

Install these before running `orrery-deploy.sh`:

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
bash orrery-deploy.sh
```

The script auto-detects your network interface and battery name and rewrites them into the configs. After it finishes, log out and back in.

### Verify

```bash
~/.local/bin/rice-status
```

All stages should show `OK`. If any show `FAIL`, the script prints a one-line reason.

---

## Machine-specific values

These are auto-detected by `orrery-deploy.sh` but can be set manually if detection fails:

| Value | Default | Where used |
|-------|---------|------------|
| Network interface | `wlp0s20f3` | `rice/conky/orrery.conf`, `rice/waybar/config` |
| Battery name | `BAT0` | `rice/conky/orrery.conf`, `rice/waybar/config` |
| Keyboard layout | `be` (Belgian) | `rice/hypr/hyprland.conf` — edit `kb_layout` |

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
