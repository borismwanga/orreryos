# Reference Catalog

References are design direction, not pixel specifications. Each entry lists the file, its purpose group and
what was extracted from it. Where a config file and a screenshot disagree, **the config wins** (screenshots
pick up anti-aliasing and compression colour fringes).

## Index

| ID | Path | Group | Status |
|---|---|---|---|
| REF-001 | `references/desktop/REF-001-linux-desktop-0xL13.png` | Desktop · System panels · Orrery widget | Analysed |
| REF-002 | `platforms/linux/` (imported from the orrery-rice bundle) | Linux desktop source: Conky, kitty, Plank, Starship, KWin, Hyprland, Waybar | Analysed |
| — | *(none yet)* | Applications · File managers · Browser homepages · Server dashboards · Icons & illustrations | **Needed** |

---

## REF-001 — orreryOS Linux desktop (screenshot)
1920×1080, Debian 13 (kernel `6.12.86+deb13-amd64`), Plasma 6 X11 session (`kwin_x11`), host tag `0xL13`.

## REF-002 — "orrery-rice" config bundle (2026-10-30)
The source of REF-001. Has its own deploy script (`orrery-deploy.sh`), health check (`rice-status`, stages
06–20) and a second, Wayland session (Hyprland + Waybar) next to Plasma.

| Stage | Component | File |
|---|---|---|
| 06 / 11 | Plank dock: transparent, square, no shadow/bounce, dodge-maximized | `plank/dock.theme` |
| 07 / 14 | `SYS` panel, top-right | `conky/orrery.conf` |
| 08 | Wallpaper: solid `#0a0a0a` | deploy script |
| 09 | kitty: monochrome ANSI palette, no decorations, 0.92 opacity | `kitty/kitty.conf` |
| 10 | fastfetch (checked by `rice-status`, **config not in the bundle**) | — |
| 12 | Starship prompt `// user@host — dir — branch` / `▸` | `starship.toml` |
| 13 | `ORBIT` widget, Cairo/Lua, bottom-right | `conky/orbital.{conf,lua}` |
| 15 | `PROCS` table, top-left | `conky/procs.conf` |
| 16 | Borderless windows for every app (KWin rule) + kitty centred 1200×700 | `kde/kwinrulesrc` |
| 17 | `CHRONO` clock + weather (wttr.in, IP-located, no key) | `conky/clock.conf` |
| 20 | Polonium tiling (third-party KWin script, MIT, vendored v1.0.0) | `polonium/` |
| — | Hyprland session: Waybar, fuzzel, dunst, hyprlock, `be` keyboard | `hypr/`, `waybar/` |

---

## Extracted design language

### 1. Layout
- **Floating, frameless panels** in the four screen corners: `gap_x = 30`, `gap_y = 50` (top), bottom panels lifted
  for the dock. No panel background, no box: structure comes only from alignment and short rules.
- Panel widths: SYS 200 px, PROCS 320, CHRONO 340, ORBIT 380×380.
- Widgets sit **below** windows (`own_window_hints = below`): they're the desktop, not an overlay.
- The centre belongs to the user's work; kitty opens centred at 1200×700 with no window decoration.

### 2. Colour — pure greyscale
Exact values from the configs, ranked by use:

| Role | Hex | Used for |
|---|---|---|
| Ground | `#0A0A0A` | wallpaper, kitty bg, Plank fill (at alpha 0) |
| Selection | `#2A2A2A` | kitty selection |
| Muted | `#666666` | captions, column heads, CHRONO keys, prompt punctuation (most used) |
| Header / rule | `#888888` | `// NAME` headers, `────` rules |
| Key | `#AAAAAA` | SYS keys, process rows, git branch |
| Secondary value | `#CCCCCC` | weather values, user@host |
| Body text | `#E0E0E0` | terminal foreground (`#D4D4D4` in Waybar) |
| Bright | `#FFFFFF` | live values, clock, cursor, prompt `▸`, active workspace |
| Danger | `#FF5555` / `#FF6B6B` | prompt error, Waybar critical. **Two different reds, needs unifying.** |
| Warning | `#E6C97A` | Waybar battery warning. The only warm hue anywhere. |

**Correction to the first analysis:** the khaki `#ADAF8C` and steel `#97A1A2` that POLARIS/NOMAD sampled from
the screenshot **do not exist in the source**. The orbit labels are greys `rgba(0.66)` ≈ `#A8A8A8` and
`rgba(0.85)` ≈ `#D9D9D9`. Those tints were colour fringes from sub-pixel anti-aliasing. The identity is strictly
achromatic, with hue reserved for state (warning, danger).

Orbit-widget opacity steps on white: faint `0.06`, dim `0.12`, mid `0.35`, high `0.95`. This is a second,
alpha-based grey scale for line work.

The kitty ANSI palette maps all 16 colours to greys (`#1A1A1A`…`#F0F0F0`) "so ls/git/htop don't strobe neon".
This is a strong rule: even third-party program output is kept colourless.

### 3. Typography
- **JetBrains Mono only**, everywhere (Conky, kitty, Waybar, Cairo).
- Sizes: 9 pt body (Conky, kitty), 7–9 px Cairo labels, 28 pt clock with seconds at 10 pt right-aligned.
- `uppercase = true` on the SYS panel; keys are dotted UPPERCASE (`CPU.LOAD`, `MEM.ALLOC`, `WIFI.SSID`).
- kitty line height 110%.

### 4. Panel grammar
```
// SYS.0xL13 — QUALIFIER        ← #888 (#666 on CHRONO), host ID suffix, em-dash qualifier
────────────                    ← #888, box-drawing U+2500, 12 or 30 chars, never full width
CPU.LOAD     33%                ← key #AAA, value #FFF
BATT         96% DISCHARGING    ← qualifier on a value in #666
────────────
CONNECTED — debian              ← footer caption #666
```
- Host ID `0xL13` is hard-coded in every widget and in `rice-status` (`// RICE.STATUS — ORRERY.0xL13`).
- Time notation `WK.%V · DOY.%j · %Z`; lists use ` · `; status uses ` — `.
- The same grammar appears in **terminal output**: `rice-status` and `orrery-deploy.sh` print `// HEADER`,
  a rule and `OK` / `FAIL` rows with a dim detail column.

### 5. Orrery widget (`orbital.lua`)
- Sun (filled 7 px + rings at +4/+9), Earth on radius 80, Mars on 130, Moon on 16 around Earth; outer frame ring
  at 155 with 24 tick marks.
- Dashed orbits (`2/4` for Earth, `1.5/5` for Mars), 0.3–0.6 px hairlines.
- **Motion is stylised, not astronomical:** periods are compressed to Earth 240 s, Mars 452 s, Moon 14 s, and
  redrawn every 0.2 s. (The first analysis wrongly assumed real positions.) Using real ephemeris would make it
  a functional instrument and is a candidate upgrade.

### 6. Dock
Plank with zero roundness, transparent fill, no strokes, no shadow, no bounce animations. Only the active cell
background shows. Icons are monochrome line art (icon theme not included in the bundle).

### 7. Windows and motion
- Plasma: no borders on any window (global KWin rule), Polonium tiling.
- Hyprland: 1 px white active border, `#1A1A1A` inactive, gaps 4/8, rounding 0, shadow off, blur on, one
  ease curve `0.25,0.1,0.25,1` at speed 4.

### 8. What to avoid (confirmed by the configs)
Hue in UI chrome, rounded corners, shadows, bounce animations, coloured terminal output, window decorations,
full-width dividers, proportional fonts.
