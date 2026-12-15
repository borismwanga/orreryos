#!/usr/bin/env bash
# ORRERY OS — the system part on Linux (needs root): login screen (SDDM) and boot splash (Plymouth).
# Run after setup.sh; it reuses its palette and host code. Records what it changes in /var/lib/orrery.
#
#   sudo bash platforms/linux/setup-system.sh [--palette a|b|c] [--host 0xL13] [--no-splash] [--no-login]
#   sudo bash platforms/linux/setup-system.sh --uninstall
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "run with sudo: sudo bash $0 $*" >&2; exit 1; }

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
STATE=/var/lib/orrery
PALETTE="" HOST="" SPLASH=1 LOGIN=1 UNINSTALL=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --palette) PALETTE="$2"; shift 2 ;; --host) HOST="$2"; shift 2 ;;
    --no-splash) SPLASH=0; shift ;; --no-login) LOGIN=0; shift ;;
    --uninstall) UNINSTALL=1; shift ;; -h|--help) sed -n 2,7p "$0"; exit 0 ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done
ok()   { printf '\e[97m  OK   \e[0m%s\n' "$*"; }
info() { printf '\e[90m  ──   \e[0m%s\n' "$*"; }
warn() { printf '\e[93m  WARN \e[0m%s\n' "$*"; }
die()  { printf '\e[91m  FAIL \e[0m%s\n' "$*" >&2; exit 1; }
export PATH="$PATH:/usr/sbin:/sbin"
mkdir -p "$STATE"

if (( UNINSTALL )); then
  printf '\n\e[97m// ORRERY.SYSTEM — UNINSTALL\e[0m\n'
  [[ -f "$STATE/system.tsv" ]] || { ok "nothing to undo"; exit 0; }
  rm -f /etc/sddm.conf.d/zz-orrery.conf && rm -rf /usr/share/sddm/themes/orrery && ok "login screen: back to your previous theme"
  if [[ -f "$STATE/grub.bak" ]]; then cp "$STATE/grub.bak" /etc/default/grub; update-grub >/dev/null 2>&1 && ok "boot line restored"; fi
  prev=$(awk -F'\t' '$1=="plymouth"{print $2}' "$STATE/system.tsv")
  if [[ -n "$prev" ]]; then plymouth-set-default-theme -R "$prev" >/dev/null 2>&1 && ok "boot splash: $prev again"; fi
  rm -rf /usr/share/plymouth/themes/orrery-a /usr/share/plymouth/themes/orrery-b /usr/share/plymouth/themes/orrery-c
  rm -rf "$STATE"
  printf '\e[97m// ORRERY.SYSTEM — UNINSTALL COMPLETE\e[0m\n'; exit 0
fi

# defaults: the palette and host code the user picked in setup.sh
U="${SUDO_USER:-}"; UH=$(getent passwd "$U" | cut -d: -f6 2>/dev/null || true)
[[ -n "$UH" && -f "$UH/.config/orrery/choices" ]] && . "$UH/.config/orrery/choices"
PALETTE="${PALETTE:-${prev_palette:-a}}"; HOST="${HOST:-${prev_host:-0xL13}}"
[[ "$PALETTE" =~ ^(a|b|c)$ ]] || die "palette must be a, b or c"
printf '\n\e[97m// ORRERY.SYSTEM — LINUX\e[0m   palette %s · %s\n' "$PALETTE" "$HOST"
touch "$STATE/system.tsv"

if (( LOGIN )); then
  command -v sddm >/dev/null || die "SDDM isn't installed (sudo apt install sddm), or run with --no-login"
  T=/usr/share/sddm/themes/orrery
  rm -rf "$T"; cp -r "$HERE/dist/palette-$PALETTE/sddm/orrery" "$T"
  cp "$REPO/assets/wallpapers/png/orrery-$PALETTE-3840x2160.png" "$T/background.png"
  sed -i "s/__HOST__/$HOST/" "$T/theme.conf"
  # zz-: read last, so it wins over kde_settings.conf; removing the file restores the previous theme
  printf '# Orrery OS (setup-system.sh): remove this file to go back\n[Theme]\nCurrent=orrery\n\n[General]\n# no on-screen keyboard popping up on the password field\nInputMethod=\n' > /etc/sddm.conf.d/zz-orrery.conf
  ok "login screen: Orrery (palette $PALETTE, $HOST); test: sddm-greeter-qt6 --test-mode --theme $T"
fi

if (( SPLASH )); then
  command -v plymouth-set-default-theme >/dev/null || die "Plymouth tools missing: sudo apt install plymouth plymouth-themes, or run with --no-splash"
  src="$HERE/plymouth/orrery-$PALETTE"
  [[ -d "$src" ]] || die "missing $src (node engine/plymouth.mjs)"
  grep -q '^plymouth' "$STATE/system.tsv" || printf 'plymouth\t%s\n' "$(plymouth-set-default-theme)" >> "$STATE/system.tsv"
  rm -rf "/usr/share/plymouth/themes/orrery-$PALETTE"; cp -r "$src" "/usr/share/plymouth/themes/orrery-$PALETTE"
  rm -f "/usr/share/plymouth/themes/orrery-$PALETTE/README.md"
  # the splash only shows with "splash" on the kernel command line
  if ! grep -qE '^GRUB_CMDLINE_LINUX_DEFAULT=.*\bsplash\b' /etc/default/grub; then
    [[ -f "$STATE/grub.bak" ]] || cp /etc/default/grub "$STATE/grub.bak"
    sed -i -E 's/^(GRUB_CMDLINE_LINUX_DEFAULT="[^"]*)"/\1 splash"/' /etc/default/grub
    update-grub >/dev/null 2>&1 && ok "boot line: splash added (previous /etc/default/grub kept in $STATE)"
  fi
  info "rebuilding the initramfs with the splash (about a minute)…"
  plymouth-set-default-theme -R "orrery-$PALETTE" >/dev/null 2>&1 && ok "boot splash: orrery-$PALETTE"
fi
printf '\e[97m// ORRERY.SYSTEM — COMPLETE\e[0m   reboot to see the splash and the login screen · undo: sudo bash %s --uninstall\n' "$0"
