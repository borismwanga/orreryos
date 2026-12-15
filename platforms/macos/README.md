# Orrery OS — macOS

The Linux desktop's grammar on a Mac (tested on 0xM13, MacBook M1, macOS 27): kitty with the Orrery colours,
Starship and fastfetch (the same configs as Linux and Windows), Übersicht panels PROCS / SYS / CHRONO / ORBIT, the
Dock hiding, the palette's highlight colour, and an Orrery wallpaper.

## Install

```sh
# once: Homebrew (brew.sh), then the apps and tools the setup checks for
brew install starship fastfetch
brew install --cask kitty ubersicht font-jetbrains-mono

git clone https://github.com/borismwanga/orreryos.git ~/orreryos
bash ~/orreryos/platforms/macos/setup.sh                 # guided: palette, host code, wallpaper
bash ~/orreryos/platforms/macos/setup.sh --uninstall     # everything back as it was
```

Unattended: `setup.sh --palette a --host 0xM13 --wallpaper engine --yes` · `--dry-run` prints what would change ·
`--no-dock` leaves the Dock alone. Wallpapers: `flat` · `orrery` (2D, today's planet positions) · `engine` (3D) ·
`mark` (3D ARM logo) · `keep`. Homebrew packages are never installed by the setup (D14); it says what's missing.

| Part | How |
|---|---|
| Panels | Übersicht widgets in `~/Library/Application Support/Übersicht/widgets/orrery`; started at login by a LaunchAgent. PROCS (`ps`), SYS (`ps`, `vm_stat`, `netstat`, `pmset`), CHRONO (clock, wttr.in every 30 min), ORBIT (real positions, 1 year = 4 min, CSS animation). A value macOS won't give shows `--` (e.g. the Wi-Fi name without location access). |
| Terminal | kitty: the Linux `kitty.conf` + `src/kitty/macos.conf` (13 pt, title bar kept, Option as Alt) |
| Prompt, system info | `~/.config/starship.toml`, `~/.config/fastfetch/config.jsonc`; three `# orrery` lines in `~/.zshrc` |
| Dock, colours | `defaults`: Dock auto-hide; highlight = the palette's selection colour; accent graphite (A) or blue (B, C): macOS only offers a fixed set |
| Wallpaper | set through AppKit (no AppleScript permission prompt), every screen, current Space |

Everything changed is recorded in `~/.config/orrery/` (files, previous `defaults` values, previous wallpaper).
