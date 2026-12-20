#!/bin/sh
# Turns a lab node into an RSTP switch with Open vSwitch (Apache-2.0). Runs inside the node.
#   eth1 = the host port, an edge port: no switch behind it, so RSTP lets it forward at once
#   eth2 and up = ring ports, negotiated by RSTP: a base switch has eth2 and eth3, the substation switch two per ring
#   (eth0, the management port, stays out of the bridge)
# Usage: sh /ovs-switch.sh <RSTP bridge priority, a multiple of 4096>
#
# OVS keeps its config in ovsdb-server and switches in ovs-vswitchd; both start here, because a
# container has no init system. Why OVS and not the Linux bridge: rstp-check.sh, ovs-check.sh.
set -eu
PRIORITY=${1:-32768}

apk add --no-cache -q iproute2 tcpdump openvswitch
sysctl -w net.ipv6.conf.all.disable_ipv6=1 net.ipv6.conf.default.disable_ipv6=1 || true

export OVS_RUNDIR=/run/openvswitch OVS_DBDIR=/etc/openvswitch OVS_LOGDIR=/tmp
mkdir -p "$OVS_RUNDIR" "$OVS_DBDIR"
ovsdb-tool create "$OVS_DBDIR/conf.db" "$(find /usr/share -name vswitch.ovsschema | head -n1)"
ovsdb-server --remote=punix:"$OVS_RUNDIR/db.sock" --pidfile --detach --log-file
ovs-vsctl --no-wait init
ovs-vswitchd --pidfile --detach --log-file

# Every data port the node has. Containerlab creates the links before it runs exec, so they are all here.
ring_ports=$(ls /sys/class/net | grep -E '^eth[0-9]+$' | grep -vx -e eth0 -e eth1)

ovs-vsctl add-br br0 \
  -- set bridge br0 rstp_enable=true other_config:rstp-priority="$PRIORITY" \
  -- add-port br0 eth1 -- set port eth1 other_config:rstp-port-admin-edge=true
for dev in $ring_ports; do ovs-vsctl add-port br0 "$dev"; done
for dev in eth1 $ring_ports; do ip link set "$dev" up; done
echo "ovs-switch: br0 with eth1 (edge) and ring ports:" $ring_ports
