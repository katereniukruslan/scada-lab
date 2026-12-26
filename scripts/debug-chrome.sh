#!/usr/bin/env bash
# Opens Google Chrome on the Mac with a debugging port, so that an agent in the dev container can look at the HMI
# through the Chrome DevTools MCP server (COMMANDS.md). Run it in a terminal on the Mac.
#
# Whoever reaches the port controls this browser: it listens on the Mac only and has a profile of its own.
# Do not sign in to anything here. Quit it with Cmd+Q when it is not needed.
#
# Usage: scripts/debug-chrome.sh [url]     default http://localhost:4200/overview

set -euo pipefail

if [ -f /.dockerenv ]; then
  echo "Run scripts/debug-chrome.sh in a terminal on the Mac: Chrome is not in the dev container." >&2
  exit 1
fi

PORT=9222
if curl --silent --output /dev/null --max-time 2 "http://127.0.0.1:$PORT/json/version"; then
  echo "A Chrome with the debugging port $PORT already runs."
  exit 0
fi

# Chrome ignores the port with the usual profile (since version 136).
open -na "Google Chrome" --args \
  --remote-debugging-port="$PORT" \
  --user-data-dir="${TMPDIR:-/tmp}/scada-lab-hmi-debug" \
  --no-first-run --no-default-browser-check \
  "${1:-http://localhost:4200/overview}"

for _ in $(seq 1 20); do
  if curl --silent --output /dev/null --max-time 1 "http://127.0.0.1:$PORT/json/version"; then
    echo "Chrome listens on 127.0.0.1:$PORT"
    exit 0
  fi
  sleep 0.5
done
echo "Chrome does not answer on port $PORT." >&2
exit 1
