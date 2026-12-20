#!/usr/bin/env bash
# Can Open vSwitch (Apache-2.0) run RSTP inside a lab container?
#
# mstpd cannot: a container network namespace keeps the Linux bridge on kernel STP
# (stp_state 2 reads back as 1, see rstp-check.sh). OVS runs its own RSTP in ovs-vswitchd.
#
# One throwaway privileged container (containerlab runs its linux nodes privileged too):
# install OVS, start its two daemons (ovsdb-server holds the config, ovs-vswitchd switches),
# make one bridge whose two ports are cabled to each other: a loop inside one switch.
# With RSTP on, expect one port Forwarding and the other Discarding (role Backup).
#
# OVS forwards either through the kernel module `openvswitch` (datapath "system") or in user
# space (datapath "netdev", slower, needs no module). The check tries the kernel first.
set -euo pipefail

echo "kernel: $(uname -r)"
echo "openvswitch module loaded in plant: $([ -d /sys/module/openvswitch ] && echo yes || echo no)"

docker run --rm --privileged alpine:3 sh -c '
  apk add --no-cache -q iproute2 openvswitch 2>/dev/null || { echo "Alpine has no openvswitch package"; exit 1; }
  ovs-vswitchd --version | head -n1

  export OVS_RUNDIR=/run/openvswitch OVS_DBDIR=/etc/openvswitch OVS_LOGDIR=/tmp
  mkdir -p "$OVS_RUNDIR" "$OVS_DBDIR"
  SCHEMA=$(find /usr/share -name vswitch.ovsschema | head -n1)
  ovsdb-tool create "$OVS_DBDIR/conf.db" "$SCHEMA"
  ovsdb-server --remote=punix:"$OVS_RUNDIR/db.sock" --pidfile --detach --log-file
  ovs-vsctl --no-wait init
  ovs-vswitchd --pidfile --detach --log-file

  # One cable, both ends in the same switch
  ip link add a0 type veth peer name a1
  ip link set a0 up
  ip link set a1 up

  echo "-- kernel datapath (system)"
  ovs-vsctl --timeout=10 add-br br0 -- add-port br0 a0 -- add-port br0 a1 || true
  DP=system
  case "$(ovs-vsctl get interface a0 ofport 2>/dev/null)" in
    ""|"[]"|-1)
      echo "kernel datapath failed: $(ovs-vsctl get interface a0 error 2>/dev/null)"
      ovs-vsctl --if-exists del-br br0
      echo "-- user-space datapath (netdev)"
      ovs-vsctl --timeout=10 add-br br0 -- set bridge br0 datapath_type=netdev \
        -- add-port br0 a0 -- add-port br0 a1
      DP=netdev
      ;;
  esac
  echo "datapath: $DP"

  ovs-vsctl set bridge br0 rstp_enable=true
  sleep 8
  for p in a0 a1; do echo "$p: $(ovs-vsctl get port $p rstp_status)"; done
  echo "-- rstp/show"
  ovs-appctl rstp/show br0 || true
'
