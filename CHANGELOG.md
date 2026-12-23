# Changelog

Releases count in binary: V1, V10, V11 … are redesigns; V1.1, V10.1 … are small updates (D10, D16).

## V1.1 — 2026-12-23

Phase 8, integration and polish. No redesign: the V1 look, everywhere at once, in light too.

### Added
- **Light mode** (D19): every palette A, B, C also on "instrument paper", same roles, every text colour ≥ 4.5:1.
  With mode **auto** (default) Orrery follows the system — Windows' app mode, macOS' appearance, the Plasma colour
  scheme on Linux (Orrery A/B/C Light are installed), the phone's appearance, the browser's `prefers-color-scheme` —
  and switches within seconds: panels, wallpapers (moving ones too), lock screens, icons, terminals (Windows
  Terminal, kitty, Starship, fastfetch), window frames, the web pages, Ariel and the phone widgets. `dark` or `light`
  fixes one. Each setup asks it after the palette.
- **Light icons**: every Orrery icon in ink for light grounds, switched with the mode (Windows folders, desktop
  icons, Explorer's sidebar and pinned shortcuts; macOS folders; the Linux icon theme).
- **Shared settings on SOL** (D17): palette, type, location, units, 12/24 h and bookmarks, edited in Control
  (SETTINGS, behind the login, audited) and read by the panels on every desktop, the homepage, the phone widgets and
  the setups.
- **One guided setup per platform**, the same questions in the same order (host code · palette · mode · wallpaper ·
  moving · the platform's own), every answer also a flag, every setup undone completely.
- **Orrery Health** (D18, proposed): the setup guide and example files with made-up data (`server/health/`); no
  code yet, waiting for the Google Health API logins.

### Changed
- **Typeface: OpenMono Nerd** (SIL OFL 1.1) replaces JetBrains Mono everywhere: desktops, terminals, the web pages,
  Ariel, the NOMAD Control Center and every generated image.
- **Contrast** (step 4): the token build checks every palette, dark and light, and stops below WCAG AA. Captions
  (`muted`) are a step lighter in the dark palettes (A `#7D7D7D`, B `#79838D`, C `#858585`), C's link and header one
  step up with them; placeholders use `muted`.
- **Reduced motion** (step 4): the moving wallpapers stand still, on today's positions, when the system asks
  (Windows' Animation effects, macOS Reduce Motion, Plasma's animation speed Instant, `prefers-reduced-motion`).
- **Performance** (step 5): the moving orrery runs at 5 fps on every desktop (smooth at 1 year = 4 min). Measured:
  Earth's Rainmeter 16–19 % → 10–13 % of one core; the Mac's Übersicht 12.4 % → 9.7 %.
- Windows: `-Colors` no longer forces dark mode unless the mode is fixed to dark.

### Fixed
- Windows: a Rainmeter already running kept a fallback font after OpenMono was installed (it is restarted now).
- Linux and macOS setups: a `$( [ test ] && echo … )` assignment stopped the run under `set -e` when the test was
  false (Linux on a dark system, macOS without a moving wallpaper); a machine without Wi-Fi stopped the Linux setup.

### Known
- **Linux light mode and light icons are tested only in a simulated run** (WSL, stand-ins for the KDE tools): the
  laptop (0xL13) was offline. Run its setup when it's back.
- macOS: Desktop, Documents and Downloads are protected folders; for the folder icons to follow the mode, allow
  Übersicht once when macOS asks. Everything else switches without it.
- Windows: the drive icons (set machine-wide by the optional admin step) stay dark in light mode.
- Phone widgets: Scriptable can't tell a widget its appearance, so the orrery is tinted as one colour and Earth is
  ringed instead of drawn in the accent.
- The NOMAD Control Center on the stick was built before the contrast change: its captions are the V1 grey until
  the next rebuild.
- Earth doesn't wake from the network (see `PROJECT_STATUS.md`).

## V1 — 2026-12

The first release: the Orrery design system (tokens, palettes A/B/C, the panel grammar, the Orrery Engine) on
Windows, Linux, macOS, the web (Orrery Home and Control on SOL), iPhone/iPad widgets and NOMAD.
