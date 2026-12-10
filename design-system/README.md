# Orrery Design System

One token file drives every platform. Platforms never hard-code a colour.

```
tokens/orrery.tokens.json   ← edit this
build/build.mjs             ← node design-system/build/build.mjs   (add --check in CI)
dist/tokens.css             ← web: CSS custom properties
dist/tokens.json            ← resolved tokens per palette, for any other tool
```

Other generated targets live next to their consumers:
`applications/control-center/orrery_tokens.go` and `platforms/linux/dist/palette-{a,b,c}/`.

## Palettes and type
| Mode | Values | Default |
|---|---|---|
| palette | `a` strict mono · `b` blue · `c` mono + blue signal | **a** |
| type | `mono` · `sans` (Inter for long reading text only) | **mono** |

Web: set `data-palette="b"` / `data-type="sans"` on any element. Go: `ORRERY_PALETTE=b`.
Linux: `ORRERY_PALETTE=b bash platforms/linux/orrery-deploy.sh`.

## Colour roles
| Token | Use |
|---|---|
| `bg` `surface` `hover` | ground, raised areas, pointer hover |
| `line` `selection` `disabled` `faint` | hairlines, solid text selection, disabled, inactive |
| `muted` `header` `key` `value2` `text` `bright` | the grey type hierarchy, dimmest to brightest |
| `accent` `accentInk` | focus, caret, selection marker, active border; text on an accent fill |
| `fill` `ok` `highlight` | bars, nominal state, translucent web selection |
| `orbit` `orbitLabel` `orbitLabelBright` | orrery line work and labels (with `orbitAlpha.*`) |
| `warn` `danger` | state only; the same in every palette |
| `ansi.0`–`ansi.15` | terminal palette (kept grey, so program output never turns neon) |

## Templates
Platform templates use `{{token}}` or `{{token|filter}}`. Filters: *(none)* `#0a0a0a`, `upper`, `raw` `0a0a0a`,
`rgb` `10, 10, 10`, `rgbc` `10,10,10`, `plank` `10;;10;;10`, `rgb01` `0.04, 0.04, 0.04`.
An unknown token or filter stops the build.

## Panel grammar
```
// SYS.0xL13 — QUALIFIER     header: comment slashes, NAME, .host code, em-dash qualifier
────────────                 short rule, never full width
CPU.LOAD     33%             KEY in `key`, value in `bright`
────────────
CONNECTED — DEBIAN           caption in `muted`
```
Host code per machine: `0x` + form letter + screen size if the device has one built-in screen (`L13`, `T11`,
`P61`, `W46`), an index otherwise (`D01`, `S01`, `U01`), or the Proxmox VMID for a VM (`V100`).
Versions count in binary: V1, V10, V11, V100 …

Visual reference: `docs/design-system/previews/palette-study-v1.html`.
