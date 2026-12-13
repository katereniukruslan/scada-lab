#!/usr/bin/env bash
# Runs the stage 0 lab scenarios (docs/lab/scenarios.md) against the simulator and shows both sides:
#   [sim]     the simulator log
#   [client]  what the Modbus client (mbpoll) received
# Each scenario: predict (questions, press Enter) -> run -> expected (compare with what you saw).
#
# Usage:
#   scripts/scenarios.sh                 all scenarios
#   scripts/scenarios.sh S-05 S-06       only these
#   scripts/scenarios.sh --no-pause      do not wait for Enter (for a quick check)
#   scripts/scenarios.sh --list          list scenarios
#
# The script starts its own simulator (wind frozen at 8 m/s, 1026.455 kW) and stops only that process on exit.

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT="$ROOT/simulator/ScadaLab.Simulator"
BIN="$PROJECT/bin/Debug/net10.0"
PORT=5020
WORK="$(mktemp -d)"
SIM_LOG="$WORK/simulator.log"
SIM_PID=""
TAIL_PID=""
PAUSE=1

if [[ -t 1 ]]; then
    BOLD=$'\e[1m'; DIM=$'\e[2m'; CYAN=$'\e[36m'; YELLOW=$'\e[33m'; GREEN=$'\e[32m'; RED=$'\e[31m'; RESET=$'\e[0m'
else
    BOLD=""; DIM=""; CYAN=""; YELLOW=""; GREEN=""; RED=""; RESET=""
fi

# ---------- helpers ----------

say()  { printf '%s\n' "$*"; }
head1() { printf '\n%s══ %s ══%s\n' "$BOLD" "$*" "$RESET"; }
note() { printf '%s%s%s\n' "$DIM" "$*" "$RESET"; }
fail() { printf '%s%s%s\n' "$RED" "$*" "$RESET" >&2; exit 1; }

predict() {
    printf '%sPredict:%s\n' "$BOLD" "$RESET"
    for q in "$@"; do say "  - $q"; done
    if (( PAUSE )); then read -rp "Press Enter to run... " _ < /dev/tty; fi
}

expected() {
    printf '%sExpected:%s\n' "$GREEN" "$RESET"
    for e in "$@"; do say "  - $e"; done
}

# Show new simulator log lines with the [sim] label while a scenario runs.
watch_sim() {
    tail -s 0.2 -n 0 -F "$SIM_LOG" 2>/dev/null \
        > >(grep --line-buffered -v '^info: ' | sed -u "s/^ */${CYAN}[sim]    ${RESET}/") &
    TAIL_PID=$!
}

unwatch_sim() {
    sleep 0.5   # let the last simulator lines reach the screen
    if [[ -n "$TAIL_PID" ]]; then kill "$TAIL_PID" 2>/dev/null; wait "$TAIL_PID" 2>/dev/null; TAIL_PID=""; fi
    sleep 0.1
}

# Run mbpoll and show only the lines that matter, with the [client] label.
client() {
    printf '%s[client]%s %s$ mbpoll %s%s\n' "$YELLOW" "$RESET" "$DIM" "$*" "$RESET"
    timeout 5 mbpoll "$@" 2>&1 \
        | grep -E '^\[|failed|[Ee]rror|timed out|refused|Illegal' \
        | sed "s/^/${YELLOW}[client]${RESET}   /"
}

port_busy() { ss -ltn | grep -q ":$PORT "; }

start_sim() {
    note "Starting the simulator: $*"
    (cd "$BIN" && DOTNET_ENVIRONMENT=Development exec dotnet ScadaLab.Simulator.dll "$@") >> "$SIM_LOG" 2>&1 &
    SIM_PID=$!
    for _ in $(seq 1 50); do
        port_busy && return 0
        kill -0 "$SIM_PID" 2>/dev/null || fail "The simulator exited at start. Log: $SIM_LOG"
        sleep 0.2
    done
    fail "The simulator did not open port $PORT within 10 s. Log: $SIM_LOG"
}

stop_sim() {
    if [[ -n "$SIM_PID" ]] && kill -0 "$SIM_PID" 2>/dev/null; then
        kill -INT "$SIM_PID"
        wait "$SIM_PID" 2>/dev/null
    fi
    SIM_PID=""
}

cleanup() {
    unwatch_sim
    stop_sim
    note "Simulator log of this run: $SIM_LOG"
}
trap cleanup EXIT
trap 'exit 130' INT

# ---------- scenarios ----------
# Each function is one card from docs/lab/scenarios.md, the week 1 part (log and mbpoll; the SCADA comes in week 2).

s01() {
    head1 "S-01. Where the number comes from"
    predict "Which function code, address and quantity go into the request?" \
            "Will mbpoll show the same power as the simulator log?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -B -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 2 -t 4:hex -1 localhost
    sleep 2.2
    client -m tcp -p $PORT -a 1 -r 10 -c 1 -t 4 -1 localhost
    unwatch_sim
    expected "Power 1026.46 in mbpoll, 1026.5 kW in the log (float32 vs one decimal in the log)" \
             "Raw registers 0x4480 0x4E90 — the float32 of 1026.455, high word first" \
             "Heartbeat in mbpoll equals the last heartbeat in the log" \
             "On the wire: function 03, address 0, quantity 2 (see the capture in docs/research/modbus/captures/)"
}

s02() {
    head1 "S-02. Lost communication (week 1 part: the device side)"
    predict "What does the client get while the simulator is down: a timeout, an error, zeros?" \
            "What will the heartbeat be after the restart?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 10 -c 1 -t 4 -1 localhost
    note "Stopping the simulator (like a power loss)..."
    stop_sim
    sleep 0.3   # let the shutdown lines reach the screen
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -B -1 localhost
    note "Starting it again..."
    start_sim --Simulator:Wind:StdDevMs=0
    client -m tcp -p $PORT -a 1 -r 10 -c 1 -t 4 -1 localhost
    unwatch_sim
    expected "While down: 'Connection refused' at once — no data and no zeros" \
             "After the restart the heartbeat starts again from 0: a restart counts as a change, not as a hang" \
             "The SCADA side (Bad within 5 s, last value kept) comes in week 2"
}

s04() {
    head1 "S-04. A wrong address"
    predict "Will the client get an error or a plausible number?" \
            "Why does it matter that the device answers with an exception and not with zeros?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 101 -c 2 -t 4:hex -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 10 -t 4:hex -1 localhost
    unwatch_sim
    expected "Address 100: 'Illegal data address' (exception 02)" \
             "Registers 0–9 in one read: also exception 02 — the read crosses the gap HR 2–8" \
             "The simulator log does not change: the request never reaches the model"
}

s05() {
    head1 "S-05. Wrong word order"
    predict "Will there be an error? What will the number look like without -B?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -B -1 localhost
    unwatch_sim
    expected "Without -B (CDAB): no error, a meaningless 1.2102e+09" \
             "With -B (ABCD): 1026.46 — the protocol does not carry the word order, only the register map does"
}

s06() {
    head1 "S-06. A wrong Unit ID looks like a lost link"
    predict "Will the client see 'wrong unit' or something else?" \
            "How would you tell this from a cut cable?"
    watch_sim
    client -m tcp -p $PORT -a 0 -r 1 -c 1 -t 4:hex -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:hex -1 localhost
    unwatch_sim
    expected "Unit 0: about 1 s of silence, then 'Connection timed out' — no answer at all" \
             "Unit 1: values — the connection itself is fine" \
             "Difference from a stopped device: TCP connects ('refused' would mean nothing listens)"
}

extra_readonly() {
    head1 "Extra. The device is read-only"
    predict "What happens on a write (function 06) or on a read of input registers (function 04)?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 1 -t 4 localhost 1234
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 3 -1 localhost
    unwatch_sim
    expected "Both: 'Illegal function' (exception 01); the registers keep the model's values"
}

ALL=(S-01 S-02 S-04 S-05 S-06 EXTRA)
declare -A RUN=([S-01]=s01 [S-02]=s02 [S-04]=s04 [S-05]=s05 [S-06]=s06 [EXTRA]=extra_readonly)

# ---------- main ----------

SELECTED=()
for arg in "$@"; do
    case "$arg" in
        --no-pause) PAUSE=0 ;;
        --list) say "Scenarios: ${ALL[*]} (cards: docs/lab/scenarios.md)"; trap - EXIT; exit 0 ;;
        -h|--help) sed -n '2,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; trap - EXIT; exit 0 ;;
        *) [[ -n "${RUN[${arg^^}]:-}" ]] || fail "Unknown scenario: $arg (try --list)"; SELECTED+=("${arg^^}") ;;
    esac
done
(( ${#SELECTED[@]} )) || SELECTED=("${ALL[@]}")

command -v mbpoll > /dev/null || fail "mbpoll not found: run this inside the dev container."
port_busy && fail "Port $PORT is already in use — another simulator is running. Stop it (Ctrl+C in its terminal) and try again."

note "Building the simulator..."
dotnet build "$PROJECT" -nologo -v q > "$WORK/build.log" 2>&1 || fail "Build failed, see $WORK/build.log"

start_sim --Simulator:Wind:StdDevMs=0
say "${CYAN}[sim]${RESET}    = simulator log    ${YELLOW}[client]${RESET} = what mbpoll received"

for id in "${SELECTED[@]}"; do
    "${RUN[$id]}"
done

head1 "Done"
say "Write down what surprised you: private/ru/docs/journal/."
