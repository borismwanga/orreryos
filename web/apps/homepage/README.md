# Orrery Web — homepage

The new-tab page: chrono + weather, command bar, numbered shortcuts, real-position orbit, SOL reachability, notes.
Built with React + Vite on `@orrery/ui` (`web/packages/ui`), styled only by `design-system/dist/tokens.css`.

## Use it
| How | Steps |
|---|---|
| **New tab (recommended)** | Brave / Chrome / Edge: `brave://extensions` → Developer mode → *Load unpacked* → pick `web/apps/homepage/dist`. Firefox / Zen: `about:debugging` → *Load Temporary Add-on* → `dist/manifest.json` (a signed build is needed to keep it after restart). |
| **On SOL** | Portainer → Stacks → Add stack → *Repository*: this repo, compose path `web/apps/homepage/compose.yaml`. Then an NPM proxy host `orrery.sol.lan` → `192.168.1.41:3010`. |
| **Open the file** | `dist/index.html` directly; service probes to `http://*.sol.lan` work, weather works. |

## Keyboard
`/` focuses the command bar. Type a shortcut name or its number (`07`) → Enter. `g`, `b`, `d`, `w`, `gh`, `yt` +
words search that engine; anything else searches the default engine. Ctrl+Enter opens in a new tab. ↑/↓ choose
among matches, Esc clears.

Commands: `/palette a|b|c`, `/type mono|sans`, `/host 0xD01`, `/engine g|b|d`, `/export` (downloads your settings
as JSON), `/import` (load an edited file), `/reset`.

## Data and its sources
| Block | Source | When it fails |
|---|---|---|
| CHRONO | the computer's clock | — |
| Weather | Open-Meteo (no key), every 30 min | `NO.SIGNAL`, or `STALE nM` with the last values |
| ORBIT | mean orbital elements (J2000), positions for today | — |
| SOL | the browser reaches each `*.sol.lan` service (`no-cors` request), every 60 s | `NO.SIGNAL` per service |
| NOTES | this browser's storage | not saved (private window) |

Proxmox isn't probed: its self-signed certificate makes a browser request fail even when it's up. The SOL panel
shows reachability from *this* browser; real health (CPU, containers, alerts) comes with Orrery Control.

## Develop
```bash
cd web && npm install
npm run dev        # http://localhost:5173
npm run typecheck && npm run build   # writes apps/homepage/dist (committed, so no build is needed to use it)
```
