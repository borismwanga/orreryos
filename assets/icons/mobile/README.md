# Orrery mobile icons — iOS / iPadOS

35 app icons × palettes A, B, C, 1024 × 1024 PNG (`a/`, `b/`, `c/`). Contact sheet: `contact-sheet.png`.
Built by `node assets/icons/build-mobile.mjs` from the same glyphs as the desktop pack (`assets/icons/glyphs.mjs`,
plus `MOBILE_GLYPHS` for phone, maps, weather, clock, calendar, reminders, health, wallet, shortcuts, calculator,
contacts, watch, podcasts, fitness).

Layout references with these icons and the mobile wallpapers: `docs/design-system/previews/mobile/overview-{a,b,c}.png`.

## What Apple lets us change

| Device | Icons | Wallpaper | Clock |
|---|---|---|---|
| iPhone / iPad | Not directly. Each icon goes on the home screen as a **Shortcuts bookmark** that opens the app | Yes: `assets/wallpapers/mobile/` | Lock screen: Apple's fonts only, but its colour can be the palette accent |
| Apple Watch | **No.** watchOS has no way to change app icons | Photos face: `orrery-*-416x496.png` | The face's own fonts and tint |

So the pack is for iPhone and iPad. The watch gets the orrery as a Photos face, with the tint set to the accent.

## Put an icon on the home screen (iPhone / iPad)

1. Copy the icons you want to the device (AirDrop, or iCloud Drive → Photos).
2. **Shortcuts** app → **+** → **Add Action** → **Open App** → pick the app.
3. Tap the shortcut name at the top → **Add to Home Screen**.
4. Tap the icon under *Home Screen Name and Icon* → **Choose Photo** (or *Choose File*) → pick the PNG.
5. Name it like the app, tap **Add**. Then move the original app off the home screen (long-press → *Remove App* →
   **Remove from Home Screen**, which keeps the app in the App Library).

Shortcuts opens the app directly; on recent iOS versions there's no banner. Widgets keep Apple's look; an Orrery
widget needs its own app (Phase 7).

## Files

| File | App | Glyph |
|---|---|---|
| `phone.png` · `messages.png` · `mail.png` · `safari.png` · `camera.png` · `photos.png` · `music.png` | Apple apps | phone · chat · mail · browser · camera · pictures · music |
| `maps.png` · `weather.png` · `clock.png` · `calendar.png` · `notes.png` · `reminders.png` · `settings.png` | Apple apps | same names |
| `app-store.png` · `files.png` · `health.png` · `wallet.png` · `home.png` · `shortcuts.png` · `calculator.png` | Apple apps | store · folder · health · wallet · home · shortcuts · calculator |
| `contacts.png` · `watch.png` · `podcasts.png` · `fitness.png` · `tv.png` · `find-my.png` · `passwords.png` | Apple apps | contacts · watch · podcasts · fitness · videos · search · lock |
| `termius.png` · `parsec.png` · `code.png` · `games.png` · `downloads.png` | SOL devices | terminal · computer · code · game · downloads |
| `orrery-home.png` · `orrery-control.png` | `home.sol.lan` · `control.sol.lan` as web bookmarks | orrery · network |

`APPS` in `build-mobile.mjs` holds the list; add a line there to make another icon.
