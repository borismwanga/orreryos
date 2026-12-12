# Orrery icons

26 line glyphs on a 24-unit grid: square caps, mitre joins, one **signal** element per icon drawn in the palette's
accent (the download arrow, the camera lens, the planet). In palette A the accent is white, so A stays monochrome.
See `contact-sheet.png`.

```bash
node assets/icons/build.mjs     # needs Edge or Chrome; ~40 s
```

| Output | Use |
|---|---|
| `glyphs.mjs` | the drawings (source of truth); platforms map their slots to these names |
| `svg/<name>.svg` | `currentColor` masters; the signal uses `var(--o-accent, currentColor)` for the web |
| `ico/{a,b,c}/<name>.ico` | Windows: 16, 20, 24, 32, 40, 48, 64, 96, 128, 256 px in one file |
| `png/{a,b,c}/<name>-{32,48,256}.png` | plain PNGs: Windows Terminal profile icons, web |
| `contact-sheet.png` | review sheet: every glyph at 64 / 32 / 16 px in the three palettes |

Line weight follows the rendered size: 1.25 px up to 48 px, then size ÷ 48 (max 5 px), so small icons stay crisp
and large ones stay thin. The glyphs are light-on-dark, made for dark mode.

Glyphs: folder, documents, downloads, pictures, music, videos, desktop, computer, home, recycle-empty,
recycle-full, network, drive, terminal, browser, settings, camera, mail, code, chat, game, store, notes, search,
lock, orrery.
