#!/usr/bin/env bash
# The REST API of the SCADA from the terminal, as a logged-in user (ADR-0044): curl with the cookie of the session.
#
# Usage: scripts/api.sh login <login>            asks for the password; a Viewer is enough to look
#        scripts/api.sh /tags                    GET /api/v1/tags; more arguments go to curl
#        scripts/api.sh /alarms/WTG05.OverPower/acknowledge --json '{"number":1}' -i
#        scripts/api.sh logout
#
# SCADA_URL sets another address, SCADA_SESSION another file of the session, to be two users at once.

set -euo pipefail

url="${SCADA_URL:-http://localhost:5059}"
session="${SCADA_SESSION:-${XDG_CACHE_HOME:-$HOME/.cache}/scada-lab/session}"

if [ $# -eq 0 ]; then
  sed -n '4,9s/^# \{0,1\}//p' "$0" >&2
  exit 2
fi

case "$1" in
  login)
    login="${2:?the login is missing: scripts/api.sh login <login>}"
    read -rsp 'Password: ' password
    echo >&2
    mkdir -p "$(dirname "$session")"
    umask 077 # The cookie is as good as the password while the session lives.
    # Through pipes: an argument would be visible in the list of processes.
    printf '%s\0%s' "$login" "$password" \
      | jq -Rsc 'split("\u0000") | {login: .[0], password: .[1]}' \
      | curl -sS --fail-with-body -b "$session" -c "$session" "$url/api/v1/session" -H 'Content-Type: application/json' --data-binary @-
    echo
    ;;
  logout)
    curl -sS --fail-with-body -b "$session" -c "$session" -X DELETE "$url/api/v1/session"
    ;;
  /*)
    if [ ! -f "$session" ]; then
      echo "Not logged in: scripts/api.sh login <login>" >&2
      exit 1
    fi
    path="$1"
    shift
    curl -sS -b "$session" "$url/api/v1$path" "$@"
    ;;
  *)
    echo "Unknown command \"$1\": login, logout or a path such as /tags." >&2
    exit 2
    ;;
esac
