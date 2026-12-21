#!/usr/bin/env bash
# Opens the HMI in Google Chrome kiosk mode on the Mac: full screen, no tabs, address bar or menus, the way an
# operator workstation shows it. Run it in a terminal on the Mac, not in the dev container: the browser lives there.
#
# The HMI must already run (scripts/dev.sh for the dev server on :4200, or `pnpm build && pnpm serve:dist` in
# frontend/ for the production build on :4300); VS Code forwards the port to the Mac.
# Without a port the script takes the production build when it answers, otherwise the dev server.
# Quit with Cmd+Q.
#
# Usage: scripts/kiosk.sh [port] [path]     e.g. scripts/kiosk.sh 4200 /tags   (default path /overview)

set -euo pipefail

if [ -f /.dockerenv ]; then
  echo "Run scripts/kiosk.sh in a terminal on the Mac: Chrome is not in the dev container." >&2
  exit 1
fi
if ! open -Ra "Google Chrome" 2>/dev/null; then
  echo "Google Chrome is not installed on this Mac." >&2
  exit 1
fi

answers() { curl --silent --output /dev/null --max-time 2 "http://127.0.0.1:$1/"; }

PORT="${1:-}"
SCREEN="${2:-/overview}"
if [ -z "$PORT" ]; then
  for candidate in 4300 4200; do
    if answers "$candidate"; then PORT="$candidate"; break; fi
  done
fi
if [ -z "$PORT" ] || ! answers "$PORT"; then
  echo "No HMI on http://127.0.0.1:${PORT:-4300 or 4200}/: start scripts/dev.sh or pnpm serve:dist first," >&2
  echo "and keep VS Code open with the dev container (it forwards the port)." >&2
  exit 1
fi

URL="http://127.0.0.1:$PORT$SCREEN"
# A profile of its own: without it Chrome opens a tab in the running window and ignores --kiosk; it also keeps
# your bookmarks and extensions out of the operator view. -n starts a new Chrome next to the usual one.
PROFILE="${TMPDIR:-/tmp}/scada-lab-hmi-kiosk"
echo "Opening $URL in kiosk mode (Cmd+Q to quit)"
open -na "Google Chrome" --args \
  --kiosk --app="$URL" \
  --user-data-dir="$PROFILE" \
  --no-first-run --noerrdialogs --disable-session-crashed-bubble
