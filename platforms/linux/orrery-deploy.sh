#!/bin/sh
# Replaced by setup.sh (guided, with backup and uninstall). Kept so old instructions still work, with sh or bash:
#   sh orrery-deploy.sh            → bash setup.sh
#   ORRERY_PALETTE=b sh orrery-deploy.sh
HERE=$(cd "$(dirname "$0")" && pwd)
echo "orrery-deploy.sh is now setup.sh: starting it."
if [ -n "${ORRERY_PALETTE:-}" ]; then exec bash "$HERE/setup.sh" --palette "$ORRERY_PALETTE" "$@"; fi
exec bash "$HERE/setup.sh" "$@"
