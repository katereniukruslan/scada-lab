#!/usr/bin/env bash
# E3 — a ring of five switches: what a link failure costs under classic STP, and under RSTP.
#
#   ./run.sh [rstp] deploy    start the lab and wait until the ring settles
#   ./run.sh [rstp] status    root bridge and the state of every ring port
#   ./run.sh [rstp] cut       clean cut of sw1–sw2: the port goes dark
#   ./run.sh [rstp] silent    silent failure of sw1–sw2: the port stays up, frames vanish
#   ./run.sh [rstp] destroy   remove the lab
#
# Without `rstp`: lab e3, Linux bridges with classic STP. With `rstp`: lab e3b, Open vSwitch
# with RSTP (e3b.clab.yml). Run one lab at a time.
#
# Finer measurement: PING_EVERY=0.01 GAP=0.05 ./run.sh rstp cut (ping every 10 ms, report gaps
# over 50 ms). Defaults: every 0.2 s, gaps over 0.5 s.
#
# Each experiment pings wtg01 from scada every PING_EVERY seconds, breaks the link, prints the watched ports
# once a second, repairs the link, keeps watching, and ends with the gaps in replies.

MODE=stp
if [[ ${1:-} == rstp ]]; then
  MODE=rstp
  shift
fi
LAB=$([[ $MODE == rstp ]] && echo e3b || echo e3)
. "$(dirname "$0")/../../lib.sh"
cd "$(dirname "$0")"

# How long each experiment keeps the link broken, then watches after the repair. Classic STP
# needs max_age + 2 x forward_delay (20 + 30 s) to reroute; RSTP is expected to take seconds.
if [[ $MODE == rstp ]]; then BROKEN=25 AFTER=20; else BROKEN=70 AFTER=45; fi

# Port state in one vocabulary for both modes, lower case:
# classic STP: disabled, blocking, listening, learning, forwarding
# RSTP (OVS): discarding, learning, forwarding; disabled when the port has no RSTP state
state() {
  if [[ $MODE == rstp ]]; then ovs_port_state "$1" "$2"; else port_state "$1" "$2"; fi
}

bridge_ids() {
  if [[ $MODE == rstp ]]; then
    # ovsdb quotes a value that could be read as a number ("8.000…") and not one that cannot
    # ("a.000…"); drop the quotes so every line reads the same
    echo "bridge $(ovs "$1" get bridge br0 rstp_status:rstp_bridge_id | tr -d '"')  root $(ovs "$1" get bridge br0 rstp_status:rstp_root_id | tr -d '"')"
  else
    echo "bridge $(ex "$1" cat /sys/class/net/br0/bridge/bridge_id)  root $(ex "$1" cat /sys/class/net/br0/bridge/root_id)"
  fi
}

# RSTP names the job of a port too: Root, Designated, Alternate (standby), Backup, Disabled.
role() {
  if [[ $MODE == rstp ]]; then echo "/$(ovs "$1" get port "$2" rstp_status:rstp_port_role 2>/dev/null || echo -)"; fi
}

SWITCHES=(sw1 sw2 sw3 sw4 sw5)
# Both ends of the broken link, and the standby port that has to take over.
WATCH=("sw1 eth3" "sw2 eth2" "sw4 eth2")
TARGET=10.10.1.11   # wtg01 on sw2: its normal path from scada crosses sw1–sw2

status() {
  banner "Bridge id and the root it sees"
  for s in "${SWITCHES[@]}"; do
    echo "$s: $(bridge_ids "$s")"
  done
  banner "Ring ports (eth2 = left neighbour, eth3 = right neighbour)"
  for s in "${SWITCHES[@]}"; do
    printf '%s: eth2 %-22s eth3 %s\n' "$s" "$(state "$s" eth2)$(role "$s" eth2)" "$(state "$s" eth3)$(role "$s" eth3)"
  done
}

# True while some ring port is still listening or learning.
settling() {
  local s
  for s in "${SWITCHES[@]}"; do
    case "$(state "$s" eth2) $(state "$s" eth3)" in
      *listening* | *learning*) return 0 ;;
    esac
  done
  return 1
}

watch_line() {
  local line p node dev
  line="$(ts)"
  for p in "${WATCH[@]}"; do
    read -r node dev <<<"$p"
    line+=" | $node:$dev $(state "$node" "$dev")"
  done
  echo "$line"
}

watch_for() {
  local end=$((SECONDS + $1))
  while ((SECONDS < end)); do
    watch_line
    sleep 1
  done
}

# experiment <break function> <repair function> <seconds broken> <seconds after repair>
# Keep the link broken for more than max_age + 2 x forward_delay (20 + 30 s): the first run
# repaired it after 45 s, before the standby port reached forwarding, and the reroute never showed.
experiment() {
  local log
  log=$(mktemp)
  ex scada ping -D -O -i "${PING_EVERY:-0.2}" "$TARGET" >"$log" 2>&1 &
  sleep 3
  echo "$(ts) BREAK sw1–sw2"
  "$1"
  watch_for "$3"
  echo "$(ts) REPAIR sw1–sw2"
  "$2"
  watch_for "$4"
  ex scada pkill -INT ping || true
  wait || true
  banner "Replies from wtg01 as scada saw them"
  reply_gaps "$log"
  rm -f "$log"
}

cut_break() { ex sw1 ip link set eth3 down; }
cut_repair() { ex sw1 ip link set eth3 up; }

# netem drops every frame leaving each end, while both ports stay up with carrier.
silent_break() {
  ex sw1 tc qdisc add dev eth3 root netem loss 100%
  ex sw2 tc qdisc add dev eth2 root netem loss 100%
}
# Take the link down before removing netem: during the failure both ends may have moved to
# forwarding, and lifting netem on a live link could close the loop until the next BPDU.
# Down and up again makes both ports listen first, as with a new cable.
silent_repair() {
  ex sw1 ip link set eth3 down
  ex sw1 tc qdisc del dev eth3 root
  ex sw2 tc qdisc del dev eth2 root
  ex sw1 ip link set eth3 up
}

case "${1:-}" in
  deploy)
    containerlab deploy -t "$LAB.clab.yml"
    banner "Waiting for the ring to settle"
    sleep 5
    while settling; do
      echo "$(ts) still settling"
      sleep 5
    done
    status
    ;;
  status) status ;;
  cut)
    status
    predict "sw1–sw2 is cut. How many seconds will scada get no replies from wtg01? And after the repair?"
    experiment cut_break cut_repair "$BROKEN" "$AFTER"
    ;;
  silent)
    status
    predict "sw1–sw2 stays up but drops every frame. Longer or shorter than the clean cut, and why?"
    experiment silent_break silent_repair "$BROKEN" "$AFTER"
    ;;
  destroy) containerlab destroy -t "$LAB.clab.yml" --cleanup ;;
  *)
    sed -n '2,15p' "$0"
    exit 1
    ;;
esac
