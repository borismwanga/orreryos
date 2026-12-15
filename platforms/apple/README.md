# Orrery OS — Apple

Phase 7. Designs approved 2026-12-13 (`docs/design-system/previews/mobile/overview-{a,b,c}.png`); icons and
wallpapers in `assets/icons/mobile` and `assets/wallpapers`.

## iPhone / iPad widgets (Scriptable)

One script, `scriptable/Orrery.js`, generated from the design tokens (all three palettes inside). No Mac, no
developer account: it runs in the free [Scriptable](https://scriptable.app) app.

| Widget | Shows |
|---|---|
| Home · small / medium / large | `// ORRERY · 0xP61`, the date, a small orrery at today's planet positions (Earth in the accent), `SOL ● 8 / 8 UP` |
| Lock · circular | SOL gauge (`show=sol`, default) or battery (`show=bat`) |
| Lock · rectangular | `// NEXT` calendar event (`show=next`, default) or SOL (`show=sol`) |
| Lock · inline | `SOL 8/8 UP` |

SOL is counted like Orrery Home counts it (services with a probe, up / checked), from Home's public snapshot
(`http://home.sol.lan/api/snapshot`: no login, no addresses). Away from home SOL can't be reached: the widget says
**NO SIGNAL** and when it was last seen, never an old number as if current. Tapping a widget opens Orrery Home.
Widgets refresh about every 15 minutes (iOS decides exactly when).

### Install

1. Install **Scriptable** from the App Store.
2. In Safari on the phone, open
   `https://raw.githubusercontent.com/borismwanga/orreryos/master/platforms/apple/scriptable/Install%20Orrery.js`,
   select all, copy. In Scriptable tap **+**, paste, name it `Install Orrery`, run it (▶). It downloads `Orrery.js`
   (run it again later to update).
3. Run `Orrery` once inside Scriptable and allow Calendar access (for `// NEXT`).
4. Home screen: long-press → **+** → Scriptable → pick a size → long-press the widget → **Edit Widget** →
   Script **Orrery**, When Interacting **Run Script** is not needed (it opens Home), Parameter e.g. `palette=a`.
5. Lock screen: long-press → **Customize** → Lock Screen → add Scriptable widgets → Script **Orrery**, Parameter
   `show=sol`, `show=bat` or `show=next`.

Parameter (all optional, space-separated): `palette=a|b|c` · `host=0xP61` (0xT11 on the iPad) ·
`url=http://home.sol.lan` · `show=sol|bat|next`.

### Build and preview (PC)

```
node platforms/apple/scriptable/build.mjs            # src/Orrery.js + tokens → Orrery.js
node platforms/apple/scriptable/preview.mjs --png    # runs Orrery.js against stand-ins → previews/mobile/widgets-*.png
node platforms/apple/scriptable/preview.mjs --offline --png
```
The preview fetches SOL live; its calendar event and battery level are samples. On iOS the text is SF Mono.

## Still to come

macOS (terminal, Starship, Übersicht widgets, wallpapers, icons) over SSH on the Mac · watchOS (a watch app needs
Xcode: complications later).
