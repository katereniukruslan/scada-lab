#!/usr/bin/env bash
# Shared helpers for the experiment scripts. Runs inside the `plant` machine.
# Source it from an experiment script after setting LAB to the topology name:
#   LAB=field; . "$(dirname "$0")/../lib.sh"     (plant/field/field)
#   LAB=e3;    . "$(dirname "$0")/../../lib.sh"  (plant/network-lab/e3/run.sh)

set -euo pipefail

# ---------- output: colour, time, sections ----------

# Colour only on a terminal, and never with NO_COLOR set (https://no-color.org).
if [[ -t 1 && -z ${NO_COLOR:-} ]]; then
  C_RESET=$'\e[0m' C_BOLD=$'\e[1m' C_DIM=$'\e[2m' C_RED=$'\e[31m' C_GREEN=$'\e[32m' C_YELLOW=$'\e[33m' C_CYAN=$'\e[36m'
  # For diagrams: switch ports blue, bridges magenta, a node's frame (its network namespace) orange (256 colours).
  C_BLUE=$'\e[34m' C_MAGENTA=$'\e[35m' C_ORANGE=$'\e[38;5;208m'
else
  C_RESET='' C_BOLD='' C_DIM='' C_RED='' C_GREEN='' C_YELLOW='' C_CYAN='' C_BLUE='' C_MAGENTA='' C_ORANGE=''
fi

# paint <colour> <text>: the text in a colour. pad <width> <colour> <text>: padded to a width first, so that
# colour codes do not break the columns of a table.
paint() { printf '%s%s%s' "$1" "$2" "$C_RESET"; }
pad() { printf '%s%-*s%s' "$2" "$1" "$3" "$C_RESET"; }

# Time in UTC with a Z: the clock of every line the lab prints, the same as the turbines' (`ctl`) and the one a SCADA
# stores events in. iso_now: the full timestamp for the journal.
ts() { date -u +%H:%M:%SZ; }
iso_now() { date -u +%Y-%m-%dT%H:%M:%S.%3NZ; }

banner() { printf '\n%s\n' "$(paint "$C_BOLD" "== $*")"; }

# ---------- trace: what a command does inside, and with what result ----------

# VERBOSE=1 (the -v flag) prints every inner action as it runs: which node, which command, its exit code and time.
# STEPS_FILE, when set, collects the same actions as JSON objects for the journal. Trace lines go to fd 3, a copy
# of stderr opened here, so a caller's 2>/dev/null hides the command's errors but not the trace.
VERBOSE=${VERBOSE:-0}
exec 3>&2

# A string for a JSON value: backslash, quote and control characters escaped or dropped.
json_esc() {
  local s=$1
  s=${s//\\/\\\\}
  s=${s//\"/\\\"}
  s=${s//$'\t'/\\t}
  s=${s//$'\n'/\\n}
  printf '%s' "$s" | tr -d '\000-\037'
}

# trace <where> <what> <command…>: run the command, pass its output on, and note it: where it ran (a node, or
# `plant` for the machine itself), what it does in short, exit code, time. Returns the command's exit code.
trace() {
  local where=$1 what=$2 t0 rc=0 out ms first res
  shift 2
  t0=$(date +%s%3N)
  out=$("$@") || rc=$?
  ms=$(($(date +%s%3N) - t0))
  if [[ -n $out ]]; then printf '%s\n' "$out"; fi
  first=${out%%$'\n'*}
  first=${first:0:70}
  if [[ $VERBOSE == 1 ]]; then
    if ((rc == 0)); then res=$(paint "$C_GREEN" ok); else res=$(paint "$C_RED" "exit $rc"); fi
    printf '%s  %s %s %s  %s %s\n' "$(paint "$C_DIM" "$(ts)")" "$(paint "$C_CYAN" "→ $(printf '%-6s' "$where")")" \
      "$what" "$res" "$(paint "$C_DIM" "${ms} ms")" "$(paint "$C_DIM" "${first:+→ $first}")" >&3
  fi
  if [[ -n ${STEPS_FILE:-} ]]; then
    printf '{"at":"%s","where":"%s","what":"%s","exit":%d,"ms":%d,"out":"%s"}\n' "$(iso_now)" "$(json_esc "$where")" \
      "$(json_esc "$what")" "$rc" "$ms" "$(json_esc "$first")" >>"$STEPS_FILE"
  fi
  return "$rc"
}

# trace_live <where> <what> <command…>: the same for a long command whose output should stream as it comes
# (containerlab deploy): its output is not kept, only exit code and time.
trace_live() {
  local where=$1 what=$2 t0 rc=0 ms
  shift 2
  t0=$(date +%s%3N)
  "$@" || rc=$?
  ms=$(($(date +%s%3N) - t0))
  if [[ $VERBOSE == 1 ]]; then
    printf '%s  %s %s %s  %s\n' "$(paint "$C_DIM" "$(ts)")" "$(paint "$C_CYAN" "→ $(printf '%-6s' "$where")")" "$what" \
      "$(if ((rc == 0)); then paint "$C_GREEN" ok; else paint "$C_RED" "exit $rc"; fi)" "$(paint "$C_DIM" "${ms} ms")" >&3
  fi
  if [[ -n ${STEPS_FILE:-} ]]; then
    printf '{"at":"%s","where":"%s","what":"%s","exit":%d,"ms":%d,"out":""}\n' "$(iso_now)" "$(json_esc "$where")" \
      "$(json_esc "$what")" "$rc" "$ms" >>"$STEPS_FILE"
  fi
  return "$rc"
}

# Run a command inside a lab node: ex sw1 bridge link
ex() {
  local node=$1
  shift
  trace "$node" "$*" docker exec "clab-${LAB}-${node}" "$@"
}

# Ask for a prediction before an experiment; Enter continues. NOPAUSE=1 skips the wait.
predict() {
  printf '\nPredict: %s\n' "$*"
  if [[ ${NOPAUSE:-} != 1 ]]; then read -rp 'Enter to run... ' _; fi
}

# STP state of one bridge port: forwarding, blocking, listening, learning or disabled.
port_state() {
  ex "$1" bridge link show dev "$2" | grep -o 'state [a-z]*' | cut -d' ' -f2
}

# Run ovs-vsctl inside a node (E3b): ovs sw1 get bridge br0 rstp_status
# The daemons were started with this run directory (e3/ovs-switch.sh).
ovs() {
  local node=$1
  shift
  trace "$node" "ovs-vsctl $*" docker exec "clab-${LAB}-${node}" env OVS_RUNDIR=/run/openvswitch ovs-vsctl "$@"
}

# RSTP state of one Open vSwitch port, lower case: discarding, learning or forwarding.
# A port without RSTP state (link down) reads as disabled.
ovs_port_state() {
  local s
  s=$(ovs "$1" get port "$2" rstp_status:rstp_port_state 2>/dev/null) || s=disabled
  echo "$s" | tr '[:upper:]' '[:lower:]'
}

# Print the gaps between ping replies longer than GAP seconds (default 0.5), from a `ping -D` log.
# -D prefixes every line with [epoch.micro]; only reply lines contain "bytes from".
reply_gaps() {
  local found=0 from to gap limit=${GAP:-0.5}
  while read -r from to gap; do
    found=1
    echo "$(date -u -d @"$from" +%T.%3NZ) -> $(date -u -d @"$to" +%T.%3NZ): no replies for $gap s"
  done < <(awk -F'[][]' -v limit="$limit" '/bytes from/ { t = $2; if (prev && t - prev > limit) printf "%s %s %.3f\n", prev, t, t - prev; prev = t }' "$1")
  if [[ $found == 0 ]]; then echo "no gaps: every reply came within $limit s"; fi
  grep 'packets transmitted' "$1" || true
}
