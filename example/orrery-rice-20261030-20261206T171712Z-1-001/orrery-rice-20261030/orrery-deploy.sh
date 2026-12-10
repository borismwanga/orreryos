#!/usr/bin/env bash
# Orrery rice deploy script
# Run from the directory containing this file (the extracted bundle).
# Usage: bash orrery-deploy.sh [--dry-run]
set -euo pipefail

DRY=0
[[ "${1:-}" == "--dry-run" ]] && DRY=1

BUNDLE_DIR="$(cd "$(dirname "$0")" && pwd)"
RICE_DIR="$BUNDLE_DIR/rice"

# ── helpers ──────────────────────────────────────────────────────────────────

run() { [[ $DRY -eq 1 ]] && echo "  DRY  $*" || "$@"; }
info() { printf '\e[97m  ──  \e[0m%s\n' "$*"; }
ok()   { printf '\e[97m  OK  \e[0m%s\n' "$*"; }
fail() { printf '\e[91m FAIL \e[0m%s\n' "$*" >&2; exit 1; }

# ── dependency check ─────────────────────────────────────────────────────────

info "Checking dependencies..."
MISSING=()
for cmd in conky plank kitty starship kwriteconfig6 dconf gsettings; do
    command -v "$cmd" &>/dev/null || MISSING+=("$cmd")
done
[[ ${#MISSING[@]} -gt 0 ]] && fail "Missing: ${MISSING[*]}  — install them first (see README)"
ok "All required tools present"

# ── machine-specific detection ───────────────────────────────────────────────

info "Detecting hardware..."

# Network interface: first non-loopback wireless
NET_IF=$(ip -o link show | awk -F': ' '!/lo|docker|veth|br-/{print $2}' | grep -E '^w' | head -1)
[[ -z "$NET_IF" ]] && NET_IF="wlp0s20f3"
ok "Network interface: $NET_IF"

# Battery
BAT=""
for b in /sys/class/power_supply/BAT{0,1,2}; do
    [[ -e "$b" ]] && BAT=$(basename "$b") && break
done
[[ -z "$BAT" ]] && BAT="BAT0"
ok "Battery: $BAT"

# Current user home
TARGET_HOME="$HOME"

# ── create directories ───────────────────────────────────────────────────────

info "Creating directories..."
run mkdir -p \
    "$TARGET_HOME/.config/conky" \
    "$TARGET_HOME/.config/kitty" \
    "$TARGET_HOME/.config/waybar" \
    "$TARGET_HOME/.config/hypr" \
    "$TARGET_HOME/.config/autostart" \
    "$TARGET_HOME/.local/bin" \
    "$TARGET_HOME/.local/share/plank/themes/Orrery"
ok "Directories ready"

# ── deploy configs (with machine-specific substitutions) ─────────────────────

info "Installing Conky configs..."
for conf in orrery.conf procs.conf clock.conf; do
    run sed \
        -e "s|wlp0s20f3|$NET_IF|g" \
        -e "s|BAT0|$BAT|g" \
        "$RICE_DIR/conky/$conf" > /tmp/orrery_tmp_conf
    run cp /tmp/orrery_tmp_conf "$TARGET_HOME/.config/conky/$conf"
done

# orbital.conf: also fix hardcoded lua_load path
run sed \
    -e "s|/home/boris|$TARGET_HOME|g" \
    "$RICE_DIR/conky/orbital.conf" > /tmp/orrery_tmp_conf
run cp /tmp/orrery_tmp_conf "$TARGET_HOME/.config/conky/orbital.conf"
run cp "$RICE_DIR/conky/orbital.lua" "$TARGET_HOME/.config/conky/orbital.lua"
ok "Conky configs installed"

info "Installing Kitty config..."
run cp "$RICE_DIR/kitty/kitty.conf" "$TARGET_HOME/.config/kitty/kitty.conf"
ok "Kitty config installed"

info "Installing Starship prompt..."
run cp "$RICE_DIR/starship.toml" "$TARGET_HOME/.config/starship.toml"
# Wire starship into .zshrc if not already present
if ! grep -q 'starship init zsh' "$TARGET_HOME/.zshrc" 2>/dev/null; then
    run bash -c "echo 'eval \"\$(starship init zsh)\"' >> \"$TARGET_HOME/.zshrc\""
    ok "Starship wired into .zshrc"
else
    ok "Starship already in .zshrc"
fi

info "Installing Waybar config..."
run sed \
    -e "s|wlp0s20f3|$NET_IF|g" \
    -e "s|BAT0|$BAT|g" \
    "$RICE_DIR/waybar/config" > /tmp/orrery_tmp_conf
run cp /tmp/orrery_tmp_conf "$TARGET_HOME/.config/waybar/config"
run cp "$RICE_DIR/waybar/style.css" "$TARGET_HOME/.config/waybar/style.css"
ok "Waybar config installed"

info "Installing Hyprland config..."
run cp "$RICE_DIR/hypr/hyprland.conf" "$TARGET_HOME/.config/hypr/hyprland.conf"
ok "Hyprland config installed (review kb_layout for your locale)"

info "Installing Plank theme..."
run cp "$RICE_DIR/plank/dock.theme" "$TARGET_HOME/.local/share/plank/themes/Orrery/dock.theme"
ok "Plank theme installed"

info "Installing launcher scripts..."
for script in conky-launch plank-launch rice-status; do
    run sed "s|/home/boris|$TARGET_HOME|g" "$RICE_DIR/bin/$script" > /tmp/orrery_tmp_bin
    run cp /tmp/orrery_tmp_bin "$TARGET_HOME/.local/bin/$script"
    run chmod +x "$TARGET_HOME/.local/bin/$script"
done
ok "Launcher scripts installed"

# ── autostart entries ─────────────────────────────────────────────────────────

info "Installing autostart entries..."
for desktop in Plank.desktop Kitty.desktop Conky.desktop Conky-Orbital.desktop Conky-Procs.desktop Conky-Clock.desktop; do
    run cp "$RICE_DIR/autostart/$desktop" "$TARGET_HOME/.config/autostart/$desktop"
done
ok "Autostart entries installed"

# ── KDE/Plasma settings ───────────────────────────────────────────────────────

info "Applying KWin settings..."
run kwriteconfig6 --file kwinrc --group "org.kde.kdecoration2" --key "BorderSize" "None"
run kwriteconfig6 --file kwinrc --group "ModifierOnlyShortcuts" --key "Meta" "org.kde.krunner,/App,,toggleDisplay"
run kwriteconfig6 --file kwinrc --group "Plugins" --key "poloniumEnabled" "true"
ok "KWin settings applied"

info "Applying KWin window rules..."
run cp "$RICE_DIR/kde/kwinrulesrc" "$TARGET_HOME/.config/kwinrulesrc"
ok "KWin rules applied"

info "Applying terminal defaults..."
run kwriteconfig6 --file kdeglobals --group "General" --key "TerminalApplication" "kitty"
run kwriteconfig6 --file kdeglobals --group "General" --key "TerminalService" "kitty.desktop"
ok "Terminal defaults set to kitty"

info "Setting wallpaper (solid #0a0a0a via dconf)..."
run dconf write /org/kde/plasma/desktoptheme "'default'" 2>/dev/null || true
# Plasma wallpaper is session-managed — a plain color is easier via gsettings
run gsettings set org.gnome.desktop.background primary-color '#0a0a0a' 2>/dev/null || true
ok "Wallpaper note: set to solid #0a0a0a in System Settings → Wallpaper → Plain Color if it doesn't apply"

# ── Polonium tiler ────────────────────────────────────────────────────────────

if [[ -d "$RICE_DIR/polonium" ]]; then
    info "Installing Polonium tiler..."
    run cp -r "$RICE_DIR/polonium" "$TARGET_HOME/.local/share/kwin/scripts/polonium"
    ok "Polonium installed — restart KWin or log out to activate"
else
    ok "Polonium not in bundle — install manually (see README)"
fi

# ── PATH check ────────────────────────────────────────────────────────────────

if ! echo "$PATH" | grep -q "$TARGET_HOME/.local/bin"; then
    info "Adding ~/.local/bin to PATH in .zshrc..."
    run bash -c "echo 'export PATH=\"\$HOME/.local/bin:\$PATH\"' >> \"$TARGET_HOME/.zshrc\""
fi

# ── done ─────────────────────────────────────────────────────────────────────

echo ""
printf '\e[97m// ORRERY.DEPLOY — COMPLETE\e[0m\n'
printf '\e[90m────────────────────────────────────────\e[0m\n'
printf '  Next steps:\n'
printf '  1. Log out and back in (activates autostart + KWin rules)\n'
printf '  2. Run:  ~/.local/bin/rice-status\n'
printf '  3. If on Wayland (Hyprland), ignore Plank/Conky — use Waybar + hyprpaper\n'
printf '  4. Check kb_layout in ~/.config/hypr/hyprland.conf (currently: be)\n'
printf '\e[90m────────────────────────────────────────\e[0m\n'
