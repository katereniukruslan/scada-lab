#!/usr/bin/env bash
# Can mstpd run RSTP for a Linux bridge inside a container network namespace?
#
# The kernel hands a bridge to user space (/sbin/bridge-stp -> mstpd) when STP is switched on,
# but that hand-off may happen only in the initial network namespace; elsewhere the bridge
# falls back to classic kernel STP. This check runs throwaway containers and reports:
#   stp_state 2 = user-space STP: mstpd is in charge, RSTP possible
#   stp_state 1 = kernel STP: mstpd is ignored
#
# First run (2026-12-19): Alpine installed no mstpd, so the test itself runs on Debian.
set -euo pipefail

echo "kernel: $(uname -r)"

echo "== Alpine: is there an mstpd package? (empty = no)"
docker run --rm alpine:3 sh -c 'apk update -q && apk search mstpd'

echo "== Debian: install mstpd and test a bridge"
docker run --rm --cap-add NET_ADMIN debian:stable-slim sh -c '
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq && apt-get install -y -qq iproute2 mstpd >/dev/null || { echo "Debian: mstpd install failed"; exit 1; }
  echo "mstpd: $(dpkg-query -W -f "\${Version}" mstpd)"
  MSTPD=$(command -v mstpd || echo /sbin/mstpd)
  ip link add br0 type bridge
  ip link set br0 up
  $MSTPD
  sleep 1

  echo "-- 1) stp_state 1, the usual way"
  mstpctl addbridge br0 || echo "mstpctl addbridge failed"
  ip link set br0 type bridge stp_state 1
  echo "stp_state: $(cat /sys/class/net/br0/bridge/stp_state)"

  echo "-- 2) asking for user-space STP directly: stp_state 2"
  ip link set br0 type bridge stp_state 0
  ip link set br0 type bridge stp_state 2 || echo "the kernel refused stp_state 2"
  echo "stp_state: $(cat /sys/class/net/br0/bridge/stp_state)"

  echo "-- 3) what mstpd thinks"
  mstpctl setforcevers br0 rstp || true
  mstpctl showbridge br0 || true
'
