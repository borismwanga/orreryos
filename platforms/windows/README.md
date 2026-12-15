# Orrery OS — Windows 11

The V1 Linux desktop, rebuilt with supported Windows mechanisms. User-level only, nothing in system folders,
fully reversible.

| Piece | How | Source |
|---|---|---|
| Corner panels PROCS · SYS · CHRONO · ORBIT | Rainmeter skins, same grammar and rows as Conky | `src/rainmeter/Orrery/` |
| Terminal | Windows Terminal fragment: profile **Orrery** + schemes **Orrery A/B/C** | generated: `dist/terminal/orrery.json` |
| Prompt | Starship, same config as Linux (only loaded inside the Orrery profile) | `../shared/src/starship.toml` |
| System info | fastfetch, same config as Linux | `../shared/src/fastfetch/config.jsonc` |
| Wallpaper | flat palette ground, or an Orrery image per screen (2D orrery, 3D orrery, 3D ARM logo; portrait screens get the portrait version) | `install.ps1`, images from `assets/wallpapers` |
| Moving wallpaper (optional, `-Moving`) | The chosen wallpaper moves on the main screen; the other screens show the ground. **engine**: the engine's still layer (orbits and the Sun) with the planets, the Moon and Saturn's ring drawn live through the engine camera's projection, from today's real positions, 1 year = 4 min (skin `Moving3D`, ~7 % of one core). **orrery / flat**: the 2D orrery (skin `Backdrop`). ORBIT is left out (`-KeepOrbit` keeps it) | `src/rainmeter/Orrery/Moving3D/`, `Backdrop/` |

## Install
**Double-click `Install Orrery.cmd`.** The guided setup:
1. checks what's installed. **Rainmeter is required**: if it's missing, the setup shows how to install it
   (`winget install Rainmeter.Rainmeter` or rainmeter.net) and stops without changing anything. Starship, Windows
   Terminal and fastfetch are optional.
2. asks the host code (suggested: `0xD01` for a desktop, `0xL…` for a laptop; remembered afterwards),
3. shows the three palettes as colour swatches and asks A, B or C (Enter = A),
4. asks MAIN or SIDES (only when more than one screen is connected),
5. asks the wallpaper: FLAT (the palette's ground: A black `#0A0A0A`, B dark blue `#0A121B`, C charcoal `#121518`),
   ORRERY (2D), ENGINE (3D orrery), MARK (3D ARM logo) or KEEP
   or KEEP, whether to add the **moving orrery** behind the panels, whether to use the **Orrery lock screen**, and
   whether to use the **Orrery icons** and the **Windows colours**, and whether to include the **administrator parts**
   (Windows asks with its own prompt),
6. asks whether to restyle **every** Terminal profile (cmd, PowerShell, WSL) or only the Orrery profile, and
   whether fastfetch should run when the Orrery terminal opens, then runs `install.ps1`.

Portable Rainmeter: set `ORRERY_RAINMETER` to its `Rainmeter.exe` before running the setup.

Without questions (scripts, or to change one setting):

```powershell
# first install: give this machine's host code (see design-system/README.md)
powershell -ExecutionPolicy Bypass -File platforms\windows\install.ps1 -HostCode 0xD01

# later: switch palette or layout (host code is remembered)
powershell -ExecutionPolicy Bypass -File platforms\windows\install.ps1 -Palette c
powershell -ExecutionPolicy Bypass -File platforms\windows\install.ps1 -Layout sides

# remove everything and restore the previous setup
powershell -ExecutionPolicy Bypass -File platforms\windows\uninstall.ps1
```

| Option | Values | Default |
|---|---|---|
| `-Palette` | `a` strict mono · `b` blue · `c` mono + signal | `a` |
| `-Layout` | `main`: four corners of the primary screen · `sides`: PROCS/CHRONO on the leftmost screen, SYS/ORBIT on the rightmost | `main` |
| `-HostCode` | e.g. `0xD01` | remembered |
| `-Wallpaper` | `flat` (palette ground) · `orrery` (2D) · `engine` (3D orrery) · `mark` (3D ARM logo) · `keep` | `flat` |
| `-Moving` | the wallpaper moves (engine: 3D planets on the orbits; orrery/flat: the 2D orrery); leaves the ORBIT panel out. `-Backdrop` is the older name | off |
| `-KeepOrbit` | with `-Moving`, keep the ORBIT panel too | off |
| `-LockScreen` | lock screen (and the blurred sign-in background) shows the orrery still for the palette | off |
| `-Colors` | dark mode + Windows accent from the palette (A: its key grey, B/C: blue); no accent fill on taskbar or title bars | off |
| `-Admin` | also run `admin.ps1` elevated (UAC prompt): Orrery drive icons, sign-in screen without blur | off |
| `-Icons` | Orrery icons on Desktop/Documents/Downloads/Pictures/Music/Videos, This PC, Recycle Bin, Network, user files, and pinned browsers / File Explorer | off |
| `-Terminal` | `all`: Orrery look on every profile via `profiles.defaults` · `orrery`: only the Orrery profile | `all` |
| `-NoFastfetch` | don't run fastfetch when the Orrery terminal opens | off |

Screen positions are measured from the real monitors at install time (physical pixels, taskbar excluded).
After changing monitors, run `install.ps1` again.

## What install.ps1 changes (and backs up first)
All backups and state live in `%USERPROFILE%\.config\orrery\`.
- `Documents\Rainmeter\Skins\Orrery\`, plus Rainmeter layouts `Orrery` and `Orrery-Previous` (your setup before the first install).
- `%LOCALAPPDATA%\Microsoft\Windows Terminal\Fragments\OrreryOS\orrery.json` (profile + schemes), and in
  `settings.json`: the Orrery profile entry, `defaultProfile`, and with `-Terminal all` six keys of
  `profiles.defaults` (colorScheme, font, opacity, useAcrylic, cursorShape, padding). Terminal ranks
  `settings.json` above fragments, so this is the only way your own defaults (e.g. acrylic transparency) don't
  wash out the palette. Previous values are recorded and restored by uninstall or by `-Terminal orrery`.
  Profiles with their own colour settings keep them.
- `%USERPROFILE%\.config\fastfetch\config.jsonc` (an existing non-Orrery config is backed up).
- Wallpaper path and style in `HKCU\Control Panel\Desktop`.
- Icons: `desktop.ini` in your six main folders (originals copied byte for byte), per-user
  `Software\Classes\CLSID\…\DefaultIcon` overrides for the built-in folder entries that File Explorer shows in its
  sidebar and This PC (desktop.ini alone doesn't reach those), HKCU `Explorer\CLSID\…\DefaultIcon`
  overrides for the desktop icons, and the icon of pinned taskbar shortcuts. Store apps (Settings, Terminal) and
  drives (needs admin) keep their icons. If some icons stay cached, sign out and back in.
- Lock screen picture (WinRT `LockScreen` API, per user). The previous picture is copied to the backup folder;
  if Windows Spotlight was on, uninstall turns it back on. Windows' own clock and fonts stay on top of the image.

## Notes
- **Folder icons, known limit:** Windows resolves the Orrery icon for Desktop, Documents, Downloads, Pictures, Music
  and Videos (desktop.ini, shell entries and, with `-Admin`, the KnownFolder definitions all point to it), and it
  shows in your user folder, file dialogs and shortcuts. Windows 11's new File Explorer **Home page and sidebar**
  still draw their own built-in icons for Downloads, Documents, Pictures, Music and Videos; there's no supported
  way to change those. Desktop, This PC and the drives do change there.
- **Terminal icon:** the Orrery tab uses a plain PNG (`assets/icons/png`), because Windows Terminal doesn't show
  PNG-compressed `.ico` files. The **taskbar** icon of Windows Terminal belongs to its Store package and can't be
  changed, not even as administrator (editing a signed package breaks it and updates overwrite it).
- **Administrator parts** live in `admin.ps1` and run only after the UAC prompt: drive icons
  (`HKLM\…\Explorer\DriveIcons`), known-folder icons (`HKLM\…\Explorer\FolderDescriptions\{id}\Icon`) and `DisableAcrylicBackgroundOnLogon` (sharp sign-in screen). Originals go to
  `admin.json`; `uninstall.ps1` restores them through the same prompt.
- Rainmeter reads Unicode only from UTF-16 LE files, so the installer converts `.ini`/`.inc` from the UTF-8 sources.
- Rainmeter values passed into Lua use the nested form `[&mMeasure:]`, not `[mMeasure:]`.
- **No GPU row:** Rainmeter's UsageMonitor plugin has no total for GPU engines, and its wildcard filter doesn't
  match. A per-instance reading would not equal Task Manager's figure, so the row stays out until there is a
  correct source.
- Weather comes from wttr.in (located by IP, no key) every 30 minutes; on failure the caption reads `NO.SIGNAL`.
- When starting Windows Terminal from a script, `;` separates *Terminal* commands (new tab). Escape it as `\;`.

## Verified on 0xD01 (2026-12-10)
Windows 11 Pro 26H2, Rainmeter 4.5.28, Starship (winget), fastfetch 2.71, Windows Terminal 1.25; main screen
2560×1440 + two portrait 1080×1920. Palette A, layout `main`: every panel shows live values; Terminal accepted
the Orrery profile as default. Palettes B/C and the `sides` layout are generated but not yet viewed on screen.

## Window frames (like the Linux desktop)

`install.ps1 -Frames` (or answer Y in `Install Orrery.cmd`), or on its own:

```powershell
powershell -ExecutionPolicy Bypass -File platforms\windows\frames.ps1            # palette from the last install
powershell -ExecutionPolicy Bypass -File platforms\windows\frames.ps1 -Uninstall
```

- **Frames:** every window gets a 1 px frame in the palette, the accent on the focused one and the line colour on
  the others; standard title bars take the palette ground. A small helper (`frames\orrery-frames.ps1`) starts at
  sign-in from `Startup\Orrery Frames.vbs`; it uses Windows' own window API (DWM border, caption and text colours)
  and event hooks, so it idles between focus changes. Apps that draw their own title bar (Brave, VS Code, Terminal)
  keep it but get the frame. Fullscreen windows (games) are left alone. Windows can't remove title bars.
- **Windows Terminal** opens centred at about 62 % x 65 % of the main screen (like kitty on Linux).
- **Win + drag** moves and **Win + right-drag** resizes, through AltSnap if it is installed
  (`winget install AltSnap.AltSnap`, then run `frames.ps1` again). The script configures it, never installs it.

Tested on Earth (0xD01), 2026-12-15: a new unfocused window measured `#2C3237` (line), the focused window `#7DABCA`
(accent), palette C; the helper uses ~0.4 s CPU in total.
