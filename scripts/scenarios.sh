#!/usr/bin/env bash
# Runs the stage 0 lab scenarios (docs/lab/scenarios.md) and shows every side in one terminal:
#   [sim]     the simulator log
#   [client]  what the Modbus client (mbpoll) received          (default mode, week 1)
#   [scada]   the SCADA log: tag values with data quality      (--scada mode, week 2)
# Each scenario: predict (questions, press Enter) -> run -> expected (compare with what you saw).
#
# Usage:
#   scripts/scenarios.sh                 all device-side scenarios (simulator + mbpoll)
#   scripts/scenarios.sh --scada         all SCADA-side scenarios (simulator + SCADA server)
#   scripts/scenarios.sh --scada S-03    only these
#   scripts/scenarios.sh --no-pause      do not wait for Enter (for a quick check)
#   scripts/scenarios.sh --list          list scenarios
#
# The script starts its own simulator (wind frozen at 8 m/s, 1026.455 kW) and SCADA, and stops only them on exit.
#
# Layout: scenarios/lib.sh (shared helpers), scenarios/device.sh (simulator + mbpoll), scenarios/scada.sh (simulator + SCADA).
# A new side (e.g. the browser in week 3) is a new file there plus one mode below.

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HERE="$ROOT/scripts/scenarios"

# shellcheck source=scenarios/lib.sh
source "$HERE/lib.sh"
# shellcheck source=scenarios/device.sh
source "$HERE/device.sh"
# shellcheck source=scenarios/scada.sh
source "$HERE/scada.sh"

trap cleanup EXIT
trap 'exit 130' INT

# ---------- main ----------

SELECTED=()
for arg in "$@"; do
    case "$arg" in
        --no-pause) PAUSE=0 ;;
        --scada) MODE=scada ;;
        --list) say "Device side: ${ALL[*]}"; say "SCADA side (--scada): ${ALL_SCADA[*]}"; say "Cards: docs/lab/scenarios.md"; trap - EXIT; exit 0 ;;
        -h|--help) sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; trap - EXIT; exit 0 ;;
        *) SELECTED+=("${arg^^}") ;;
    esac
done
if [[ "$MODE" == scada ]]; then
    declare -n TABLE=RUN_SCADA; DEFAULT=("${ALL_SCADA[@]}")
else
    declare -n TABLE=RUN; DEFAULT=("${ALL[@]}")
fi
for id in "${SELECTED[@]}"; do
    [[ -n "${TABLE[$id]:-}" ]] || fail "Unknown scenario in $MODE mode: $id (try --list)"
done
(( ${#SELECTED[@]} )) || SELECTED=("${DEFAULT[@]}")

command -v mbpoll > /dev/null || fail "mbpoll not found: run this inside the dev container."
port_busy && fail "Port $PORT is already in use — another simulator is running. Stop it (Ctrl+C in its terminal) and try again."
if [[ "$MODE" == scada ]] && ss -ltn | grep -q ":$SCADA_PORT "; then
    fail "Port $SCADA_PORT is already in use — another SCADA is running. Stop it and try again."
fi

note "Building..."
dotnet build "$ROOT/ScadaLab.slnx" -nologo -v q > "$WORK/build.log" 2>&1 || fail "Build failed, see $WORK/build.log"

start_sim --Simulator:Wind:StdDevMs=0
if [[ "$MODE" == scada ]]; then
    say "${CYAN}[sim]${RESET}    = simulator log    ${MAGENTA}[scada]${RESET}  = SCADA log: tag value and data quality"
else
    say "${CYAN}[sim]${RESET}    = simulator log    ${YELLOW}[client]${RESET} = what mbpoll received"
fi

for id in "${SELECTED[@]}"; do
    "${TABLE[$id]}"
done

head1 "Done"
say "Write down what surprised you: private/ru/docs/journal/."
