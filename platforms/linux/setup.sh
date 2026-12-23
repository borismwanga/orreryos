#!/usr/bin/env bash
# ORRERY OS — Linux setup (Debian 13 · KDE Plasma; Hyprland configs included). Decision D14: guided, checks what it
# needs and says how to install it, never installs packages itself, records everything it changes.
#
#   bash platforms/linux/setup.sh                                   guided (asks palette, host code, wallpaper)
#   bash platforms/linux/setup.sh --palette b --host 0xL13 --wallpaper orrery --yes      unattended
#   bash platforms/linux/setup.sh --uninstall                       put everything back as it was
#   add --dry-run to print what would change · --no-colors / --no-icons leave Plasma's colours / icons alone
#   --hyprland also installs the Hyprland + Waybar configs (not part of V1)
#   --mode auto|dark|light: light mode (V1.1, D19). auto follows the system's colour scheme (System Settings →
#   Colours, e.g. "Orrery C Light"): orrery-mode --watch switches the panels, dock, window frames, wallpaper and lock
#   screen; kitty and new shells follow by themselves. dark or light fixes it (and sets the Orrery colour scheme).
#
# Wallpaper: flat (palette ground) · orrery (2D, real planet positions) · engine (3D orrery) · mark (3D ARM logo) · keep.
# --moving makes it move (a Plasma wallpaper plugin): engine → the planets travel along the 3D orbits; orrery or
# flat → the 2D orrery turns; mark → the 3D mark turns. With a moving orrery the ORBIT panel is left out (it shows
# the same thing); --keep-orbit keeps it.
# (--wallpaper moving is short for --wallpaper flat --moving.)
# State and backups: ~/.config/orrery/ (manifest of every file written, previous settings, backups).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
STATE="$HOME/.config/orrery"
BACKUP="$STATE/backup"
MANIFEST="$STATE/files.tsv"       # path <TAB> 1 if it existed before (backed up) / 0 if new
SETTINGS="$STATE/settings.tsv"    # kind <TAB> file/schema <TAB> group <TAB> key <TAB> previous value (__absent__)
CHOICES="$STATE/choices"

PALETTE="" MODE="" HOST="" WALL="" MOVING="" YES=0 DRY=0 UNINSTALL=0 COLORS=1 ICONS=1 HYPR=0 KEEP_ORBIT=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --palette) PALETTE="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --host) HOST="$2"; shift 2 ;;
    --wallpaper) WALL="$2"; shift 2 ;;
    --yes|-y) YES=1; shift ;;
    --dry-run) DRY=1; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    --no-colors) COLORS=0; shift ;;
    --no-icons) ICONS=0; shift ;;
    --hyprland) HYPR=1; shift ;;
    --moving) MOVING=1; shift ;;
    --still) MOVING=0; shift ;;
    --keep-orbit) KEEP_ORBIT=1; shift ;;
    -h|--help) sed -n 2,15p "$0"; exit 0 ;;
    *) echo "unknown option $1 (see --help)" >&2; exit 2 ;;
  esac
done

# ── output ───────────────────────────────────────────────────────────────────
hdr()  { printf '\n\e[97m// %s\e[0m\n\e[90m────────────────────────────────────────\e[0m\n' "$*"; }
ok()   { printf '\e[97m  OK   \e[0m%s\n' "$*"; }
info() { printf '\e[90m  ──   \e[0m%s\n' "$*"; }
warn() { printf '\e[93m  WARN \e[0m%s\n' "$*"; }
die()  { printf '\e[91m  FAIL \e[0m%s\n' "$*" >&2; exit 1; }
run()  { if (( DRY )); then echo "  DRY  $*"; else "$@"; fi; }

# ── the Plasma session's environment, when run over SSH or from a TTY ─────────
if [[ -z "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
  pid=$(pgrep -u "$UID" -x plasmashell | head -1 || true)
  if [[ -n "$pid" ]]; then
    while IFS= read -r -d '' kv; do
      case "$kv" in DISPLAY=*|WAYLAND_DISPLAY=*|XAUTHORITY=*|DBUS_SESSION_BUS_ADDRESS=*|XDG_RUNTIME_DIR=*|XDG_SESSION_TYPE=*|XDG_CURRENT_DESKTOP=*|XDG_SESSION_DESKTOP=*|DESKTOP_SESSION=*) export "${kv?}" ;; esac
    done < "/proc/$pid/environ"
    info "using the running Plasma session (${DISPLAY:-$WAYLAND_DISPLAY})"
  fi
fi

# ── records ──────────────────────────────────────────────────────────────────
# (created by install only: uninstall must not leave an empty state behind)
(( UNINSTALL )) || { mkdir -p "$STATE" "$BACKUP"; touch "$MANIFEST" "$SETTINGS"; }

# remember a file once, before the first time we write it
record_file() {
  local p="$1"
  grep -qxF -- "$p"$'	'0 "$MANIFEST" 2>/dev/null && return 0
  grep -qxF -- "$p"$'	'1 "$MANIFEST" 2>/dev/null && return 0
  if [[ -e "$p" ]]; then
    run mkdir -p "$BACKUP$(dirname "$p")"
    run cp -a "$p" "$BACKUP$p"
    (( DRY )) || printf '%s\t1\n' "$p" >> "$MANIFEST"
  else
    (( DRY )) || printf '%s\t0\n' "$p" >> "$MANIFEST"
  fi
}

# put <src> <dest> [mode]: copy through the machine substitutions
put() {
  local src="$1" dest="$2" mode="${3:-644}"
  record_file "$dest"
  run mkdir -p "$(dirname "$dest")"
  if (( DRY )); then echo "  DRY  write $dest"; return; fi
  sed -e "s|__HOST__|$HOST|g" -e "s|__KITTY_SIZE__|$KITTY_SIZE|g" -e "s|wlp0s20f3|$NET_IF|g" -e "s|BAT0|$BAT|g" -e "s|/home/boris|$HOME|g" "$src" > "$dest"
  chmod "$mode" "$dest"
}

put_raw() {   # binary file (images), verbatim
  record_file "$2"
  run mkdir -p "$(dirname "$2")"
  run cp "$1" "$2"
}

put_dir() {   # whole directory, verbatim
  record_file "$2"
  run mkdir -p "$(dirname "$2")"
  run rm -rf "$2"
  run cp -r "$1" "$2"
}

# kwriteconfig6 with the previous value recorded once; nested groups are written A/B/C
gargs() { local IFS=/; local g; for g in $1; do printf -- '--group
%s
' "$g"; done; }
kset() {
  local file="$1" group="$2" key="$3" value="$4"
  local -a G; mapfile -t G < <(gargs "$group")
  if ! awk -F'\t' -v f="$file" -v g="$group" -v k="$key" '$1=="kconfig" && $2==f && $3==g && $4==k {found=1} END {exit !found}' "$SETTINGS"; then
    local old; old=$(kreadconfig6 --file "$file" "${G[@]}" --key "$key" 2>/dev/null || true)
    (( DRY )) || printf 'kconfig\t%s\t%s\t%s\t%s\n' "$file" "$group" "$key" "${old:-__absent__}" >> "$SETTINGS"
  fi
  run kwriteconfig6 --file "$file" "${G[@]}" --key "$key" "$value"
}

gset() {   # gsettings with the previous value recorded once
  local schema="$1" key="$2" value="$3"
  if ! awk -F'\t' -v s="$schema" -v k="$key" '$1=="gsettings" && $2==s && $4==k {found=1} END {exit !found}' "$SETTINGS"; then
    local old; old=$(gsettings get "$schema" "$key" 2>/dev/null || echo __absent__)
    (( DRY )) || printf 'gsettings\t%s\t-\t%s\t%s\n' "$schema" "$key" "$old" >> "$SETTINGS"
  fi
  run gsettings set "$schema" "$key" "$value"
}

# palette ground as "r,g,b", read from the generated kitty theme (background #rrggbb)
ground_rgb() {
  local h; h=$(grep -m1 -E '^background[[:space:]]+#' "$HERE/dist/palette-$1/rice/kitty/theme.conf" | grep -oE '#[0-9A-Fa-f]{6}')
  printf '%d,%d,%d' "0x${h:1:2}" "0x${h:3:2}" "0x${h:5:2}"
}

changeicons() {   # apply an icon theme and tell running apps (Plasma's own helper), else just write the setting
  local h; h=$(ls /usr/lib/*/libexec/plasma-changeicons /usr/libexec/plasma-changeicons 2>/dev/null | head -1 || true)
  if [[ -n "$h" && -n "${DBUS_SESSION_BUS_ADDRESS:-}" ]]; then run "$h" "$1" >/dev/null 2>&1 || true
  else run kwriteconfig6 --file kdeglobals --group Icons --key Theme "$1"; fi
}

restart_desktop() {
  [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]] || { warn "no graphical session found: log out and in to see the changes"; return; }
  run pkill -u "$UID" -x conky || true
  run pkill -u "$UID" -x plank || true
  sleep 1
  if [[ -x "$HOME/.local/bin/conky-launch" ]]; then
    for c in orrery.conf procs.conf clock.conf orbital.conf; do
      [[ -f "$HOME/.config/conky/$c" ]] && { run setsid -f "$HOME/.local/bin/conky-launch" "$c" >/dev/null 2>&1 || true; }
    done
  fi
  # through plank-launch: Plank only starts in an X11 session (it forces XWayland on Wayland)
  if [[ -x "$HOME/.local/bin/plank-launch" ]]; then run setsid -f "$HOME/.local/bin/plank-launch" >/dev/null 2>&1 || true
  elif command -v plank >/dev/null; then run setsid -f plank >/dev/null 2>&1 || true; fi
  command -v qdbus6 >/dev/null && { run qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true; }
  run pkill -USR1 -u "$UID" -x kitty || true      # open kitty windows reload their config (colours)
  ok "panels, dock and window rules reloaded"
}

# ══ uninstall ════════════════════════════════════════════════════════════════
if (( UNINSTALL )); then
  hdr "ORRERY.UNINSTALL"
  if [[ ! -s "$MANIFEST" && ! -s "$SETTINGS" ]]; then
    rm -rf "$STATE"
    ok "nothing to undo: Orrery isn't installed (or was already uninstalled)"
    exit 0
  fi
  run pkill -u "$UID" -f 'orrery-mode --watch' || true
  # files, newest first
  tac "$MANIFEST" | while IFS=$'\t' read -r p existed; do
    [[ -n "$p" ]] || continue
    run rm -rf "$p"
    if [[ "$existed" == 1 && -e "$BACKUP$p" ]]; then run cp -a "$BACKUP$p" "$p"; fi
  done
  ok "files restored ($(wc -l < "$MANIFEST") paths)"
  while IFS=$'\t' read -r kind f g k old; do
    case "$kind" in
      kconfig)
        mapfile -t G < <(gargs "$g")
        if [[ "$old" == __absent__ ]]; then run kwriteconfig6 --file "$f" "${G[@]}" --key "$k" --delete; else run kwriteconfig6 --file "$f" "${G[@]}" --key "$k" "$old"; fi ;;
      gsettings) [[ "$old" == __absent__ ]] || run gsettings set "$f" "$k" "$old" ;;
      colorscheme) [[ "$old" == __absent__ ]] || { run plasma-apply-colorscheme "$old" >/dev/null 2>&1 || warn "colours: pick $old in System Settings → Colours"; } ;;
      wallpaper)
        [[ "$old" == __absent__ ]] && continue
        if [[ "$f" == org.kde.color ]]; then key=Color; else key=Image; f=org.kde.image; fi
        js="desktops().forEach(function(d){d.wallpaperPlugin='$f';d.currentConfigGroup=['Wallpaper','$f','General'];d.writeConfig('$key','$old')})"
        run qdbus6 org.kde.plasmashell /PlasmaShell org.kde.PlasmaShell.evaluateScript "$js" >/dev/null 2>&1 || warn "wallpaper: restore it in System Settings ($f $old)" ;;
    esac
  done < "$SETTINGS"
  t=$(kreadconfig6 --file kdeglobals --group Icons --key Theme 2>/dev/null || true); [[ -n "$t" ]] && changeicons "$t"
  ok "settings restored"
  [[ -f "$HOME/.zshrc" ]] && run sed -i '/# orrery$/d' "$HOME/.zshrc" && ok "Orrery lines removed from ~/.zshrc"
  restart_desktop
  run rm -rf "$STATE"
  printf '\n\e[97m// ORRERY.UNINSTALL — COMPLETE\e[0m\n'
  exit 0
fi

# ══ install ══════════════════════════════════════════════════════════════════
hdr "ORRERY.SETUP — LINUX"

# requirements: say how to install, never install
need=(conky plank kitty kwriteconfig6 kreadconfig6 gsettings sed awk curl flock)
want=(starship fastfetch zsh plasma-apply-wallpaperimage qdbus6)
miss=(); for c in "${need[@]}"; do command -v "$c" >/dev/null || miss+=("$c"); done
if (( ${#miss[@]} )); then
  die "missing: ${miss[*]}   install first, e.g.  sudo apt install conky-all plank kitty kde-cli-tools libglib2.0-bin curl util-linux"
fi
ok "required tools present"
opt=(); for c in "${want[@]}"; do command -v "$c" >/dev/null || opt+=("$c"); done
if (( ${#opt[@]} )); then
  warn "optional, not installed: ${opt[*]}"
  info "  sudo apt install ${opt[*]/plasma-apply-wallpaperimage/plasma-workspace}"
  info "  (the prompt and system info stay plain until they are; everything else works)"
fi

# previous choices are the defaults
[[ -f "$CHOICES" ]] && . "$CHOICES"
# default palette: this machine's earlier choice, else the shared one on SOL (D17), else A
shared_palette=$(curl -s --max-time 3 "${ORRERY_SETTINGS_URL:-http://192.168.1.41:3012/api/settings}" 2>/dev/null | grep -o '"palette":"[abc]"' | cut -d'"' -f4)
PALETTE="${PALETTE:-${prev_palette:-${shared_palette:-a}}}"
MODE="${MODE:-${prev_mode:-auto}}"
HOST="${HOST:-${prev_host:-0xL13}}"
WALL="${WALL:-${prev_wall:-flat}}"
[[ "$WALL" == moving ]] && { WALL=flat; MOVING=1; }
MOVING="${MOVING:-${prev_moving:-0}}"

ask() {   # ask <var> <question> <allowed regex>
  local var="$1" q="$2" re="$3" ans
  while true; do
    read -r -p "  $q [${!var}] " ans || true
    ans="${ans:-${!var}}"
    [[ "$ans" =~ ^($re)$ ]] && { printf -v "$var" '%s' "$ans"; return; }
    echo "    → one of: ${re//|/, }"
  done
}
# the guided questions, in the same order on every platform: host code, palette, wallpaper, moving, then this
# platform's own (yes/no). Each answer is also a flag; a flag or an earlier answer is the default.
if (( ! YES )) && [[ -t 0 ]]; then
  echo "  Host code: shown in every panel header (screen size for one built-in screen, e.g. 0xL13 = 13\" laptop)"
  ask HOST "Host code?" "0x[A-Z][0-9A-Z]{1,5}"
  echo "  Palettes: a strict mono (default) · b blue · c mono + signal"
  ask PALETTE "Palette?" "a|b|c"
  echo "  Mode: auto (dark or light as your colour scheme is: System Settings → Colours) · dark · light"
  ask MODE "Mode?" "auto|dark|light"
  echo "  Wallpaper: flat (palette ground) · orrery (2D, today's planet positions) · engine (3D orrery) ·"
  echo "             mark (3D ARM logo) · keep"
  ask WALL "Wallpaper?" "flat|orrery|engine|mark|keep"
  if [[ "$WALL" =~ ^(flat|orrery|engine|mark)$ ]]; then
    case "$WALL" in
      engine) echo "  It can move: the planets travel along the 3D orbits (time-lapse, 1 year = 4 min). The ORBIT panel is then left out." ;;
      mark)   echo "  It can move: the 3D mark turns slowly." ;;
      *)      echo "  It can move: the 2D orrery turns (time-lapse, 1 year = 4 min). The ORBIT panel is then left out." ;;
    esac
    MV=$( (( MOVING )) && echo y || echo n ); ask MV "Make it move? (y/n)" "y|n"; [[ "$MV" == y ]] && MOVING=1 || MOVING=0
  fi
  echo "  Plasma colours: the palette's colour scheme (dark, the accent where Plasma shows one)"
  YN=$( (( COLORS )) && echo y || echo n ); ask YN "Use the Orrery colours? (y/n)" "y|n"; [[ "$YN" == y ]] && COLORS=1 || COLORS=0
  echo "  Icons: Orrery glyphs for places and devices (Desktop, Documents, drives…); apps keep their own"
  YN=$( (( ICONS )) && echo y || echo n ); ask YN "Use the Orrery icons? (y/n)" "y|n"; [[ "$YN" == y ]] && ICONS=1 || ICONS=0
fi
[[ "$PALETTE" =~ ^(a|b|c)$ ]] || die "palette must be a, b or c"
[[ "$MODE" =~ ^(auto|dark|light)$ ]] || die "mode must be auto, dark or light"
[[ "$WALL" =~ ^(flat|orrery|engine|mark|keep)$ ]] || die "wallpaper must be flat, orrery, engine, mark or keep"
if (( MOVING )) && [[ "$WALL" == keep ]]; then info "--moving needs an Orrery wallpaper: keep stays as it is"; MOVING=0; fi
# a moving orrery already shows the ORBIT panel's orrery; the turning mark doesn't, so ORBIT stays with it
ORBIT=1; if (( MOVING && ! KEEP_ORBIT )) && [[ "$WALL" != mark ]]; then ORBIT=0; fi
RICE="$HERE/dist/palette-$PALETTE/rice"
RICEL="$HERE/dist/palette-$PALETTE-light/rice"
[[ -d "$RICE" && -d "$RICEL" ]] || die "missing $RICE(-light) (run: node design-system/build/build.mjs)"
# the mode shown now: the system's when auto (the desktop portal: what the colour scheme reports)
if [[ "$MODE" == auto ]]; then NOW=$(bash "$RICE/bin/orrery-mode" --system); else NOW="$MODE"; fi
S="$STATE/mode"

# machine
NET_IF=$(ip -o link show | awk -F': ' '{print $2}' | grep -E '^w' | head -1 || true); NET_IF="${NET_IF:-wlp0s20f3}"
BAT=""; for b in /sys/class/power_supply/BAT{0,1,2}; do [[ -e "$b" ]] && { BAT=$(basename "$b"); break; }; done; BAT="${BAT:-BAT0}"
# kitty opens at ~62 % x 65 % of the (first) screen
SCREEN=$(xrandr --current 2>/dev/null | awk '/\*/ {print $1; exit}' || true); SCREEN="${SCREEN:-1920x1080}"
KITTY_SIZE="$(( ${SCREEN%x*} * 62 / 100 )),$(( ${SCREEN#*x} * 65 / 100 ))"
info "host $HOST · palette $PALETTE · mode $MODE$( [[ "$MODE" == auto ]] && echo " (now $NOW)") · wallpaper $WALL$( (( MOVING )) && echo ', moving')$( (( ORBIT )) || echo ' (no ORBIT panel)') · colours $( (( COLORS )) && echo yes || echo no) · icons $( (( ICONS )) && echo yes || echo no) · net $NET_IF · battery $BAT"
if (( ! YES )) && [[ -t 0 ]]; then read -r -p "  Apply? [Y/n] " go || true; [[ "${go:-y}" =~ ^[Yy] ]] || exit 0; fi

hdr "FILES"
for c in orrery.conf procs.conf clock.conf; do put "$RICE/conky/$c" "$HOME/.config/conky/$c"; done
if (( ORBIT )); then
  for c in orbital.conf orbital.lua; do put "$RICE/conky/$c" "$HOME/.config/conky/$c"; done
else   # left out with the moving wallpaper (also when an earlier run installed it)
  for f in "$HOME/.config/conky/orbital.conf" "$HOME/.config/autostart/Conky-Orbital.desktop"; do
    [[ -e "$f" ]] && { record_file "$f"; run rm -f "$f"; }
  done
fi
put "$RICE/kitty/kitty.conf" "$HOME/.config/kitty/kitty.conf"
# kitty's colours (theme.conf, included by kitty.conf); with auto, kitty itself switches between the .auto.conf files
if [[ "$NOW" == light ]]; then put "$RICEL/kitty/theme.conf" "$HOME/.config/kitty/theme.conf"; else put "$RICE/kitty/theme.conf" "$HOME/.config/kitty/theme.conf"; fi
for m in dark light; do
  a="$HOME/.config/kitty/$m-theme.auto.conf"
  if [[ "$MODE" == auto ]]; then
    if [[ "$m" == light ]]; then put "$RICEL/kitty/theme.conf" "$a"; else put "$RICE/kitty/theme.conf" "$a"; fi
  elif [[ -e "$a" ]]; then record_file "$a"; run rm -f "$a"; fi
done
# OpenMono Nerd (SIL OFL 1.1) for this user: kitty, conky, Plasma, everything that names it
for w in Regular Bold; do put_raw "$REPO/design-system/fonts/OpenMonoNerd-$w.ttf" "$HOME/.local/share/fonts/orrery/OpenMonoNerd-$w.ttf"; done
command -v fc-cache >/dev/null && run fc-cache -f "$HOME/.local/share/fonts/orrery" >/dev/null 2>&1
put "$RICE/starship.toml" "$HOME/.config/starship.toml"
put "$RICE/fastfetch/config.jsonc" "$HOME/.config/fastfetch/config.jsonc"
put "$RICEL/starship.toml" "$STATE/starship-light.toml"
put "$RICEL/fastfetch/config.jsonc" "$STATE/fastfetch-light.jsonc"
if (( HYPR )); then   # not part of V1 (Plasma); kept for a later Wayland session
  put "$RICE/waybar/config" "$HOME/.config/waybar/config"
  put "$RICE/waybar/style.css" "$HOME/.config/waybar/style.css"
  put "$RICE/hypr/hyprland.conf" "$HOME/.config/hypr/hyprland.conf"
fi
put "$RICE/plank/dock.theme" "$HOME/.local/share/plank/themes/Orrery/dock.theme"
for s in conky-launch plank-launch rice-status orrery-weather orrery-settings orrery-mode; do put "$RICE/bin/$s" "$HOME/.local/bin/$s" 755; done
for d in Plank.desktop Kitty.desktop Conky.desktop Conky-Procs.desktop Conky-Clock.desktop; do
  put "$RICE/autostart/$d" "$HOME/.config/autostart/$d"
done
(( ORBIT )) && put "$RICE/autostart/Conky-Orbital.desktop" "$HOME/.config/autostart/Conky-Orbital.desktop"
# light mode: the watcher at login (auto only)
if [[ "$MODE" == auto ]]; then put "$RICE/autostart/Orrery-Mode.desktop" "$HOME/.config/autostart/Orrery-Mode.desktop"
elif [[ -e "$HOME/.config/autostart/Orrery-Mode.desktop" ]]; then record_file "$HOME/.config/autostart/Orrery-Mode.desktop"; run rm -f "$HOME/.config/autostart/Orrery-Mode.desktop"; fi
# what orrery-mode shows for each mode: panels, dock, window frames (the wallpaper and lock screen are added below)
for m in dark light; do
  r="$RICE"; a="$HERE/dist/palette-$PALETTE/aurorae/Orrery"
  [[ "$m" == light ]] && { r="$RICEL"; a="$HERE/dist/palette-$PALETTE-light/aurorae/Orrery"; }
  run rm -rf "$S/$m"
  for c in orrery.conf procs.conf clock.conf; do put "$r/conky/$c" "$S/$m/conky/$c"; done
  (( ORBIT )) && for c in orbital.conf orbital.lua; do put "$r/conky/$c" "$S/$m/conky/$c"; done
  put "$r/plank/dock.theme" "$S/$m/dock.theme"
  put_dir "$a" "$S/$m/aurorae"
  (( DRY )) || printf 'Orrery%s%s\n' "${PALETTE^^}" "$( [[ "$m" == light ]] && echo Light)" > "$S/$m/colorscheme"
done
put "$RICE/kde/kwinrulesrc" "$HOME/.config/kwinrulesrc"
# R1: the KWin scripts folder may not exist yet
[[ -d "$RICE/polonium" ]] && put_dir "$RICE/polonium" "$HOME/.local/share/kwin/scripts/polonium"
ok "configs for conky, kitty, starship, fastfetch, plank, autostart, KWin rules, Polonium$( (( HYPR )) && echo ', Hyprland, Waybar')"

hdr "SETTINGS"
# windows: the Orrery decoration (no title bar, 1 px frame, accent on the focused window)
put_dir "$HERE/dist/palette-$PALETTE/aurorae/Orrery" "$HOME/.local/share/aurorae/themes/Orrery"
kset kwinrc org.kde.kdecoration2 library org.kde.kwin.aurorae
kset kwinrc org.kde.kdecoration2 theme __aurorae__svg__Orrery
kset kwinrc org.kde.kdecoration2 BorderSize Normal
kset kwinrc org.kde.kdecoration2 BorderSizeAuto false
kset kwinrc org.kde.kdecoration2 ButtonsOnLeft ""
kset kwinrc org.kde.kdecoration2 ButtonsOnRight ""
# new windows open centred; without title bars, Meta + drag moves (left) and resizes (right); Alt+F4 closes
kset kwinrc Windows Placement Centered
kset kwinrc MouseBindings CommandAllKey Meta
kset kwinrc MouseBindings CommandAll1 Move
kset kwinrc MouseBindings CommandAll3 Resize
ok "windows: 1 px frame (accent when focused), open centred, Meta+drag moves / Meta+right-drag resizes"
kset kwinrc ModifierOnlyShortcuts Meta "org.kde.krunner,/App,,toggleDisplay"
kset kwinrc Plugins poloniumEnabled true
kset kdeglobals General TerminalApplication kitty
kset kdeglobals General TerminalService kitty.desktop
ok "KWin and terminal defaults"
# R2: Plank's theme and behaviour live in gsettings
PL=net.launchpad.plank.dock.settings:/net/launchpad/plank/docks/dock1/
if gsettings list-keys "${PL%%:*}" >/dev/null 2>&1; then
  gset "$PL" theme "'Orrery'"
  gset "$PL" hide-mode "'auto'"
  ok "Plank theme Orrery, hides until the pointer reaches the bottom edge"
  # R10: launchers only when the dock has none (yours stay)
  L="$HOME/.config/plank/dock1/launchers"
  if [[ -z "$(ls -A "$L" 2>/dev/null)" ]]; then
    for app in org.kde.dolphin kitty brave-browser code org.kde.systemsettings; do
      f=/usr/share/applications/$app.desktop
      [[ -f "$f" ]] || continue
      record_file "$L/$app.dockitem"; run mkdir -p "$L"
      (( DRY )) || printf '[PlankDockItemPreferences]\nLauncher=file://%s\n' "$f" > "$L/$app.dockitem"
    done
    ok "dock launchers: files, terminal, browser, code, settings"
  else
    ok "dock launchers: yours kept ($(ls "$L" | wc -l))"
  fi
fi

# shell: starship and fastfetch in zsh, marked so uninstall can remove exactly these lines
if [[ -f "$HOME/.zshrc" ]] || command -v zsh >/dev/null; then
  record_file "$HOME/.zshrc"
  addz() { grep -qF -- "$1" "$HOME/.zshrc" 2>/dev/null || run bash -c "printf '%s # orrery\n' \"\$1\" >> \"\$HOME/.zshrc\"" _ "$1"; }
  [[ -f "$HOME/.zshrc" ]] && run sed -i '/ # orrery$/d' "$HOME/.zshrc"   # in this order, each run
  addz 'export PATH="$HOME/.local/bin:$PATH"'
  addz '[[ "$(orrery-mode --now 2>/dev/null)" == light ]] && _ORRERY_LIGHT=1 || _ORRERY_LIGHT=0'
  addz '[[ "$_ORRERY_LIGHT" == 1 ]] && export STARSHIP_CONFIG="$HOME/.config/orrery/starship-light.toml"'
  addz 'command -v starship >/dev/null && eval "$(starship init zsh)"'
  addz '[[ -n "$KITTY_WINDOW_ID" ]] && command -v fastfetch >/dev/null && { [[ "$_ORRERY_LIGHT" == 1 ]] && fastfetch --config "$HOME/.config/orrery/fastfetch-light.jsonc" || fastfetch; }'
  ok "zsh: ~/.local/bin on PATH, Starship prompt, fastfetch in kitty (light versions in light mode)"
fi

# Plasma colour scheme (windows, menus, dialogs) from the palette
if (( COLORS )) && command -v plasma-apply-colorscheme >/dev/null; then
  put "$RICE/kde/Orrery.colors" "$HOME/.local/share/color-schemes/Orrery${PALETTE^^}.colors"
  put "$RICEL/kde/Orrery.colors" "$HOME/.local/share/color-schemes/Orrery${PALETTE^^}Light.colors"
  scheme="Orrery${PALETTE^^}$( [[ "$NOW" == light ]] && echo Light || true)"
  if ! grep -q '^colorscheme' "$SETTINGS"; then
    old=$(kreadconfig6 --file kdeglobals --group General --key ColorScheme 2>/dev/null || true)
    (( DRY )) || printf 'colorscheme	-	-	-	%s
' "${old:-BreezeDark}" >> "$SETTINGS"
  fi
  # Kvantum (and other styles with their own theme) ignore Plasma's colour scheme; Breeze follows it
  style=$(kreadconfig6 --file kdeglobals --group KDE --key widgetStyle 2>/dev/null || true)
  if [[ -n "$style" && "${style,,}" != breeze ]]; then
    kset kdeglobals KDE widgetStyle Breeze
    ok "widget style: Breeze (was $style, which ignores colour schemes; uninstall restores it)"
  fi
  if [[ -n "${DBUS_SESSION_BUS_ADDRESS:-}" ]]; then
    run plasma-apply-colorscheme "$scheme" >/dev/null 2>&1 && ok "Plasma colours: $scheme (Orrery ${PALETTE^^} and Orrery ${PALETTE^^} Light installed$( [[ "$MODE" == auto ]] && echo '; pick either in System Settings → Colours and Orrery follows'))" || warn "colours: pick $scheme in System Settings → Colours"
  else
    warn "colours installed: pick $scheme in System Settings → Colours"
  fi
fi

# icons: places, devices and a few system apps drawn from the Orrery glyphs; everything else from your own theme
if (( ICONS )) && [[ -d "$HERE/icons/Orrery-${PALETTE^^}" ]]; then
  # the theme you had before Orrery (recorded the first time), so ours can fall back to it
  base=$(awk -F'	' '$1=="kconfig" && $2=="kdeglobals" && $3=="Icons" && $4=="Theme" {print $5}' "$SETTINGS")
  [[ -z "$base" ]] && base=$(kreadconfig6 --file kdeglobals --group Icons --key Theme 2>/dev/null || true)
  [[ -z "$base" || "$base" == __absent__ || "$base" == Orrery-* ]] && base=breeze-dark
  # both themes (light mode, D19: Orrery X Light has ink icons); the light one falls back to a light theme
  for m in dark light; do
    t="Orrery-${PALETTE^^}$( [[ "$m" == light ]] && echo -Light || true)"
    [[ -d "$HERE/icons/$t" ]] || continue
    dest="$HOME/.local/share/icons/$t"
    put_dir "$HERE/icons/$t" "$dest"
    inh="$base"; [[ "$m" == light ]] && { inh="${base%-dark}"; [[ "$inh" == breeze-dark ]] && inh=breeze; }
    if (( ! DRY )); then
      dirs=$(cd "$dest" && find scalable -mindepth 1 -maxdepth 1 -type d | sort | paste -sd, -)
      { printf '[Icon Theme]\nName=Orrery %s%s\nComment=Orrery OS places and devices; the rest from %s\nInherits=%s,%s,hicolor\nDirectories=%s\n' \
          "${PALETTE^^}" "$( [[ "$m" == light ]] && echo ' Light')" "$inh" "$inh" "$( [[ "$m" == light ]] && echo breeze || echo breeze-dark)" "$dirs"
        for d in ${dirs//,/ }; do printf '\n[%s]\nSize=24\nMinSize=8\nMaxSize=512\nType=Scalable\nContext=%s\n' "$d" "${d#scalable/}"; done
      } > "$dest/index.theme"
      printf '%s\n' "$t" > "$S/$m/icontheme"
    fi
  done
  it="Orrery-${PALETTE^^}$( [[ "$NOW" == light && -d "$HERE/icons/Orrery-${PALETTE^^}-Light" ]] && echo -Light || true)"
  kset kdeglobals Icons Theme "$it"
  changeicons "$it"
  ok "icons: Orrery ${PALETTE^^} for places and devices, dark and light (the rest from $base)"
fi

# lock screen: the orrery with today's planet positions (as the Windows lock screen), in the palette
lockimg="$REPO/assets/wallpapers/png/orrery-$PALETTE-3840x2160.png"
if [[ -f "$lockimg" ]]; then
  put_raw "$lockimg" "$S/dark/lockscreen.png"
  put_raw "$REPO/assets/wallpapers/png/orrery-$PALETTE-light-3840x2160.png" "$S/light/lockscreen.png"
  # orrery-mode copies the mode's image here
  put_raw "$lockimg" "$HOME/.local/share/orrery/lockscreen.png"
  kset kscreenlockerrc Greeter WallpaperPlugin org.kde.image
  kset kscreenlockerrc Greeter/Wallpaper/org.kde.image/General Image "file://$HOME/.local/share/orrery/lockscreen.png"
  ok "lock screen: the orrery, palette $PALETTE, dark and light"
fi

# splash after login: the boot splash's frames, a session line and Plasma's startup stages
K="$HOME/.local/share/plasma/look-and-feel/org.orreryos.splash"
if [[ -d "$HERE/plymouth/orrery-$PALETTE/frames" && -f "$HERE/dist/palette-$PALETTE/ksplash/Splash.qml" ]]; then
  put "$HERE/dist/palette-$PALETTE/ksplash/metadata.json" "$K/metadata.json"
  put "$HERE/dist/palette-$PALETTE/ksplash/Splash.qml" "$K/contents/splash/Splash.qml"
  put_dir "$HERE/plymouth/orrery-$PALETTE/frames" "$K/contents/splash/images"
  kset ksplashrc KSplash Engine KSplashQML
  kset ksplashrc KSplash Theme org.orreryos.splash
  ok "splash after login: Orrery ${PALETTE^^} (test: ksplashqml --test org.orreryos.splash)"
fi

hdr "WALLPAPER"
# R5: Plasma's wallpaper is set through Plasma itself (gsettings / dconf have no effect on it)
plasma_js() { run qdbus6 org.kde.plasmashell /PlasmaShell org.kde.PlasmaShell.evaluateScript "$1" >/dev/null; }
if [[ "$WALL" == keep ]]; then
  ok "wallpaper kept"
elif ! command -v qdbus6 >/dev/null || [[ -z "${DBUS_SESSION_BUS_ADDRESS:-}" ]]; then
  warn "Plasma not reachable: set the wallpaper in System Settings → Wallpaper"
else
  if ! grep -q '^wallpaper' "$SETTINGS"; then
    # previous wallpaper: its plugin (image, plain colour, …) and its image or colour
    A="$HOME/.config/plasma-org.kde.plasma.desktop-appletsrc"
    plug=$(grep -m1 '^wallpaperplugin=' "$A" 2>/dev/null | cut -d= -f2- || true)
    val=$(grep -m1 '^Image=' "$A" 2>/dev/null | cut -d= -f2- || true)
    [[ "$plug" == org.kde.color ]] && val=$(grep -m1 '^Color=' "$A" 2>/dev/null | cut -d= -f2- || true)
    (( DRY )) || printf 'wallpaper	%s	-	-	%s
' "${plug:-org.kde.image}" "${val:-__absent__}" >> "$SETTINGS"
  fi
  if (( MOVING )); then
    # a Plasma wallpaper plugin (QML): also listed in System Settings → Wallpaper as "Orrery X (moving)"
    W="$HOME/.local/share/plasma/wallpapers/org.orreryos.orrery"
    case "$WALL" in engine) mode=engine ;; mark) mode=mark ;; *) mode=orrery ;; esac
    E="$REPO/assets/wallpapers/engine"
    if [[ "$mode" == engine ]]; then
      for f in "$E/orrery3d-moving-3840x2160.json" "$E/orrery3d-moving-1080x1920.json"; do [[ -f "$f" ]] || die "missing $f (node engine/wallpapers.mjs --moving)"; done
    fi
    # the plugin in both modes (its QML holds the colours); orrery-mode puts the mode's one in place
    for m in dark light; do
      p="$PALETTE"; [[ "$m" == light ]] && p="$PALETTE-light"
      P="$S/$m/plugin"
      put_dir "$HERE/dist/palette-$p/plasma-wallpaper" "$P"
      run sed -i "s/__MODE__/$mode/" "$P/contents/ui/main.qml"
      if [[ "$mode" == mark ]]; then
        T="$REPO/assets/wallpapers/engine/mark-turn/$p"
        [[ -f "$T/frame-47.png" ]] || die "missing $T (node engine/turntable.mjs)"
        run mkdir -p "$P/contents/images/turn"
        # scaled once to the size on screen (55 % of the short side), so Plasma doesn't scale 6 times a second
        side=$(( $(printf '%s\n' "${SCREEN%x*}" "${SCREEN#*x}" | sort -n | head -1) * 55 / 100 ))
        if command -v convert >/dev/null; then
          for f in "$T"/frame-*.png; do run convert "$f" -resize "${side}x${side}" "$P/contents/images/turn/$(basename "$f")"; done
        else
          run cp "$T"/frame-*.png "$P/contents/images/turn/"
          [[ "$m" == dark ]] && info "install imagemagick to make the turning mark lighter (frames are scaled on the fly)"
        fi
      fi
      if [[ "$mode" == engine ]]; then
        # the still layer (orbits and the Sun) and the projection data, for landscape and portrait screens
        run mkdir -p "$P/contents/images"
        run cp "$E/orrery3d-moving-$p-3840x2160.png" "$P/contents/images/still-landscape.png"
        run cp "$E/orrery3d-moving-$p-1080x1920.png" "$P/contents/images/still-portrait.png"
        (( DRY )) || printf '// GENERATED by setup.sh from assets/wallpapers/engine/orrery3d-moving-*.json\n.pragma library\nvar landscape = %s\nvar portrait = %s\n' \
          "$(cat "$E/orrery3d-moving-3840x2160.json")" "$(cat "$E/orrery3d-moving-1080x1920.json")" > "$P/contents/ui/engine.js"
      fi
      (( DRY )) || printf 'plugin\n-\n' > "$S/$m/wallpaper"
    done
    # this mode's plugin now, chosen as the wallpaper; orrery-mode (MODE, below) restarts Plasma's shell to load it
    put_dir "$S/$NOW/plugin" "$W"
    plasma_js "desktops().forEach(function(d){d.wallpaperPlugin='org.orreryos.orrery'})"
    systemctl --user -q is-active plasma-plasmashell.service 2>/dev/null || warn "log out and in (or run: plasmashell --replace) if the wallpaper doesn't change"
    ok "wallpaper: $WALL, moving ($mode), palette $PALETTE, dark and light$( (( ORBIT )) && echo ' (ORBIT panel kept)' || echo ' (ORBIT panel left out)')"
  elif [[ "$WALL" == flat ]]; then
    # the palette ground as Plasma's plain-colour wallpaper
    rgb=$(ground_rgb "$PALETTE")
    (( DRY )) || { printf 'color\n%s\n' "$rgb" > "$S/dark/wallpaper"; printf 'color\n%s\n' "$(ground_rgb "$PALETTE-light")" > "$S/light/wallpaper"; }
    ok "wallpaper: flat, palette $PALETTE ground ($rgb, $(ground_rgb "$PALETTE-light") in light mode)"
  else
    case "$WALL" in
      orrery) img="$REPO/assets/wallpapers/png/orrery-$PALETTE-3840x2160.png" ;;
      engine) img="$REPO/assets/wallpapers/engine/orrery3d-$PALETTE-3840x2160.png" ;;
      mark)   img="$REPO/assets/wallpapers/engine/mark3d-$PALETTE-3840x2160.png" ;;
    esac
    [[ -f "$img" ]] || die "missing $img"
    for m in dark light; do
      f="$img"; [[ "$m" == light ]] && f="${img/-$PALETTE-/-$PALETTE-light-}"
      [[ -f "$f" ]] || die "missing $f"
      dest="$HOME/.local/share/orrery/wallpaper-$WALL-$PALETTE$( [[ "$m" == light ]] && echo -light || true).png"
      put_raw "$f" "$dest"
      (( DRY )) || printf 'image\n%s\n' "$dest" > "$S/$m/wallpaper"
    done
    ok "wallpaper: $WALL ($(basename "$img")), dark and light"
  fi
fi

hdr "MODE"
# orrery-mode shows the mode now (and, with auto, again from login whenever the system's mode changes)
shown=""
if (( DRY )); then echo "  DRY  orrery-mode ($MODE)"; else
  printf '%s\n' "$MODE" > "$S/mode"; rm -f "$S/current"
  shown=$("$HOME/.local/bin/orrery-mode") || warn "orrery-mode failed"
  if [[ "$MODE" == auto ]] && [[ -n "${DBUS_SESSION_BUS_ADDRESS:-}" ]]; then
    pkill -u "$UID" -f 'orrery-mode --watch' || true
    setsid -f "$HOME/.local/bin/orrery-mode" --watch >/dev/null 2>&1 || true
  fi
fi
ok "mode: $( [[ "$MODE" == auto ]] && echo "follows the colour scheme (now $NOW)" || echo "$MODE (fixed)")${shown:+ — $shown}"

(( DRY )) || printf 'prev_palette=%s\nprev_mode=%s\nprev_host=%s\nprev_wall=%s\nprev_moving=%s\n' "$PALETTE" "$MODE" "$HOST" "$WALL" "$MOVING" > "$CHOICES"
hdr "RELOAD"
restart_desktop

printf '\n\e[97m// ORRERY.SETUP — COMPLETE\e[0m   palette %s · %s\n' "$PALETTE" "$HOST"
printf '\e[90m  check: ~/.local/bin/rice-status · undo: bash %s --uninstall\e[0m\n' "${BASH_SOURCE[0]}"
