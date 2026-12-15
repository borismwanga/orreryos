#!/usr/bin/env bash
# ORRERY OS — macOS setup (Apple Silicon or Intel, macOS 14+). Like the Linux setup (D14): guided, checks what it
# needs and says how to install it, never installs packages itself, records everything it changes.
#
#   bash platforms/macos/setup.sh                                   guided (asks palette, host code, wallpaper)
#   bash platforms/macos/setup.sh --palette a --host 0xM13 --wallpaper engine --yes      unattended
#   bash platforms/macos/setup.sh --uninstall                       put everything back as it was
#   add --dry-run to print what would change · --no-dock leaves the Dock alone
#
# Installs: kitty config (Linux colours + Mac overrides), Starship and fastfetch configs (shared with Linux and
# Windows), Übersicht panels PROCS / SYS / CHRONO / ORBIT (started at login), zsh lines, Dock auto-hide, the
# palette's highlight colour, and the wallpaper: flat · orrery (2D) · engine (3D orrery) · mark (3D ARM logo) · keep.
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

PALETTE="" HOST="" WALL="" YES=0 DRY=0 UNINSTALL=0 DOCK=1
while [ $# -gt 0 ]; do
  case "$1" in
    --palette) PALETTE="$2"; shift 2 ;;
    --host) HOST="$2"; shift 2 ;;
    --wallpaper) WALL="$2"; shift 2 ;;
    --yes|-y) YES=1; shift ;;
    --dry-run) DRY=1; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    --no-dock) DOCK=0; shift ;;
    -h|--help) sed -n 2,14p "$0"; exit 0 ;;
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
  sed -e "s|__HOST__|$HOST|g" -e "s|__KITTY_W__|$KITTY_W|g" -e "s|__KITTY_H__|$KITTY_H|g" "$1" > "$2"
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
wall_set() {
  run jxa "ObjC.import(\"AppKit\"); const ws = \$.NSWorkspace.sharedWorkspace, s = \$.NSScreen.screens, u = \$.NSURL.fileURLWithPath(\"$1\");
    for (let i = 0; i < s.count; i++) ws.setDesktopImageURLForScreenOptionsError(u, s.objectAtIndex(i), \$({}), null); \"ok\"" >/dev/null
}

reload_ui() {
  [ "$DRY" = 1 ] && return
  pkill -x Übersicht 2>/dev/null || true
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
      esac
    done < "$SETTINGS"
    ok "settings restored (Dock, highlight colour, wallpaper)"
  fi
  [ -f "$HOME/.zshrc" ] && run sed -i '' '/# orrery$/d' "$HOME/.zshrc" && ok "Orrery lines removed from ~/.zshrc"
  run pkill -x Übersicht 2>/dev/null || true
  [ "$DRY" = 1 ] || killall Dock 2>/dev/null || true
  run rm -rf "$STATE"
  info "Homebrew packages stay installed (brew uninstall --cask ubersicht kitty font-jetbrains-mono; brew uninstall starship fastfetch)"
  printf '\n\033[97m// ORRERY.UNINSTALL — COMPLETE\033[0m\n'
  exit 0
fi

# ══ install ══════════════════════════════════════════════════════════════════
hdr "ORRERY.SETUP — MACOS"
miss=""
[ -d "/Applications/kitty.app" ] || miss="$miss kitty"
[ -d "/Applications/Übersicht.app" ] || miss="$miss ubersicht"
ls "$HOME/Library/Fonts" /Library/Fonts 2>/dev/null | grep -qi jetbrainsmono || miss="$miss font-jetbrains-mono"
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
PALETTE="${PALETTE:-${prev_palette:-a}}"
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
if [ "$YES" = 0 ] && [ -t 0 ]; then
  echo "  Palettes: a strict mono (default) · b blue · c mono + signal"
  ask PALETTE "Palette?" "a|b|c"
  echo "  Host code: shown in every panel header (M = Mac, then the screen size, e.g. 0xM13)"
  ask HOST "Host code?" "0x[A-Z][0-9A-Z]{1,5}"
  echo "  Wallpaper: flat (palette ground) · orrery (2D, today's planet positions) · engine (3D orrery) ·"
  echo "             mark (3D ARM logo) · keep"
  ask WALL "Wallpaper?" "flat|orrery|engine|mark|keep"
fi
printf '%s' "$PALETTE" | grep -qE '^(a|b|c)$' || die "palette must be a, b or c"
printf '%s' "$WALL" | grep -qE '^(flat|orrery|engine|mark|keep)$' || die "wallpaper must be flat, orrery, engine, mark or keep"
DIST="$HERE/dist/palette-$PALETTE"
LDIST="$REPO/platforms/linux/dist/palette-$PALETTE/rice"
[ -d "$DIST" ] && [ -d "$LDIST" ] || die "missing $DIST (run: node design-system/build/build.mjs)"

# kitty opens at ~62 % x 65 % of the main screen, in cells (13 pt JetBrains Mono: ~7.8 x 17.2 pt per cell)
SCREEN=$(jxa 'ObjC.import("AppKit"); const f = $.NSScreen.mainScreen.frame; Math.round(f.size.width) + "x" + Math.round(f.size.height)' 2>/dev/null || echo 1440x900)
KITTY_W="$(( ${SCREEN%x*} * 62 / 100 * 10 / 78 ))c"
KITTY_H="$(( ${SCREEN#*x} * 65 / 100 * 10 / 172 ))c"
info "palette $PALETTE · host $HOST · wallpaper $WALL · screen ${SCREEN} pt"
if [ "$YES" = 0 ] && [ -t 0 ]; then read -r -p "  Apply? [Y/n] " go || true; case "${go:-y}" in [Yy]*) ;; *) exit 0 ;; esac; fi

[ "$DRY" = 1 ] || mkdir -p "$STATE"

hdr "FILES"
put_text "$HOME/.config/kitty/kitty.conf" "$LDIST/kitty/kitty.conf" "$DIST/kitty/macos.conf"
put "$DIST/starship.toml" "$HOME/.config/starship.toml"
put "$DIST/fastfetch/config.jsonc" "$HOME/.config/fastfetch/config.jsonc"
for w in procs sys chrono orbit; do put "$DIST/ubersicht/orrery/$w.jsx" "$UB_WIDGETS/orrery/$w.jsx"; done
# Übersicht's own sample widget would sit on the desktop too: kept in the backup, put back on uninstall
for f in "$UB_WIDGETS"/GettingStarted.jsx "$UB_WIDGETS"/getting-started.jsx "$UB_WIDGETS"/*.widget; do
  [ -e "$f" ] || continue
  case "$f" in *orrery*) continue ;; esac
  record_file "$f"; run rm -rf "$f"; info "Übersicht sample widget moved to the backup: $(basename "$f")"
done
ok "configs for kitty, starship, fastfetch, Übersicht panels (PROCS · SYS · CHRONO · ORBIT)"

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
[ "$TERM" = xterm-kitty ] && [ -z "$ORRERY_NO_FASTFETCH" ] && command -v fastfetch >/dev/null && fastfetch  # orrery
EOF
fi
ok "zsh: Starship prompt, fastfetch in kitty"
if [ "$DOCK" = 1 ]; then
  dset com.apple.dock autohide bool true
  dset com.apple.dock autohide-delay float 0
  ok "Dock hides until the pointer reaches it"
fi
# highlight (text selection) in the palette's selection colour; accent: graphite for a grey accent, blue otherwise
hl=$(grep -m1 '^selection_background' "$LDIST/kitty/kitty.conf" | awk '{print $2}')
acc=$(grep -m1 '^cursor ' "$LDIST/kitty/kitty.conf" | awk '{print $2}')
rgb01() { printf '%s' "$1" | sed 's/#//' | awk '{printf "%.4f %.4f %.4f", ("0x" substr($0,1,2))/255, ("0x" substr($0,3,2))/255, ("0x" substr($0,5,2))/255}'; }
grey=$(printf '%s' "$acc" | sed 's/#//' | awk '{r=("0x" substr($0,1,2))+0; g=("0x" substr($0,3,2))+0; b=("0x" substr($0,5,2))+0; m=r; if(g>m)m=g; if(b>m)m=b; n=r; if(g<n)n=g; if(b<n)n=b; print (m-n<24) ? 1 : 0}')
dset -g AppleHighlightColor string "$(rgb01 "$hl") Other"
if [ "$grey" = 1 ]; then dset -g AppleAccentColor int -1; else dset -g AppleAccentColor int 4; fi
ok "highlight colour $hl, accent $( [ "$grey" = 1 ] && echo graphite || echo blue) (macOS offers a fixed set of accents)"
[ "$(defaults read -g AppleInterfaceStyle 2>/dev/null || true)" = Dark ] || warn "light mode: switch to Dark in System Settings → Appearance (Orrery is dark)"

hdr "WALLPAPER"
if [ "$WALL" = keep ]; then
  ok "wallpaper kept"
else
  if ! grep -q '^wallpaper' "$SETTINGS" 2>/dev/null; then
    old=$(wall_get 2>/dev/null || true)
    [ "$DRY" = 1 ] || printf 'wallpaper\t-\t-\t-\t%s\n' "$old" >> "$SETTINGS"
  fi
  case "$WALL" in
    flat)   img="$REPO/assets/wallpapers/flat/ground-$PALETTE.png" ;;
    orrery) img="$REPO/assets/wallpapers/png/orrery-$PALETTE-3840x2160.png" ;;
    engine) img="$REPO/assets/wallpapers/engine/orrery3d-$PALETTE-3840x2160.png" ;;
    mark)   img="$REPO/assets/wallpapers/engine/mark3d-$PALETTE-3840x2160.png" ;;
  esac
  [ -f "$img" ] || die "missing $img"
  dest="$STATE/wallpaper-$WALL-$PALETTE.png"
  record_file "$dest"
  run cp "$img" "$dest"
  wall_set "$dest"
  ok "wallpaper: $WALL ($(basename "$img")) on every screen (current Space)"
fi

[ "$DRY" = 1 ] || printf 'prev_palette=%s\nprev_host=%s\nprev_wall=%s\n' "$PALETTE" "$HOST" "$WALL" > "$CHOICES"
hdr "RELOAD"
reload_ui
ok "Übersicht and the Dock restarted"
printf '\n\033[97m// ORRERY.SETUP — COMPLETE\033[0m   palette %s · %s\n' "$PALETTE" "$HOST"
printf '\033[90m  undo: bash %s --uninstall\033[0m\n' "$0"
