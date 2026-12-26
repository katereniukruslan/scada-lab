#!/usr/bin/env bash
# Opens the development window: one Zellij session with every process of the system in its own pane
# (scripts/dev-layout.kdl): the simulator (Modbus TCP :5020), the SCADA (http://localhost:5059) and the Angular dev
# server (http://localhost:4200).
#
# Run it from any terminal:
#   - on the Mac (Terminal, iTerm, Ghostty): it finds the running dev container and opens the window inside it;
#   - inside the dev container: it opens the window right there.
# Closing the window leaves the processes running; running the script again returns to the same session.
# To stop everything: `scripts/dev.sh stop`, or Ctrl+Q in the window.
#
# Usage: scripts/dev.sh          one turbine over Modbus (dev-layout.kdl)
#        scripts/dev.sh farm     the demo farm through the turbine gateway over OPC UA (farm-layout.kdl, ADR-0034)
#        scripts/dev.sh --no-web, scripts/dev.sh farm --no-web
#                                the same without the Angular dev server, e.g. to run it yourself with `pnpm start`
#        scripts/dev.sh stop     stop everything: both windows and any service of this repository left on its port

set -euo pipefail

usage() {
  echo "Usage: scripts/dev.sh [farm] [--no-web] | stop" >&2
  exit 2
}

ARGS=("$@")
MODE="dev"
WEB=true
if [ $# -gt 0 ] && [ "$1" != --no-web ]; then
  MODE="$1"
  shift
fi
if [ "${1:-}" = --no-web ] && [ "$MODE" != stop ]; then
  WEB=false
  shift
fi
[ $# -eq 0 ] || usage

case "$MODE" in
  dev)  SESSION="scada-lab";      LAYOUT="dev-layout.kdl" ;;
  farm) SESSION="scada-lab-farm"; LAYOUT="farm-layout.kdl" ;;
  stop) ;;
  *)    usage ;;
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
    --env TERM="${TERM:-xterm-256color}" "$CONTAINER" bash scripts/dev.sh ${ARGS[@]+"${ARGS[@]}"}
fi

if ! command -v zellij >/dev/null; then
  echo "zellij is not installed: rebuild the dev container (it is installed by .devcontainer/post-create.sh)." >&2
  exit 1
fi

# ---------- stop ----------

PORTS=(5020 5021 5022 5023 5024 5025 5026 5027 4840 5059 5061 4200) # turbines, gateway, SCADA, Lab service, HMI

# The processes that hold our ports, one "pid" per line.
holders() {
  local filter="" port
  for port in "${PORTS[@]}"; do filter+="${filter:+ or }sport = :$port"; done
  ss -ltnpH "( $filter )" | grep -Eo 'pid=[0-9]+' | cut -d= -f2 | sort -un || true
}

# Whether a process was started from this repository: another program on the same port is not ours to stop.
is_ours() {
  [[ "$(readlink "/proc/$1/cwd" 2>/dev/null)/" == "$WORKSPACE"/* ]] || tr '\0' ' ' <"/proc/$1/cmdline" 2>/dev/null | grep -qF "$WORKSPACE/"
}

ours() { local pid; for pid in $(holders); do ! is_ours "$pid" || echo "$pid"; done; }

wait_until_stopped() { # seconds
  local end=$((SECONDS + $1))
  while [ -n "$(ours)" ] && ((SECONDS < end)); do sleep 0.5; done
}

stop_all() {
  local session pid pids
  for session in scada-lab scada-lab-farm; do
    if zellij list-sessions --short 2>/dev/null | grep -qx "$session"; then
      echo "stopping the window $session"
      zellij delete-session --force "$session" >/dev/null
    fi
  done
  wait_until_stopped 10

  # Started by hand in a terminal, or left behind by a closed window. farm.sh first: it stops its own turbines.
  for pid in $(pgrep -f '^bash (.*/)?scripts/farm\.sh') $(ours); do
    if is_ours "$pid"; then
      echo "stopping pid $pid: $(tr '\0' ' ' <"/proc/$pid/cmdline" 2>/dev/null | cut -c1-120)"
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait_until_stopped 10

  pids="$(holders)"
  if [ -z "$pids" ]; then
    echo "everything is stopped"
    return 0
  fi
  echo "these processes still hold our ports; check them before you stop them yourself:" >&2
  for pid in $pids; do ps -o pid=,args= -p "$pid" | cut -c1-160 >&2; done
  return 1
}

if [ "$MODE" = stop ]; then
  stop_all
  exit
fi

# ---------- start ----------

# A running session: attach to it. An exited one (e.g. after the container restarted): delete it and start fresh,
# so that the processes run again from the layout.
SESSIONS="$(zellij list-sessions --no-formatting 2>/dev/null || true)"
if printf '%s\n' "$SESSIONS" | grep -q "^$SESSION " && ! printf '%s\n' "$SESSIONS" | grep -q "^$SESSION .*EXITED"; then
  exec zellij attach "$SESSION"
fi
zellij delete-session "$SESSION" >/dev/null 2>&1 || true
LAYOUT_FILE="$WORKSPACE/scripts/$LAYOUT"
if ! $WEB; then
  # The same layout without its web pane, so that there is one description of each window.
  LAYOUT_FILE="${TMPDIR:-/tmp}/scada-lab-no-web-$LAYOUT"
  sed '/pane name="web:/,/^ *}/d' "$WORKSPACE/scripts/$LAYOUT" >"$LAYOUT_FILE"
fi
exec zellij --session "$SESSION" --new-session-with-layout "$LAYOUT_FILE"
