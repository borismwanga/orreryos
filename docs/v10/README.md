# Orrery OS V10 — direction (proposal, not started)

V10 is the next redesign (D10, D16). This folder keeps everything agreed with the owner on 2026-12-23, so the build
can start from it later. **Nothing here is built yet**: the boards in `mockup/` are a design, and every number on
them is a sample.

- Live mockup (private, Design canvas): https://claude.ai/artifact/4HyRWEQrB4VRLeQet84qRL
- Its source: `mockup/` — one `.dc.html` per board and the canvas layout (`canvas.json`), as last saved on the canvas.
  They are Design Component pages (the canvas's format): open them on the canvas, not as plain HTML.
- Decision: D20 in `docs/architecture/decisions.md`.

## What the owner asked for

- A playful, high-energy FUI look, still clean and minimal, **not flat and empty**.
- References: Westworld (Rehoboam), The Expanse, FUI collections, Tesseract's *Altered State* cover; a text-based
  "thinking" progress bar in the terminal. (The reference images themselves weren't viewable: the mockup works from
  what those productions are known for.)
- Black and white stay the base, with **more palettes and accent colours** and **more 3D marks**.
- A monospace like "Inky Mono" (not identified; the candidates below are on the table).
- Keep every palette, typeface and component in the mockup as an **option**.
- The HOME desktop design already serves the **web Home and Control, and NOMAD**: keep it as it is for those. The
  **terminal** gets its own design (the window you open for something): the TERMINAL board.

## The boards

| Board | What it shows |
|---|---|
| HOME — desktop | A 3D wireframe orrery in the centre (planets on a time-lapse); CHRONO, SYS, PROCS on the left; SOL, NEXT (agenda), HEALTH, the turning mark on the right; **the Ariel line** at the bottom (her live ring, what she is doing with the terminal thinking bar `ariel ⠼ thinking ▰▰▰▱▱▱ 52% · step`, an open underlined prompt with OPEN CALL, her last reply and the key hints SPACE · TALK, ⏎ · ASK, / · CMD). |
| ARIEL — voice call | Owner: "perfect". A black sphere with a faint turning grid inside a ring of 360 radial lines that move with her voice (Rehoboam), peaks in the accent; loose contour rings in the second accent (the *Altered State* layer); states IDLE / LISTENING / THINKING (a sweep arc) / SPEAKING; captions lit word by word; transcript; call details; END CALL. |
| HEALTH — vitals | A **heart** (beating, sliced wireframe) or a **body** (standing wireframe figure, heart marked) inside a circular heart-rate trace — a switch on the board. Vitals with sparklines (a night without SpO2 shows NO.SIGNAL, never 0), sleep hypnogram, activity gauges, training week, diet routine. Made-up data (`server/health/examples`). |
| SYSTEM — design language | 01 accent families (click to try) with their contrast; 02 type (click to try); 03 controls (buttons, toggle, the working AUTO · DARK · LIGHT control, status pills LIVE / STALE / OFF / NO.SIGNAL / WARN / FAULT); 04 progress (terminal blocks, thinking dots, segmented, hairline, radial); 05 3D marks; 06 HUD frame; **07 HOME centrepiece options**. |
| TERMINAL — when you open one | Tabs per session (local zsh, ssh to jupiter, Ariel's logs); the two-line V10 prompt (`╭─ boris @ earth ~/orreryos ⎇ master ✓ · 21:53` / `╰─▸`); coloured output; a live progress line (`⠼ rendering wallpapers ▰▰▰▱▱ 62%`); a context pane (git, machine load, recent commands, an Ariel suggestion); a status line (ZSH · path · branch · exit code · key hints: ? ask Ariel, ⌃T, ⌃⇧D split, ⌃L). In the mockup you can type `help`, `sol`, `orrery`, `? question` or `clear`. |
| iPhone — lock screen | Live 3D orrery wallpaper in the lower half, clock, lock-screen widgets (SOL gauge, NEXT), an Ariel notification, HOLD TO TALK TO ARIEL. |
| iPhone — Ariel call | The Ariel call at phone size: sphere and ring, captions, the four states, mute / end / type. |
| Apple Watch | Two 46 mm faces: the orrery with time, heart rate and SOL; Ariel listening with her caption. |
| iPad — health | HEALTH in landscape, the heart / body switch, vitals, sleep, activity, the week. Opens in light. |

## Options (all kept)

**Accent families** on black and white (dark value / light-mode value; every light value ≥ 4.5:1 on the paper):

| Family | Reference | Accent a | Accent b | Light a | Light b |
|---|---|---|---|---|---|
| SIGNAL | V1 blue | `#7DABCA` | `#E6C97A` | `#2C6690` | `#8A6100` |
| MESA | Westworld | `#FF5A4E` | `#EDE6D8` | `#C42B2B` | `#5E5546` |
| BELTER | The Expanse | `#FFB547` | `#4FD1E0` | `#9A5800` | `#00727F` |
| TESSERACT | *Altered State* | `#A58BFF` | `#FF6FB5` | `#6248D0` | `#B0246F` |
| PULSE | Health | `#4FE3A1` | `#FF8A65` | `#11744D` | `#B4461F` |

**Grounds and greys**, dark / light: ground `#050505` / `#F1F1EE`, text `#e8e8e8` / `#161616`, bright `#ffffff` /
`#000000`, key `#a8a8a8` / `#3D3D3D`, muted `#8a8a8a` / `#5C5C5A`, line `#333333` / `#BDBDB8`, hairline `#1e1e1e` /
`#D8D8D4`, panel `#0b0b0b` / `#FAFAF8`; warn `#E6C97A` / `#8A6100`, danger `#FF5A4E` / `#C42B2B`. Ariel's sphere
stays black in light mode.

**Mode**: dark, light, or auto (follows the device), as in V1.1 (D19).

**Typefaces** (monospace): Martian Mono (the mockup's default: wide, instrument-like), Space Mono, Geist Mono,
Azeret Mono, IBM Plex Mono, and V1's OpenMono for comparison. Still open: the font the owner called "Inky Mono".

**3D marks** (wireframe, hidden lines dimmed): sphere, torus, icosahedron, cube, the Orrery mark (ring, arm,
node). For Health: heart, body.

**HOME centrepiece** (SYSTEM › 07): ORRERY (current), EARTH + MOON, STARSHIP IN ORBIT (a ship on an inclined orbit
with a trail), SATURN (rings), COMET (long ellipse, tail away from the Sun), STATION (solar wings over the Earth's
limb).

**Components**: primary / ghost / danger / icon buttons (44 px targets), toggle, segmented mode control, status
pills, terminal progress (`⠋ fetching ▰▰▰▱▱ 52%`), thinking dots, segmented and hairline bars, radial progress, HUD
frame with corner brackets.

## Rules carried over from V1 / V1.1

- Nothing on a panel is invented: live data, or OFF / STALE / NO.SIGNAL. A missing day is no data, never 0.
- Text ≥ 4.5:1 in every palette and mode (the token build checks it); reduced motion stops every animation.
- Health data never on Home; behind a login; secrets and history never in git (D18).

## Before building

- Choose: the typeface, the accent family (or the set offered), the HOME centrepiece.
- Turn the mockup's colours into tokens (`design-system/tokens`), with the contrast check.
- Orrery Health (D18) still waits for the owner's Google Health API logins and plan (`server/health/README.md`).
