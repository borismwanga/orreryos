# Orrery Engine

3D scenes → Orrery line art (SVG), in every palette. Phase 5 of the [roadmap](../docs/roadmap/roadmap.md).

```bash
node engine/build.mjs orrery            # Blender (headless) + styling → engine/out/orrery/
node engine/build.mjs orrery --date 2027-01-01 --size 2560x1440
node engine/style.mjs orrery            # restyle only (no Blender), after changing presets or tokens
node engine/wallpapers.mjs              # 3D orrery wallpapers, desktop and phone (~30 s)
```

![The orrery scene in four presets and three palettes](out/orrery/sheet.png)

## How it works

1. **Blender 5.1, headless** (`blender/lines.py`) builds a scene from `scenes/<name>.py`, then finds its lines with
   **Line Art** (part of Blender, no add-ons): silhouettes, creases, intersections, loose edges, and which of them are
   hidden behind something. Every stroke is projected through the scene camera and simplified; the result is
   `out/<scene>/lines.json`, in pixels.
2. **Styling** (`style.mjs`, Node, no packages) turns those lines into SVG for each preset and palette from
   `design-system/dist/tokens.json`. The 3D work runs once; restyling takes a second.

| Preset | Draws |
|---|---|
| `hidden-line` | visible lines solid, hidden lines dashed and dim: the default technical drawing |
| `silhouette` | outlines and loose edges only |
| `wireframe` | every edge, seen through the bodies |
| `blueprint` | hidden-line on a measured grid with a title block |

`draw-<palette>.svg` is the hidden-line drawing animated for the web: each line draws itself on, the hidden lines and
labels fade in after (CSS only; still for `prefers-reduced-motion`).

The accent marks the scene's signal object only (D13): an object with `obj["orrery_signal"] = True`.

## Exports

| Output | From | Used by |
|---|---|---|
| `assets/illustrations/<scene>-<palette>.svg` | every scene at its default size: hidden-line, transparent ground | any Orrery page or document |
| `assets/wallpapers/engine/orrery3d-<palette>-<W>x<H>.png` | `node engine/wallpapers.mjs [--date …]`: the orrery rendered at each exact size, placed low so the clock area stays free | desktops (4K, 1440p, 1080p, portrait side screens) and iPhone |
| `platforms/linux/plymouth/orrery-<palette>/` | `node engine/plymouth.mjs`: the mark drawing itself on, then a 48-frame turntable (one Blender render per angle) | Debian boot splash (see that folder's README) |
| `web/packages/ui/src/engine/<scene>-draw.svg` | every scene: the draw-on drawing coloured by the page's `--o-*` variables (follows a live palette switch), line widths in screen pixels, styles scoped to the drawing | `<EngineDraw scene="mark"/>` in `@orrery/ui`: Control's login and the loading screen of Home and Control |
| `assets/engine-icons/<scene>-<palette>-{1024,180}.png` | the square build (`--size 1024x1024 --name <scene>-square`): hidden-line with heavier lines on the palette ground, centred on the drawn lines | `mark` 180 px is the iOS home-screen icon (`apple-touch-icon`) of the homepage, Home and Control |

## Scenes

| Scene | |
|---|---|
| `orrery` | Sun, Mercury → Saturn at their real mean longitudes for the date, Saturn's ring, the Moon. Earth is the signal. Not to scale. |
| `mark` | The ARM brand mark in 3D: the 240° arc as a tube, the arm, the sun; the planet is the signal. |
| `probe` | A deep-space probe (illustration, no specific craft): decagonal bus, ribbed dish with its feed (signal), booms, power units, science platform. |
| `earth` | Earth (0xD01) on its desk: tower and three screens, landscape between two portrait. Illustrative models; the main screen is the signal. |
| `sol` | sol (0xS01) as a small server with four bays. Illustrative chassis; the status light is the signal. |

Scenes share `scenes/_util.py` (primitives, and `frame()`, which aims the camera and then fits the projected scene
to the frame with lens shift).

A scene is a Python file with `build(opts) -> camera` that creates meshes (and optionally `META(opts)` for label
anchors and `CREASE` for the crease angle). See `scenes/orrery.py`.

## Next

More scenes as they're needed (each is one Python file), and EngineDraw in more places (empty states, the README).
