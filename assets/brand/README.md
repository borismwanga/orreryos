# Orrery Brand — the ARM mark

Chosen 2026-12-10 (option 04 of `docs/design-system/previews/logo-study-v1.html`).
A mechanical orrery seen from above: the sun at the centre, a 240° orbit arc, and a rigid arm carrying the planet.

Regenerate everything with `node assets/brand/build.mjs` (needs Edge or Chrome; set `ORRERY_CHROME` if it isn't found).

| File | Use |
|---|---|
| `svg/orrery-mark-small.svg` | 16–24 px. Thicker line, bigger dots. `currentColor`. |
| `svg/orrery-mark-medium.svg` | 32–64 px. `currentColor`. |
| `svg/orrery-mark-large.svg` | 128 px and up, hairline. `currentColor`. |
| `png/mark-{a,b,c}-{16…512}.png` | Mark alone on transparent, in each palette's `bright` colour. |
| `png/tile-{a,b,c}-{256,512,1024}.png` | App icon: full-bleed palette ground, mark at 62%. The OS applies its own corner mask. |
| `favicon.ico` | 16/32/48/256, palette A tile. Browser tabs, Windows shortcuts. |

## Rules
- Always one colour: the palette's `bright` on its `bg`. No outlines, gradients, glow or drop shadows.
- Pick the master by rendered size; never scale the large hairline version down to 16 px.
- Keep at least 20% of the mark's width as clear space around it.
- Lock-up with text: mark, then `ORRERY OS` in JetBrains Mono, uppercase, letter-spacing 0.08 em, then the version in `muted` (`V1`).
- Motion: the arm may sweep around the arc as a loading indicator (the sun and arc stay still). No motion with reduced-motion settings.
