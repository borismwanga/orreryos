# Orrery Conventions — V1

Rules every surface follows, whatever toolkit draws it (Conky, Fyne, React, Rainmeter, WidgetKit).
Colours and sizes come from `design-system/tokens`; this file covers everything tokens can't express.

## 1. Panel grammar
```
// SYS.0xL13 — QUALIFIER
────────────
CPU.LOAD     33%
BATT         96% DISCHARGING
────────────
CONNECTED — DEBIAN
```
| Part | Rule | Colour |
|---|---|---|
| Header | `// NAME.<host> — QUALIFIER`. NAME is one word, uppercase. Qualifier optional, uppercase, dotted (`RANKED.BY.CPU`). | `header` |
| Rule | U+2500 `─`, as wide as the panel, never the full screen. | `header` |
| Key | UPPERCASE, words joined with `.` (`MEM.ALLOC`, `NET.RX`). Padded so values align. | `key` |
| Value | Measured value with unit. | `bright` |
| Value qualifier | Uppercase context after a value (`DISCHARGING`, `ON.AC`). | `muted` |
| Caption | `SUBJECT — DETAIL` or `SRC — WHERE THE DATA COMES FROM`. | `muted` |

Panels have no background, border or shadow unless a platform forces a window (then: 1 px `line`, square corners).

## 2. Data states
Every readout is in exactly one state. Never show a sample or last-known value as if it were live.

| State | Shown as | When |
|---|---|---|
| live | value in `bright` | source answered within its interval |
| `STALE` | last value in `muted` + `STALE 4M` | source missed 2 intervals; age shown |
| `NO.SIGNAL` | `NO.SIGNAL` in `muted`, hollow dot | source unreachable or never answered |
| `WARN` | value in `warn`, filled dot | threshold crossed, attention soon |
| `FAULT` | value in `danger`, filled dot | failed or critical, act now |
| `N/A` | `--` in `disabled` | metric doesn't exist on this host |

Dots: 6 px, filled for live/warn/fault, hollow ring for `NO.SIGNAL`. Colour is never the only signal; the word is always there.

## 3. Units and numbers
- Units uppercase, no space: `33%`, `2.06GIB`, `14KM/H`, `11MS`, `+6°C`. Binary sizes are `KIB MIB GIB TIB`.
- Durations largest-unit first, two units max: `41D 06H`, `13M 42S`, `4M 12S`.
- Tabular figures everywhere digits line up. Right-align numeric columns.
- Thousands separator `,` (`41,203`). Decimals `.`. Percentages 0 decimals unless < 10 (`9.4%`).
- Ratios `USED / TOTAL` with spaces around the slash: `9.8 / 32GIB`.

## 4. Time and date
| Use | Format | Example |
|---|---|---|
| Clock | 24 h `HH:MM`, seconds optional and smaller in `muted` | `19:53` `42` |
| Date line | `Weekday, D Month YYYY` | `Saturday, 12 September 2026` |
| Calendar line | `WK.ww · DOY.ddd · ZONE` | `WK.37 · DOY.255 · CEST` |
| Log / event | `HH:MM:SS` | `18:40:02` |
| Compact date | `DD/MM/YYYY` (owner locale BE) | `06/12/2026` |
| ISO (files, APIs) | `YYYY-MM-DD` | `2026-12-06` |

## 5. Separators and marks
| Mark | Meaning |
|---|---|
| `//` | starts a header or a comment-like label |
| ` — ` | subject / detail (em dash with spaces) |
| ` · ` | list of peers (`SUN · EARTH · MOON · MARS`) |
| `.` | joins words inside a key or qualifier (`WIFI.SSID`) |
| `›` | selected row marker, in `accent` |
| `▸` | prompt / command input |
| `↗` | opens outside (external link) |
| `→ ↑ ↓` | direction (wind, ahead/behind) |

## 6. Identity
- **Host code:** `0x` + form letter + screen size for a single built-in screen (`L13` `T11` `P61` `W46`), index otherwise
  (`D01` `S01` `U01`), Proxmox VMID for a VM (`V100`). Every panel header carries the host it describes.
- **Version:** `ORRERY OS V1.1` (from the tokens' `version`). Releases count in binary: V1, V10, V11, V100 …
- **Product names:** ORRERY OS (the whole), ORRERY WEB (homepage), ORRERY CONTROL (server), ORRERY ENGINE (assets),
  NOMAD (USB unit). Always uppercase in UI.

## 7. Interaction
- Selection: `›` marker in `accent` + `highlight` background + text to `bright`.
- Focus: 1 px `accent` outline, square, 2 px offset. Never remove focus without a replacement.
- Hover: background to `hover`; no movement, no shadow.
- Disabled: `disabled` colour, no hover.
- Every action names what it does (`LAUNCH`, `OPEN ↗`, `RESTART`); destructive actions are spelled out and confirmed in-page.

## 8. Motion
- Durations from tokens: `fast` 120 ms (hover, state), `base` 200 ms (panels), `slow` 300 ms (views). One easing curve.
- Allowed: values updating, orbit motion, progressive line drawing, a thin scan line, panel fade-in.
- Not allowed: bounce, elastic, parallax, glow pulses, anything looping that isn't data.
- `prefers-reduced-motion` (or the platform equivalent): no movement; values still update.

## 9. Language
- UI labels in English, uppercase in panels. Sentences (notifications, notes, help) in sentence case, plain words.
- Say what happened and what to do: `Backup storage at 88%. Prune old vzdump archives.`
- No exclamation marks, no emoji in system UI.
