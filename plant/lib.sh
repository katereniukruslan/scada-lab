#!/usr/bin/env bash
# Shared helpers for the experiment scripts. Runs inside the `plant` machine.
# Source it from an experiment script after setting LAB to the topology name:
#   LAB=field; . "$(dirname "$0")/../lib.sh"     (plant/field/field)
#   LAB=e3;    . "$(dirname "$0")/../../lib.sh"  (plant/network-lab/e3/run.sh)

set -euo pipefail

# Run a command inside a lab node: ex sw1 bridge link
ex() {
  local node=$1
  shift
  docker exec "clab-${LAB}-${node}" "$@"
}

# Wall-clock time of the machine, the same clock as the ping timestamps.
ts() { date +%T; }

banner() { printf '\n== %s\n' "$*"; }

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
  ex "$node" env OVS_RUNDIR=/run/openvswitch ovs-vsctl "$@"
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
    echo "$(date -d @"$from" +%T.%3N) -> $(date -d @"$to" +%T.%3N): no replies for $gap s"
  done < <(awk -F'[][]' -v limit="$limit" '/bytes from/ { t = $2; if (prev && t - prev > limit) printf "%s %s %.3f\n", prev, t, t - prev; prev = t }' "$1")
  if [[ $found == 0 ]]; then echo "no gaps: every reply came within $limit s"; fi
  grep 'packets transmitted' "$1" || true
}
