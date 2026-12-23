#!/bin/bash
# ORRERY OS — light mode on macOS (V1.1, D19): show the panels, wallpaper and icons in dark or light.
# setup.sh copies this to ~/.config/orrery/ with one folder per mode beside it (mode/dark, mode/light: the Übersicht
# widgets, the turning mark's frames, the wallpapers, the folder icons, the highlight colour) and runs it once.
# With --mode auto, the Übersicht widget orrery/mode.jsx runs it every 3 s with --check, which does nothing unless
# macOS' appearance changed. kitty, new terminals (starship, fastfetch) and the web pages follow the appearance
# by themselves.
#
#   orrery-mode.sh            the mode setup.sh chose (auto: macOS' appearance)
#   orrery-mode.sh light      show light now (auto puts it back at the next check)
#   orrery-mode.sh --check    apply only if the mode to show changed
# Written for the bash 3.2 that ships with macOS.
set -u
STATE="$HOME/.config/orrery"
UB="$HOME/Library/Application Support/Übersicht/widgets/orrery"
want=$(cat "$STATE/mode/mode" 2>/dev/null || echo dark)
check=0
case "${1:-}" in
  --check) check=1 ;;
  dark|light) want="$1" ;;
esac
if [ "$want" = auto ]; then
  # AppleInterfaceStyle is "Dark" in dark mode and absent in light mode
  if defaults read -g AppleInterfaceStyle 2>/dev/null | grep -q Dark; then want=dark; else want=light; fi
fi
[ "$check" = 1 ] && [ "$(cat "$STATE/mode/current" 2>/dev/null)" = "$want" ] && exit 0
src="$STATE/mode/$want"
[ -d "$src" ] || { echo "orrery mode: no $src (run setup.sh)" >&2; exit 1; }

# panels: Übersicht reloads a widget when its file changes
for f in "$src"/*.jsx; do [ -e "$f" ] && cp "$f" "$UB/"; done
if [ -d "$src/turn" ]; then rm -rf "$UB/turn"; cp -R "$src/turn" "$UB/turn"; fi

# wallpaper through AppKit (no AppleScript, so no permission prompt): main screen, then the others
if [ -f "$src/wallpaper" ]; then
  main=$(sed -n 1p "$src/wallpaper"); other=$(sed -n 2p "$src/wallpaper"); other="${other:-$main}"
  osascript -l JavaScript -e "ObjC.import(\"AppKit\"); const ws = \$.NSWorkspace.sharedWorkspace, s = \$.NSScreen.screens;
    const a = \$.NSURL.fileURLWithPath(\"$main\"), b = \$.NSURL.fileURLWithPath(\"$other\");
    for (let i = 0; i < s.count; i++) ws.setDesktopImageURLForScreenOptionsError(i === 0 ? a : b, s.objectAtIndex(i), \$({}), null); \"ok\"" >/dev/null 2>&1
fi
# Orrery folder icons: "folder<TAB>image" per line, all set in one go
if [ -s "$src/icons" ]; then
  js='ObjC.import("AppKit"); const ws = $.NSWorkspace.sharedWorkspace;'
  while IFS="	" read -r folder img; do
    [ -d "$folder" ] && [ -f "$img" ] && js="$js ws.setIconForFileOptions(\$.NSImage.alloc.initWithContentsOfFile(\"$img\"), \"$folder\", 0);"
  done < "$src/icons"
  # Desktop, Documents and Downloads are protected folders: the first time, macOS asks whether Übersicht may change
  # them. Until it's answered (or if it's refused) the call waits, so it gets 10 s and the switch carries on.
  osascript -l JavaScript -e "$js \"ok\"" >/dev/null 2>&1 &
  p=$! i=0
  while kill -0 "$p" 2>/dev/null && [ "$i" -lt 20 ]; do sleep 0.5; i=$((i + 1)); done
  kill "$p" 2>/dev/null
fi
# text selection colour (apps pick it up when they next start)
[ -f "$src/highlight" ] && defaults write -g AppleHighlightColor -string "$(cat "$src/highlight")"

echo "$want" > "$STATE/mode/current"
echo "orrery mode: $want"
