# Shared helpers of the lab scenario runner: sourced by scripts/scenarios.sh, not run on its own.
# Expects ROOT to be set by the caller.

PROJECT="$ROOT/simulator/ScadaLab.Simulator"
BIN="$PROJECT/bin/Debug/net11.0"
PORT=5020
SCADA_PROJECT="$ROOT/scada/ScadaLab.Scada"
SCADA_BIN="$SCADA_PROJECT/bin/Debug/net11.0"
SCADA_PORT=5059
WORK="$(mktemp -d)"
SIM_LOG="$WORK/simulator.log"
SCADA_LOG="$WORK/scada.log"
SIM_PID=""
SCADA_PID=""
TAIL_PIDS=()
PAUSE=1
MODE=device

if [[ -t 1 ]]; then
    BOLD=$'\e[1m'; DIM=$'\e[2m'; CYAN=$'\e[36m'; YELLOW=$'\e[33m'; GREEN=$'\e[32m'; RED=$'\e[31m'; MAGENTA=$'\e[35m'; RESET=$'\e[0m'
else
    BOLD=""; DIM=""; CYAN=""; YELLOW=""; GREEN=""; RED=""; MAGENTA=""; RESET=""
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

# Show new log lines with a label while a scenario runs: [sim] always, [scada] in --scada mode.
# Only message lines are kept; the "info: Category[0]" headers and host start-up lines are dropped.
NOISE='^(info|warn|fail|crit|dbug): |Now listening|Application started|Hosting environment|Content root|^\s*$'
watch_sim() {
    tail -s 0.2 -n 0 -F "$SIM_LOG" 2>/dev/null \
        > >(grep --line-buffered -Ev "$NOISE" | sed -u "s/^ */${CYAN}[sim]    ${RESET}/") &
    TAIL_PIDS+=($!)
    if [[ "$MODE" == scada ]]; then
        tail -s 0.2 -n 0 -F "$SCADA_LOG" 2>/dev/null \
            > >(grep --line-buffered -Ev "$NOISE" | sed -u "s/^ */${MAGENTA}[scada]  ${RESET}/") &
        TAIL_PIDS+=($!)
    fi
}

unwatch_sim() {
    sleep 0.5   # let the last lines reach the screen
    for pid in "${TAIL_PIDS[@]}"; do kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null; done
    TAIL_PIDS=()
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

# Start the SCADA server with optional configuration overrides; wait until it has polled once.
start_scada() {
    note "Starting the SCADA: ${*:-default configuration}"
    : > "$SCADA_LOG"
    (cd "$SCADA_BIN" && ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS="http://127.0.0.1:$SCADA_PORT" \
        exec dotnet ScadaLab.Scada.dll "$@") >> "$SCADA_LOG" 2>&1 &
    SCADA_PID=$!
    for _ in $(seq 1 75); do
        grep -q 'Polling ' "$SCADA_LOG" && return 0
        kill -0 "$SCADA_PID" 2>/dev/null || { note "The SCADA exited at start:"; grep -m 3 -E 'Exception|must' "$SCADA_LOG"; SCADA_PID=""; return 0; }
        sleep 0.2
    done
    fail "The SCADA did not start within 15 s. Log: $SCADA_LOG"
}

stop_scada() {
    if [[ -n "$SCADA_PID" ]] && kill -0 "$SCADA_PID" 2>/dev/null; then
        kill -INT "$SCADA_PID"
        wait "$SCADA_PID" 2>/dev/null
    fi
    SCADA_PID=""
}

cleanup() {
    unwatch_sim
    stop_scada
    stop_sim
    note "Logs of this run: $WORK"
}
