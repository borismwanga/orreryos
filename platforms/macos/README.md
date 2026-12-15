# Orrery OS — macOS

The Linux desktop's grammar on a Mac (tested on 0xM13, MacBook M1, macOS 27): kitty with the Orrery colours,
Starship and fastfetch (the same configs as Linux and Windows), Übersicht panels PROCS / SYS / CHRONO / ORBIT, the
Dock hiding, the palette's highlight colour, and an Orrery wallpaper.

## Install

```sh
# once: Homebrew (brew.sh), then the apps and tools the setup checks for
brew install starship fastfetch
brew install --cask kitty ubersicht font-jetbrains-mono
brew install duti            # optional: makes kitty the default terminal

git clone https://github.com/borismwanga/orreryos.git ~/orreryos
bash ~/orreryos/platforms/macos/setup.sh                 # guided: palette, host code, wallpaper
bash ~/orreryos/platforms/macos/setup.sh --uninstall     # everything back as it was
```

Unattended: `setup.sh --palette a --host 0xM13 --wallpaper engine --moving --yes` · `--dry-run` prints what would
change · `--no-dock` leaves the Dock alone · `--no-icons` keeps your folder icons · `--no-terminal` keeps your default
terminal · `--moving` makes the wallpaper move (engine: the planets on the 3D orbits; orrery/flat: the 2D orrery), the
ORBIT panel is then left out (`--keep-orbit` keeps it). Wallpapers: `flat` · `orrery` (2D, today's planet positions) · `engine` (3D) ·
`mark` (3D ARM logo) · `keep`. Homebrew packages are never installed by the setup (D14); it says what's missing.

| Part | How |
|---|---|
| Panels | Übersicht widgets in `~/Library/Application Support/Übersicht/widgets/orrery`; started at login by a LaunchAgent. PROCS (`ps`), SYS (`ps`, `vm_stat`, `netstat`, `pmset`), CHRONO (clock, wttr.in every 30 min), ORBIT (real positions, 1 year = 4 min, CSS animation). A value macOS won't give shows `--` (e.g. the Wi-Fi name without location access). |
| Terminal | kitty: the Linux `kitty.conf` + `src/kitty/macos.conf` (13 pt, title bar kept, Option as Alt); opens centred (`~/.config/kitty/macos-launch-services-cmdline`). Default terminal through `duti`: shell scripts (`.command .sh .tool .zsh .bash`, executables) and `ssh://` `telnet://` links open in kitty; kitty added to the Dock |
| Folder icons | Desktop, Documents, Downloads, Pictures, Music, Movies get the Orrery glyph (512 px) unless they already have a custom icon |
| Moving wallpaper | `moving.jsx`, an Übersicht layer behind the panels: engine data + projection (same as Windows and Plasma), 10 fps, ~3 % of a core on an M1; caption bottom right |
| Prompt, system info | `~/.config/starship.toml`, `~/.config/fastfetch/config.jsonc`; three `# orrery` lines in `~/.zshrc` |
| Dock, colours | `defaults`: Dock auto-hide; highlight = the palette's selection colour; accent graphite (A) or blue (B, C): macOS only offers a fixed set |
| Wallpaper | set through AppKit (no AppleScript permission prompt), every screen, current Space |

Everything changed is recorded in `~/.config/orrery/` (files, previous `defaults` values, previous wallpaper).
