#!/usr/bin/env bash
# Opens the development window: one Zellij session with every process of the system in its own pane
# (scripts/dev-layout.kdl): the simulator (Modbus TCP :5020), the SCADA (http://localhost:5059) and the Angular dev
# server (http://localhost:4200).
#
# Run it from any terminal:
#   - on the Mac (Terminal, iTerm, Ghostty): it finds the running dev container and opens the window inside it;
#   - inside the dev container: it opens the window right there.
# Closing the window leaves the processes running; running the script again returns to the same session.
# To stop everything: Ctrl+Q (quit Zellij), or `zellij kill-session scada-lab` inside the container.
#
# Usage: scripts/dev.sh          one turbine over Modbus (dev-layout.kdl)
#        scripts/dev.sh farm     the demo farm through the turbine gateway over OPC UA (farm-layout.kdl, ADR-0034)

set -euo pipefail

MODE="${1:-dev}"
case "$MODE" in
  dev)  SESSION="scada-lab";      LAYOUT="dev-layout.kdl" ;;
  farm) SESSION="scada-lab-farm"; LAYOUT="farm-layout.kdl" ;;
  *)    echo "Usage: scripts/dev.sh [farm]" >&2; exit 2 ;;
esac
WORKSPACE="/workspaces/scada-lab"

# On the host: no /.dockerenv. Find the dev container by the label the Dev Containers extension puts on it
# (the repository folder on the host) and run this same script inside it.
if [ ! -f /.dockerenv ]; then
  ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  CONTAINER="$(docker ps --quiet --filter "label=devcontainer.local_folder=$ROOT")"
  if [ -z "$CONTAINER" ]; then
    echo "The dev container for $ROOT is not running: open the folder in VS Code (Reopen in Container) first." >&2
    exit 1
  fi
  exec docker exec --interactive --tty --user vscode --workdir "$WORKSPACE" \
    --env TERM="${TERM:-xterm-256color}" "$CONTAINER" bash scripts/dev.sh "$MODE"
fi

if ! command -v zellij >/dev/null; then
  echo "zellij is not installed: rebuild the dev container (it is installed by .devcontainer/post-create.sh)." >&2
  exit 1
fi

# A running session: attach to it. An exited one (e.g. after the container restarted): delete it and start fresh,
# so that the processes run again from the layout.
SESSIONS="$(zellij list-sessions --no-formatting 2>/dev/null || true)"
if printf '%s\n' "$SESSIONS" | grep -q "^$SESSION " && ! printf '%s\n' "$SESSIONS" | grep -q "^$SESSION .*EXITED"; then
  exec zellij attach "$SESSION"
fi
zellij delete-session "$SESSION" >/dev/null 2>&1 || true
exec zellij --session "$SESSION" --new-session-with-layout "$WORKSPACE/scripts/$LAYOUT"
