#!/usr/bin/env bash
# ORRERY OS — macOS setup (Apple Silicon or Intel, macOS 14+). Like the Linux setup (D14): guided, checks what it
# needs and says how to install it, never installs packages itself, records everything it changes.
#
#   bash platforms/macos/setup.sh                                   guided (asks palette, host code, wallpaper)
#   bash platforms/macos/setup.sh --palette a --mode auto --host 0xM13 --wallpaper engine --yes      unattended
#   bash platforms/macos/setup.sh --uninstall                       put everything back as it was
#   add --dry-run to print what would change · --no-dock leaves the Dock alone · --no-icons keeps your folder icons ·
#   --no-terminal leaves the default terminal alone · --moving makes the wallpaper move (engine: 3D, orrery/flat: 2D;
#   the ORBIT panel is then left out, --keep-orbit keeps it) · --mode auto|dark|light: light mode (V1.1, D19), auto
#   follows macOS' appearance (panels, wallpaper and highlight through orrery-mode.sh, kitty and new shells by
#   themselves); dark or light fixes Orrery's look without changing macOS
#
# Installs: kitty config (Linux colours + Mac overrides, opens centred), kitty as the default terminal (shell scripts,
# ssh:// links, in the Dock; needs duti), Starship and fastfetch configs (shared with Linux and Windows), Übersicht
# panels PROCS / SYS / CHRONO / ORBIT (started at login), zsh lines, Dock auto-hide, the palette's highlight colour,
# Orrery folder icons, and the wallpaper: flat · orrery (2D) · engine (3D orrery) · mark (3D ARM logo) · keep.
# State and backups: ~/.config/orrery/ (manifest of every file written, previous settings, backups).
# Written for the bash 3.2 that ships with macOS.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
STATE="$HOME/.config/orrery"
BACKUP="$STATE/backup"
MANIFEST="$STATE/files.tsv"       # path <TAB> 1 if it existed before (backed up) / 0 if new
SETTINGS="$STATE/settings.tsv"    # kind <TAB> domain <TAB> key <TAB> type <TAB> previous value (__absent__)
CHOICES="$STATE/choices"
UB_WIDGETS="$HOME/Library/Application Support/Übersicht/widgets"
AGENT="$HOME/Library/LaunchAgents/org.orreryos.ubersicht.plist"

# the shared settings on SOL (D17), read by the panels: plain HTTP on the LAN (the settings aren't secret)
SETTINGS_URL="${ORRERY_SETTINGS_URL:-http://192.168.1.41:3012/api/settings}"
PALETTE="" MODE="" HOST="" WALL="" MOVING="" YES=0 DRY=0 UNINSTALL=0 DOCK=1 ICONS=1 TERMDEF=1 KEEP_ORBIT=0
while [ $# -gt 0 ]; do
  case "$1" in
    --palette) PALETTE="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --host) HOST="$2"; shift 2 ;;
    --wallpaper) WALL="$2"; shift 2 ;;
    --yes|-y) YES=1; shift ;;
    --dry-run) DRY=1; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    --no-dock) DOCK=0; shift ;;
    --no-icons) ICONS=0; shift ;;
    --no-terminal) TERMDEF=0; shift ;;
    --moving) MOVING=1; shift ;;
    --still) MOVING=0; shift ;;
    --keep-orbit) KEEP_ORBIT=1; shift ;;
    -h|--help) sed -n 2,17p "$0"; exit 0 ;;
    *) echo "unknown option $1 (see --help)" >&2; exit 2 ;;
  esac
done

# ── output ───────────────────────────────────────────────────────────────────
hdr()  { printf '\n\033[97m// %s\033[0m\n\033[90m────────────────────────────────────────\033[0m\n' "$*"; }
ok()   { printf '\033[97m  OK   \033[0m%s\n' "$*"; }
info() { printf '\033[90m  ──   \033[0m%s\n' "$*"; }
warn() { printf '\033[93m  WARN \033[0m%s\n' "$*"; }
die()  { printf '\033[91m  FAIL \033[0m%s\n' "$*" >&2; exit 1; }
run()  { if [ "$DRY" = 1 ]; then echo "  DRY  $*"; else "$@"; fi; }
upper() { printf '%s' "$1" | tr '[:lower:]' '[:upper:]'; }

# ── records ──────────────────────────────────────────────────────────────────
record_file() {   # back up a path once, before the first change
  local p="$1"
  [ -f "$MANIFEST" ] && grep -qF -- "$p	" "$MANIFEST" && return 0
  if [ -e "$p" ]; then
    run mkdir -p "$BACKUP$(dirname "$p")"
    run cp -a "$p" "$BACKUP$p"
    [ "$DRY" = 1 ] || printf '%s\t1\n' "$p" >> "$MANIFEST"
  else
    [ "$DRY" = 1 ] || printf '%s\t0\n' "$p" >> "$MANIFEST"
  fi
}
put() {           # text file, with the machine's values filled in
  record_file "$2"
  run mkdir -p "$(dirname "$2")"
  if [ "$DRY" = 1 ]; then echo "  DRY  write $2"; return; fi
  sed -e "s|__HOST__|$HOST|g" -e "s|__KITTY_W__|$KITTY_W|g" -e "s|__KITTY_H__|$KITTY_H|g" -e "s|__SETTINGS_URL__|$SETTINGS_URL|g" "$1" > "$2"
}
put_text() {      # several sources concatenated into one file
  local dest="$1"; shift
  record_file "$dest"
  run mkdir -p "$(dirname "$dest")"
  if [ "$DRY" = 1 ]; then echo "  DRY  write $dest"; return; fi
  cat "$@" | sed -e "s|__HOST__|$HOST|g" -e "s|__KITTY_W__|$KITTY_W|g" -e "s|__KITTY_H__|$KITTY_H|g" > "$dest"
}
dset() {          # defaults write, with the previous value recorded once: dset <domain> <key> <type> <value>
  local d="$1" k="$2" t="$3" v="$4" old
  if ! grep -qF -- "defaults	$d	$k	" "$SETTINGS" 2>/dev/null; then
    old=$(defaults read "$d" "$k" 2>/dev/null) || old=__absent__
    [ "$DRY" = 1 ] || printf 'defaults\t%s\t%s\t%s\t%s\n' "$d" "$k" "$t" "$old" >> "$SETTINGS"
  fi
  run defaults write "$d" "$k" "-$t" "$v"
}

# wallpaper through AppKit (no AppleScript, so no permission prompt): every screen, current Space
jxa() { osascript -l JavaScript -e "$1"; }
wall_get() { jxa 'ObjC.import("AppKit"); const u = $.NSWorkspace.sharedWorkspace.desktopImageURLForScreen($.NSScreen.mainScreen); u.isNil() ? "" : u.path.js'; }
wall_set() {      # wall_set <main screen image> [<other screens' image>]
  run jxa "ObjC.import(\"AppKit\"); const ws = \$.NSWorkspace.sharedWorkspace, s = \$.NSScreen.screens;
    const a = \$.NSURL.fileURLWithPath(\"$1\"), b = \$.NSURL.fileURLWithPath(\"${2:-$1}\");
    for (let i = 0; i < s.count; i++) ws.setDesktopImageURLForScreenOptionsError(i === 0 ? a : b, s.objectAtIndex(i), \$({}), null); \"ok\"" >/dev/null
}
# a folder's custom icon (Finder): set from an image, or cleared with no image
icon_set() { run jxa "ObjC.import(\"AppKit\"); const i = \$.NSImage.alloc.initWithContentsOfFile(\"$2\"); \$.NSWorkspace.sharedWorkspace.setIconForFileOptions(i, \"$1\", 0)" >/dev/null; }
icon_clear() { run jxa "ObjC.import(\"AppKit\"); \$.NSWorkspace.sharedWorkspace.setIconForFileOptions(\$(), \"$1\", 0)" >/dev/null; }
DUTI=$(command -v duti || ls /opt/homebrew/bin/duti /usr/local/bin/duti 2>/dev/null | head -1 || true)
# the Dock's kept apps: add or remove one (by its path), through a copy of the Dock's settings
dock_add() {
  run defaults write com.apple.dock persistent-apps -array-add "<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>file://$1/</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>"
}
dock_remove() {
  [ "$DRY" = 1 ] && { echo "  DRY  remove $1 from the Dock"; return; }
  local f; f=$(mktemp -t orrery-dock).plist
  defaults export com.apple.dock "$f"
  local n i; n=$(/usr/libexec/PlistBuddy -c "Print :persistent-apps" "$f" 2>/dev/null | grep -c "_CFURLString =" || true)
  i=$(( n - 1 ))
  while [ "$i" -ge 0 ]; do
    case "$(/usr/libexec/PlistBuddy -c "Print :persistent-apps:$i:tile-data:file-data:_CFURLString" "$f" 2>/dev/null)" in
      *"$1"*) /usr/libexec/PlistBuddy -c "Delete :persistent-apps:$i" "$f" ;;
    esac
    i=$(( i - 1 ))
  done
  defaults import com.apple.dock "$f"; rm -f "$f"
}

reload_ui() {
  [ "$DRY" = 1 ] && return
  pkill -f "bersicht.app/Contents/MacOS/" 2>/dev/null || true   # -x misses: the name has a decomposed Ü
  sleep 1
  [ -d "/Applications/Übersicht.app" ] && [ -d "$UB_WIDGETS/orrery" ] && { open -g -a "Übersicht" || true; }
  killall Dock 2>/dev/null || true
}

# ══ uninstall ════════════════════════════════════════════════════════════════
if [ "$UNINSTALL" = 1 ]; then
  hdr "ORRERY.UNINSTALL — MACOS"
  [ -f "$MANIFEST" ] || { ok "nothing recorded: Orrery is not installed for $USER"; exit 0; }
  if [ -f "$AGENT" ]; then run launchctl bootout "gui/$(id -u)" "$AGENT" 2>/dev/null || true; fi
  # files, newest first
  tail -r "$MANIFEST" | while IFS="	" read -r p existed; do
    [ -n "$p" ] || continue
    run rm -rf "$p"
    if [ "$existed" = 1 ] && [ -e "$BACKUP$p" ]; then run cp -a "$BACKUP$p" "$p"; fi
  done
  ok "files restored ($(wc -l < "$MANIFEST" | tr -d ' ') paths)"
  if [ -f "$SETTINGS" ]; then
    while IFS="	" read -r kind d k t old; do
      case "$kind" in
        defaults) if [ "$old" = __absent__ ]; then run defaults delete "$d" "$k" 2>/dev/null || true; else run defaults write "$d" "$k" "-$t" "$old"; fi ;;
        wallpaper) [ -n "$old" ] && [ -e "$old" ] && wall_set "$old" ;;
        handler) [ -n "$DUTI" ] && [ "$old" != __absent__ ] && { if [ "$d" = url ]; then run "$DUTI" -s "$old" "$k"; else run "$DUTI" -s "$old" "$k" all; fi; } ;;
        docktile) dock_remove "$k" ;;
        icon) icon_clear "$k" ;;
      esac
    done < "$SETTINGS"
    ok "settings restored (Dock, highlight colour, default terminal, folder icons, wallpaper)"
  fi
  [ -f "$HOME/.zshrc" ] && run sed -i '' '/# orrery$/d' "$HOME/.zshrc" && ok "Orrery lines removed from ~/.zshrc"
  run pkill -f "bersicht.app/Contents/MacOS/" 2>/dev/null || true   # -x misses: the name has a decomposed Ü
  [ "$DRY" = 1 ] || killall Dock 2>/dev/null || true
  run rm -rf "$STATE"
  info "Homebrew packages stay installed (brew uninstall --cask ubersicht kitty; brew uninstall starship fastfetch)"
  printf '\n\033[97m// ORRERY.UNINSTALL — COMPLETE\033[0m\n'
  exit 0
fi

# ══ install ══════════════════════════════════════════════════════════════════
hdr "ORRERY.SETUP — MACOS"
miss=""
[ -d "/Applications/kitty.app" ] || miss="$miss kitty"
[ -d "/Applications/Übersicht.app" ] || miss="$miss ubersicht"
cask="$miss"
fmiss=""
for c in starship fastfetch; do command -v "$c" >/dev/null || [ -x "/opt/homebrew/bin/$c" ] || [ -x "/usr/local/bin/$c" ] || fmiss="$fmiss $c"; done
if [ -n "$cask$fmiss" ]; then
  [ -n "$cask" ] && info "brew install --cask$cask"
  [ -n "$fmiss" ] && info "brew install$fmiss"
  die "missing:$cask$fmiss   (install with Homebrew, then run this again)"
fi
ok "required apps and tools present"

[ -f "$CHOICES" ] && . "$CHOICES"
# default palette: this machine's earlier choice, else the shared one on SOL (D17), else A
shared_palette=$(curl -s --max-time 3 "${ORRERY_SETTINGS_URL:-http://192.168.1.41:3012/api/settings}" 2>/dev/null | grep -o '"palette":"[abc]"' | cut -d'"' -f4)
PALETTE="${PALETTE:-${prev_palette:-${shared_palette:-a}}}"
MODE="${MODE:-${prev_mode:-auto}}"
HOST="${HOST:-${prev_host:-0xM13}}"
WALL="${WALL:-${prev_wall:-flat}}"
ask() {   # ask <var> <question> <allowed regex>
  local var="$1" q="$2" re="$3" ans cur
  eval "cur=\$$var"
  while true; do
    read -r -p "  $q [$cur] " ans || true
    ans="${ans:-$cur}"
    if printf '%s' "$ans" | grep -qE "^($re)$"; then eval "$var=\$ans"; return; fi
    echo "    → one of: $(printf '%s' "$re" | sed 's/|/, /g')"
  done
}
# the guided questions, in the same order on every platform: host code, palette, wallpaper, moving, then this
# platform's own (yes/no). Each answer is also a flag; a flag or an earlier answer is the default.
if [ "$YES" = 0 ] && [ -t 0 ]; then
  echo "  Host code: shown in every panel header (M = Mac, then the screen size, e.g. 0xM13)"
  ask HOST "Host code?" "0x[A-Z][0-9A-Z]{1,5}"
  echo "  Palettes: a strict mono (default) · b blue · c mono + signal"
  ask PALETTE "Palette?" "a|b|c"
  echo "  Mode: auto (dark or light as macOS is set: System Settings → Appearance) · dark · light"
  ask MODE "Mode?" "auto|dark|light"
  echo "  Wallpaper: flat (palette ground) · orrery (2D, today's planet positions) · engine (3D orrery) ·"
  echo "             mark (3D ARM logo) · keep"
  ask WALL "Wallpaper?" "flat|orrery|engine|mark|keep"
  if printf '%s' "$WALL" | grep -qE '^(flat|orrery|engine|mark)$'; then
    case "$WALL" in
      engine) what='the planets travel along the 3D orbits (time-lapse, 1 year = 4 min); the ORBIT panel is then left out' ;;
      mark)   what='the 3D mark turns slowly' ;;
      *)      what='the 2D orrery turns (time-lapse, 1 year = 4 min); the ORBIT panel is then left out' ;;
    esac
    echo "  It can move: $what."
    MV=$( [ "${MOVING:-${prev_moving:-0}}" = 1 ] && echo y || echo n ); ask MV "Make it move? (y/n)" "y|n"
    [ "$MV" = y ] && MOVING=1 || MOVING=0
  fi
  echo "  Dock: hides until the pointer reaches it; kitty is added to it"
  YN=$( [ "$DOCK" = 1 ] && echo y || echo n ); ask YN "Set up the Dock? (y/n)" "y|n"; [ "$YN" = y ] && DOCK=1 || DOCK=0
  echo "  Folder icons: Orrery glyphs on Desktop, Documents, Downloads, Pictures, Music, Movies"
  YN=$( [ "$ICONS" = 1 ] && echo y || echo n ); ask YN "Use the Orrery icons? (y/n)" "y|n"; [ "$YN" = y ] && ICONS=1 || ICONS=0
  echo "  Default terminal: shell scripts and ssh:// links open in kitty (needs duti)"
  YN=$( [ "$TERMDEF" = 1 ] && echo y || echo n ); ask YN "Make kitty the default terminal? (y/n)" "y|n"; [ "$YN" = y ] && TERMDEF=1 || TERMDEF=0
fi
MOVING="${MOVING:-${prev_moving:-0}}"
if [ "$MOVING" = 1 ] && [ "$WALL" = keep ]; then info "--moving needs an Orrery wallpaper: keep stays as it is"; MOVING=0; fi
# a moving orrery shows what ORBIT shows; the turning mark doesn't, so ORBIT stays with it
ORBIT=1; [ "$MOVING" = 1 ] && [ "$KEEP_ORBIT" = 0 ] && [ "$WALL" != mark ] && ORBIT=0
printf '%s' "$PALETTE" | grep -qE '^(a|b|c)$' || die "palette must be a, b or c"
printf '%s' "$MODE" | grep -qE '^(auto|dark|light)$' || die "mode must be auto, dark or light"
printf '%s' "$WALL" | grep -qE '^(flat|orrery|engine|mark|keep)$' || die "wallpaper must be flat, orrery, engine, mark or keep"
DIST="$HERE/dist/palette-$PALETTE"
LDIST="$REPO/platforms/linux/dist/palette-$PALETTE/rice"
DISTL="$HERE/dist/palette-$PALETTE-light"
LDISTL="$REPO/platforms/linux/dist/palette-$PALETTE-light/rice"
[ -d "$DIST" ] && [ -d "$LDIST" ] && [ -d "$DISTL" ] && [ -d "$LDISTL" ] || die "missing $DIST(-light) (run: node design-system/build/build.mjs)"
# the mode shown now: macOS' appearance when auto
if [ "$MODE" = auto ]; then defaults read -g AppleInterfaceStyle 2>/dev/null | grep -q Dark && NOW=dark || NOW=light; else NOW="$MODE"; fi

# kitty opens at ~62 % x 65 % of the main screen, in cells (13 pt OpenMono Nerd: ~7.8 x 17.2 pt per cell)
SCREEN=$(jxa 'ObjC.import("AppKit"); const f = $.NSScreen.mainScreen.frame; Math.round(f.size.width) + "x" + Math.round(f.size.height)' 2>/dev/null || echo 1440x900)
KITTY_W="$(( ${SCREEN%x*} * 62 / 100 * 10 / 78 ))c"
KITTY_H="$(( ${SCREEN#*x} * 65 / 100 * 10 / 172 ))c"
# and where its first window goes, centred (window ≈ cells + 13 pt padding each side + a 28 pt title bar)
KW=$(( ${KITTY_W%c} * 78 / 10 + 26 )); KH=$(( ${KITTY_H%c} * 172 / 10 + 26 + 28 ))
KITTY_POS="$(( (${SCREEN%x*} - KW) / 2 ))x$(( (${SCREEN#*x} - KH) / 2 ))"
yn() { [ "$1" = 1 ] && echo yes || echo no; }
info "host $HOST · palette $PALETTE · mode $MODE$( [ "$MODE" = auto ] && echo " (now $NOW)") · wallpaper $WALL$( [ "$MOVING" = 1 ] && echo ', moving')$( [ "$ORBIT" = 1 ] || echo ' (no ORBIT panel)') · dock $(yn "$DOCK") · icons $(yn "$ICONS") · default terminal $(yn "$TERMDEF") · screen ${SCREEN} pt"
if [ "$YES" = 0 ] && [ -t 0 ]; then read -r -p "  Apply? [Y/n] " go || true; case "${go:-y}" in [Yy]*) ;; *) exit 0 ;; esac; fi

[ "$DRY" = 1 ] || mkdir -p "$STATE"

hdr "FILES"
put_text "$HOME/.config/kitty/kitty.conf" "$LDIST/kitty/kitty.conf" "$DIST/kitty/macos.conf"
# kitty's colours (theme.conf, included by kitty.conf); with auto, kitty itself switches between the .auto.conf files
if [ "$NOW" = light ]; then put "$LDISTL/kitty/theme.conf" "$HOME/.config/kitty/theme.conf"; else put "$LDIST/kitty/theme.conf" "$HOME/.config/kitty/theme.conf"; fi
for m in dark light; do
  a="$HOME/.config/kitty/$m-theme.auto.conf"
  if [ "$MODE" = auto ]; then
    if [ "$m" = light ]; then put "$LDISTL/kitty/theme.conf" "$a"; else put "$LDIST/kitty/theme.conf" "$a"; fi
  elif [ -e "$a" ]; then record_file "$a"; run rm -f "$a"; fi
done
put "$DIST/starship.toml" "$HOME/.config/starship.toml"
put "$DISTL/starship.toml" "$STATE/starship-light.toml"
put "$DISTL/fastfetch/config.jsonc" "$STATE/fastfetch-light.jsonc"
# OpenMono Nerd (SIL OFL 1.1) for this user: kitty, the panels, every app
for w in Regular Bold; do record_file "$HOME/Library/Fonts/OpenMonoNerd-$w.ttf"; run cp "$REPO/design-system/fonts/OpenMonoNerd-$w.ttf" "$HOME/Library/Fonts/"; done
put "$DIST/fastfetch/config.jsonc" "$HOME/.config/fastfetch/config.jsonc"
# the panels in both modes, in ~/.config/orrery/mode/<dark|light>/; orrery-mode.sh copies one set into Übersicht
SETS="$STATE/mode"
widget_set() {    # widget_set <dark|light>: the widgets (and the turning mark's frames) for that mode
  local m="$1" d="$SETS/$1" src="$DIST" pal="$PALETTE" w
  [ "$m" = light ] && { src="$DISTL"; pal="$PALETTE-light"; }
  run rm -rf "$d"; run mkdir -p "$d"
  for w in procs sys chrono; do put "$src/ubersicht/orrery/$w.jsx" "$d/$w.jsx"; done
  [ "$ORBIT" = 1 ] && put "$src/ubersicht/orrery/orbit.jsx" "$d/orbit.jsx"
  if [ "$MOVING" = 1 ]; then
    # the moving wallpaper's live layer, with the engine data (projection, planets) above the template
    if [ "$DRY" = 1 ]; then echo "  DRY  write $d/moving.jsx ($mmode)"; else
      { if [ "$mmode" = engine ]; then printf 'const D = '; cat "$J"; printf ';\n'; else printf 'const D = null;\n'; fi
        sed "s/__MODE__/$mmode/" "$src/ubersicht/orrery/moving.jsx"; } > "$d/moving.jsx"
    fi
    if [ "$mmode" = mark ]; then
      T="$REPO/assets/wallpapers/engine/mark-turn/$pal"
      [ -f "$T/frame-47.png" ] || die "missing $T (node engine/turntable.mjs)"
      run mkdir -p "$d/turn"; run cp "$T"/frame-*.png "$d/turn/"
    fi
  fi
  # the text selection colour, from that mode's kitty colours
  local lr="$LDIST"; [ "$m" = light ] && lr="$LDISTL"
  [ "$DRY" = 1 ] || printf '%s Other\n' "$(rgb01 "$(grep -m1 '^selection_background' "$lr/kitty/theme.conf" | awk '{print $2}')")" > "$d/highlight"
}
rgb01() { printf '%s' "$1" | sed 's/#//' | awk '{printf "%.4f %.4f %.4f", ("0x" substr($0,1,2))/255, ("0x" substr($0,3,2))/255, ("0x" substr($0,5,2))/255}'; }
case "$WALL" in engine) mmode=engine ;; mark) mmode=mark ;; *) mmode=orrery ;; esac
J="$REPO/assets/wallpapers/engine/orrery3d-moving-3840x2160.json"
[ "$MOVING" = 1 ] && [ "$mmode" != orrery ] && [ ! -f "$J" ] && die "missing $J (node engine/wallpapers.mjs --moving)"
widget_set dark; widget_set light
# what the sets will put in Übersicht's folder (recorded for uninstall), and what they leave out
for w in procs sys chrono; do record_file "$UB_WIDGETS/orrery/$w.jsx"; done
if [ "$ORBIT" = 1 ]; then record_file "$UB_WIDGETS/orrery/orbit.jsx"
elif [ -e "$UB_WIDGETS/orrery/orbit.jsx" ]; then record_file "$UB_WIDGETS/orrery/orbit.jsx"; run rm -f "$UB_WIDGETS/orrery/orbit.jsx"; fi
M="$UB_WIDGETS/orrery/moving.jsx"
if [ "$MOVING" = 1 ]; then record_file "$M"; [ "$mmode" = mark ] && record_file "$UB_WIDGETS/orrery/turn"
elif [ -e "$M" ]; then record_file "$M"; run rm -f "$M"; fi
run mkdir -p "$UB_WIDGETS/orrery"
# the watcher (auto only)
if [ "$MODE" = auto ]; then put "$DIST/ubersicht/orrery/mode.jsx" "$UB_WIDGETS/orrery/mode.jsx"
elif [ -e "$UB_WIDGETS/orrery/mode.jsx" ]; then record_file "$UB_WIDGETS/orrery/mode.jsx"; run rm -f "$UB_WIDGETS/orrery/mode.jsx"; fi
put "$HERE/orrery-mode.sh" "$STATE/orrery-mode.sh"; run chmod 755 "$STATE/orrery-mode.sh"
# the turning mark's frames, when the mark isn't the moving wallpaper any more
if [ -d "$UB_WIDGETS/orrery/turn" ] && ! { [ "$MOVING" = 1 ] && [ "$WALL" = mark ]; }; then
  record_file "$UB_WIDGETS/orrery/turn"; run rm -rf "$UB_WIDGETS/orrery/turn"
fi
put_raw_text() { record_file "$2"; run mkdir -p "$(dirname "$2")"; if [ "$DRY" = 1 ]; then echo "  DRY  write $2"; else printf '%s\n' "$1" > "$2"; fi; }
# kitty reads extra command-line options from this file when started from the Dock or Finder: open centred
put_raw_text "--position=$KITTY_POS" "$HOME/.config/kitty/macos-launch-services-cmdline"
# Übersicht's own sample widget would sit on the desktop too: kept in the backup, put back on uninstall
for f in "$UB_WIDGETS"/GettingStarted.jsx "$UB_WIDGETS"/getting-started.jsx "$UB_WIDGETS"/*.widget; do
  [ -e "$f" ] || continue
  case "$f" in *orrery*) continue ;; esac
  record_file "$f"; run rm -rf "$f"; info "Übersicht sample widget moved to the backup: $(basename "$f")"
done
ok "configs for kitty (opens centred at $KITTY_POS$( [ "$MODE" = auto ] && echo ', colours follow macOS')), starship, fastfetch, Übersicht panels (PROCS · SYS · CHRONO$( [ "$ORBIT" = 1 ] && echo ' · ORBIT')$( [ "$MOVING" = 1 ] && echo ' + moving wallpaper'))"

# Übersicht at login: a LaunchAgent (no login-item AppleScript, so no permission prompt)
record_file "$AGENT"
if [ "$DRY" = 0 ]; then
  mkdir -p "$(dirname "$AGENT")"
  cat > "$AGENT" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>org.orreryos.ubersicht</string>
  <key>ProgramArguments</key><array><string>/usr/bin/open</string><string>-g</string><string>-a</string><string>Übersicht</string></array>
  <key>RunAtLoad</key><true/>
</dict></plist>
EOF
fi
ok "Übersicht starts at login (~/Library/LaunchAgents/org.orreryos.ubersicht.plist)"

hdr "SETTINGS"
# zsh: Homebrew on PATH (if the profile doesn't do it), Starship, fastfetch in kitty
if [ "$DRY" = 0 ]; then
  touch "$HOME/.zshrc"
  sed -i '' '/# orrery$/d' "$HOME/.zshrc"
  cat >> "$HOME/.zshrc" <<'EOF'
command -v starship >/dev/null || { [ -x /opt/homebrew/bin/brew ] && eval "$(/opt/homebrew/bin/brew shellenv)"; } || { [ -x /usr/local/bin/brew ] && eval "$(/usr/local/bin/brew shellenv)"; }  # orrery
command -v starship >/dev/null && eval "$(starship init zsh)"  # orrery
[ "$_ORRERY_LIGHT" = 1 ] && export STARSHIP_CONFIG="$HOME/.config/orrery/starship-light.toml"  # orrery
[ "$TERM" = xterm-kitty ] && [ -z "$ORRERY_NO_FASTFETCH" ] && command -v fastfetch >/dev/null && { if [ "$_ORRERY_LIGHT" = 1 ]; then fastfetch --config "$HOME/.config/orrery/fastfetch-light.jsonc"; else fastfetch; fi; }  # orrery
EOF
  # light mode, decided when the shell starts (auto: macOS' appearance then); goes first, before the lines above
  case "$MODE" in
    auto)  line='defaults read -g AppleInterfaceStyle 2>/dev/null | grep -q Dark && _ORRERY_LIGHT=0 || _ORRERY_LIGHT=1  # orrery' ;;
    light) line='_ORRERY_LIGHT=1  # orrery' ;;
    *)     line='_ORRERY_LIGHT=0  # orrery' ;;
  esac
  f="$HOME/.zshrc"; { grep -v '# orrery$' "$f"; printf '%s\n' "$line"; grep '# orrery$' "$f"; } > "$f.orrery" && mv "$f.orrery" "$f"
fi
ok "zsh: Starship prompt, fastfetch in kitty (light versions in light mode)"
if [ "$DOCK" = 1 ]; then
  dset com.apple.dock autohide bool true
  dset com.apple.dock autohide-delay float 0
  ok "Dock hides until the pointer reaches it"
fi
# highlight (text selection) in the palette's selection colour; accent: graphite for a grey accent, blue otherwise
hl=$(grep -m1 '^selection_background' "$LDIST/kitty/theme.conf" | awk '{print $2}')
acc=$(grep -m1 '^cursor ' "$LDIST/kitty/theme.conf" | awk '{print $2}')
grey=$(printf '%s' "$acc" | sed 's/#//' | awk '{r=("0x" substr($0,1,2))+0; g=("0x" substr($0,3,2))+0; b=("0x" substr($0,5,2))+0; m=r; if(g>m)m=g; if(b>m)m=b; n=r; if(g<n)n=g; if(b<n)n=b; print (m-n<24) ? 1 : 0}')
dset -g AppleHighlightColor string "$(rgb01 "$hl") Other"
if [ "$grey" = 1 ]; then dset -g AppleAccentColor int -1; else dset -g AppleAccentColor int 4; fi
ok "highlight colour $hl (its light version in light mode), accent $( [ "$grey" = 1 ] && echo graphite || echo blue) (macOS offers a fixed set of accents)"
[ "$(defaults read -g AppleInterfaceStyle 2>/dev/null || true)" = Dark ] || warn "light mode: switch to Dark in System Settings → Appearance (Orrery is dark)"

# kitty as the default terminal: shell scripts and ssh:// / telnet:// links open in kitty
if [ "$TERMDEF" = 1 ]; then
  if [ -z "$DUTI" ]; then warn "default terminal: install duti (brew install duti) and run this again"
  else
    for spec in "uti public.unix-executable" "uti com.apple.terminal.shell-script" "uti public.shell-script" \
                "ext command" "ext sh" "ext tool" "ext zsh" "ext bash" "url ssh" "url telnet"; do
      t=${spec%% *}; n=${spec#* }
      if ! grep -qF -- "handler	$t	$n	" "$SETTINGS" 2>/dev/null; then
        case "$t" in ext) old=$("$DUTI" -x "$n" 2>/dev/null | sed -n 3p) ;; *) old=$("$DUTI" -d "$n" 2>/dev/null) ;; esac
        [ "$DRY" = 1 ] || printf 'handler\t%s\t%s\t-\t%s\n' "$t" "$n" "${old:-__absent__}" >> "$SETTINGS"
      fi
      if [ "$t" = url ]; then run "$DUTI" -s net.kovidgoyal.kitty "$n"; else run "$DUTI" -s net.kovidgoyal.kitty "$n" all; fi
    done
    ok "default terminal: kitty for shell scripts (.command .sh .tool .zsh .bash, executables) and ssh:// telnet:// links"
  fi
  if [ "$DOCK" = 1 ] && ! defaults read com.apple.dock persistent-apps 2>/dev/null | grep -q "kitty.app"; then
    dock_add /Applications/kitty.app
    [ "$DRY" = 1 ] || printf 'docktile\t-\t/Applications/kitty.app\t-\t-\n' >> "$SETTINGS"
    ok "kitty added to the Dock"
  fi
fi

# Orrery icons on your folders (only folders without a custom icon of their own; cleared on uninstall)
if [ "$ICONS" = 1 ]; then
  n=0
  # light mode: each mode's list (folder <TAB> image) for orrery-mode.sh, which sets them when the mode changes
  [ "$DRY" = 1 ] || rm -f "$SETS/dark/icons" "$SETS/light/icons"
  icon_add() { [ "$DRY" = 1 ] || { printf '%s\t%s\n' "$1" "$REPO/assets/icons/png/$PALETTE/$2-512.png" >> "$SETS/dark/icons"
                                   printf '%s\t%s\n' "$1" "$REPO/assets/icons/png/$PALETTE-light/$2-512.png" >> "$SETS/light/icons"; }; }
  ip="$PALETTE"; [ "$NOW" = light ] && ip="$PALETTE-light"
  for pair in Desktop:desktop Documents:documents Downloads:downloads Pictures:pictures Music:music Movies:videos; do
    f="$HOME/${pair%%:*}"; img="$REPO/assets/icons/png/$ip/${pair#*:}-512.png"
    [ -d "$f" ] && [ -f "$img" ] || continue
    if grep -qF -- "icon	-	$f	" "$SETTINGS" 2>/dev/null; then icon_set "$f" "$img"; icon_add "$f" "${pair#*:}"; n=$((n + 1)); continue; fi
    [ -e "$f/Icon"$'\r' ] && { info "$(basename "$f") has its own icon: left as it is"; continue; }
    [ "$DRY" = 1 ] || printf 'icon\t-\t%s\t-\t-\n' "$f" >> "$SETTINGS"
    icon_set "$f" "$img"; icon_add "$f" "${pair#*:}"; n=$((n + 1))
  done
  ok "folder icons: $n folders (palette $PALETTE, dark and light; Finder shows them in the sidebar only as small glyphs)"
fi

hdr "WALLPAPER"
if [ "$WALL" = keep ]; then
  ok "wallpaper kept"
else
  if ! grep -q '^wallpaper' "$SETTINGS" 2>/dev/null; then
    old=$(wall_get 2>/dev/null || true)
    [ "$DRY" = 1 ] || printf 'wallpaper\t-\t-\t-\t%s\n' "$old" >> "$SETTINGS"
  fi
  for m in dark light; do
    p="$PALETTE"; [ "$m" = light ] && p="$PALETTE-light"
    ground="$REPO/assets/wallpapers/flat/ground-$p.png"
    case "$WALL" in
      flat)   img="$ground" ;;
      orrery) img="$REPO/assets/wallpapers/png/orrery-$p-3840x2160.png" ;;
      engine) img="$REPO/assets/wallpapers/engine/orrery3d-$p-3840x2160.png" ;;
      mark)   img="$REPO/assets/wallpapers/engine/mark3d-$p-3840x2160.png" ;;
    esac
    # moving: the main screen gets the still layer under the live one (engine) or the ground (2D); others the ground
    [ "$MOVING" = 1 ] && { [ "$WALL" = engine ] && img="$REPO/assets/wallpapers/engine/orrery3d-moving-$p-3840x2160.png" || img="$ground"; }
    [ -f "$img" ] || die "missing $img"
    dest="$STATE/wallpaper-$WALL$( [ "$MOVING" = 1 ] && echo -moving || true)-$p.png"
    gdest="$STATE/wallpaper-ground-$p.png"
    record_file "$dest"; run cp "$img" "$dest"
    record_file "$gdest"; run cp "$ground" "$gdest"
    # orrery-mode.sh: line 1 the main screen, line 2 the others
    [ "$DRY" = 1 ] || { if [ "$MOVING" = 1 ]; then printf '%s\n%s\n' "$dest" "$gdest"; else printf '%s\n' "$dest"; fi; } > "$SETS/$m/wallpaper"
  done
  if [ "$MOVING" = 1 ]; then
    # (a case inside $( ) confuses the bash 3.2 macOS ships: decide first)
    case "$WALL" in engine) what='3D orrery' ;; mark) what='the mark turning' ;; *) what='2D orrery' ;; esac
    ok "wallpaper: $WALL, moving on the main screen ($what), the ground on other screens; dark and light"
  else
    ok "wallpaper: $WALL on every screen (current Space); dark and light"
  fi
fi

hdr "MODE"
shown=""
# orrery-mode.sh shows the mode now (and, with auto, again whenever macOS' appearance changes)
if [ "$DRY" = 1 ]; then echo "  DRY  orrery-mode.sh ($MODE)"; else
  printf '%s\n' "$MODE" > "$SETS/mode"; rm -f "$SETS/current"
  shown=$(/bin/bash "$STATE/orrery-mode.sh") || warn "orrery-mode.sh failed"
fi
ok "mode: $( [ "$MODE" = auto ] && echo "follows macOS (now $NOW)" || echo "$MODE (fixed; macOS' own appearance unchanged)")${shown:+ — $shown}"

[ "$DRY" = 1 ] || printf 'prev_palette=%s\nprev_mode=%s\nprev_host=%s\nprev_wall=%s\nprev_moving=%s\n' "$PALETTE" "$MODE" "$HOST" "$WALL" "$MOVING" > "$CHOICES"
hdr "RELOAD"
reload_ui
ok "Übersicht and the Dock restarted"
printf '\n\033[97m// ORRERY.SETUP — COMPLETE\033[0m   palette %s · %s\n' "$PALETTE" "$HOST"
printf '\033[90m  undo: bash %s --uninstall\033[0m\n' "$0"
