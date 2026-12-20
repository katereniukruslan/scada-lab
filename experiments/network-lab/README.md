# Network lab

A separate system that plays the physical world: the field network of a wind farm, built with [Containerlab](https://containerlab.dev/) (BSD-3-Clause) in an isolated OrbStack Linux machine `plant`. Nothing here runs in the dev container. The machine sees only this folder, mounted at `/lab`.

## Setup (on the Mac, once)

```bash
# An isolated machine that sees only this folder of the repository
orb create --isolated --mount <repo>/experiments/network-lab:/lab ubuntu plant

# A shell in the machine
orb -m plant

# Inside the machine: Docker, Containerlab and gh from the official setup script
curl -sL https://containerlab.dev/setup | sudo -E bash -s "all"
newgrp docker

# Check: Containerlab answers, and Docker is the machine's own engine (Name: plant), not OrbStack's
containerlab version
docker info --format '{{.Name}} {{.DockerRootDir}}'
ls /lab
```

Our simulator image (from E4 on, ADR-0031): build and export it in the dev container with `scripts/sim-image.sh`, which writes `images/simulator.tar.gz` here (gitignored); load it inside the machine with `docker load -i /lab/images/simulator.tar.gz`. Expected: `Loaded image: scadalab/simulator:dev`.

Remove the machine and everything in it: `orb delete plant` (on the Mac).

## Experiments

| # | Topology | Topic |
| --- | --- | --- |
| E1 | `e1/` — two hosts, one link | IP, ARP, capture, delay and loss |
| E2 | `e2/` — three switches in a triangle, a host on each | MAC learning, flooding, broadcast storm, STP |
| E3 | `e3/` — five switches in a ring, a host on each | Link failure under classic STP: clean cut against silent failure |
| E3b | `e3/` (`e3b.clab.yml`) — the same ring on Open vSwitch | The same failures under RSTP |
| E4 | `e4/` (planned, ADR-0031) — the wind farm: turbine nodes from our simulator image behind switches, the `field` CLI | Power and cable faults on one turbine, as the SCADA sees them |

Lab rules learned in E1:

- Experiments use data addresses (`10.10.x.x`) only.
- Nodes drop `eth0` as the last setup step: single-homed, managed through `docker exec`.
- `containerlab tools netem` fails on OrbStack while reading statistics; set impairments with `tc` inside the node instead (`tc qdisc add|change|del dev eth1 root netem …`). `change` replaces every parameter.
- Capture through `docker exec` with `tcpdump -l`, or the output is buffered.

Learned in E2:

- Kernel STP works inside the containers: with `stp_state 1` the bridges agree on one `root_id`.
- Enabling STP leaves ports that already forward in `forwarding`; only a port that comes up afterwards goes through `listening` and `learning` (about 2 × `forward_delay` = 30 s).
- Watch port states with timestamps (a loop over `bridge link show dev …`), not by eye: a late look reads as "forwarding at once".

### E1 — two hosts on one link

Every step: predict first, then run, then explain.

```bash
cd /lab/e1
sudo containerlab deploy -t e1.clab.yml
```

1. Interfaces: `docker exec clab-e1-wtg01 ip -br addr`.
   *Predict:* how many interfaces does the node have, and why?
2. ARP: `docker exec clab-e1-wtg01 ip neigh`, then `docker exec clab-e1-wtg01 ping -c 3 10.10.1.2`, then `ip neigh` again.
   *Predict:* what appears in the table after the ping, and where it came from.
3. Capture. In a second shell: `docker exec clab-e1-scada tcpdump -eni eth1`. In the first: `docker exec clab-e1-wtg01 ip neigh flush dev eth1` and ping once more.
   *Predict:* which packets arrive before the first ICMP echo request, and to which destination MAC address.
4. Delay: `sudo containerlab tools netem set -n clab-e1-wtg01 -i eth1 --delay 100ms`, then ping.
   *Predict:* the round-trip time. The delay is set on one side only.
5. Loss: `sudo containerlab tools netem set -n clab-e1-wtg01 -i eth1 --loss 30`, then `ping -c 20`.
   *Predict:* how many replies are lost. Check with `netem show` whether the 100 ms delay from step 4 is still there.
6. Clean up: `sudo containerlab destroy -t e1.clab.yml --cleanup`.

Check impairments at any time: `sudo containerlab tools netem show -n clab-e1-wtg01`.

### E2 — three switches in a triangle

The loop starts open (`sw1:eth2` down). `sw1` limits its switch-facing ports to 1 Mbit/s as a fuse against the storm.

```bash
cd /lab/e2
containerlab deploy -t e2.clab.yml
```

1. Bridges: `docker exec clab-e2-sw2 bridge link` and `docker exec clab-e2-sw2 cat /sys/class/net/br0/bridge/stp_state`.
2. MAC learning: `docker exec clab-e2-wtg01 ping -c 2 10.10.1.2`, then `docker exec clab-e2-sw2 bridge fdb show br br0 dynamic`.
3. Flooding: capture on `wtg02` (`tcpdump -l -eni eth1`), flush ARP on `wtg01`, ping `scada` once.
4. Storm: watch packet counters on `sw2`, close the loop (`ip link set eth2 up` on `sw1`), send one broadcast, open the loop again.
5. STP: `stp_state 1` on every bridge, close the loop, watch port states for 40 s, send a broadcast.
6. Clean up: `containerlab destroy -t e2.clab.yml --cleanup`.

### E3 — a ring of five switches

From E3 on, every experiment is one command: `e3/run.sh` breaks the link, watches the ports with timestamps, repairs the link and prints the gaps in replies. Shared helpers live in `lib.sh`. Before each experiment the script asks for a prediction and waits for Enter (`NOPAUSE=1` skips the wait).

`sw1` is the root bridge (priority 4096), `sw4:eth2` is the standby port (sw4 has priority 40960, so it loses the sw3–sw4 link). The fuse moved to `sw4`, because the silent failure needs `sw1:eth3` for netem.

```bash
cd /lab/e3
./run.sh deploy    # start and wait until STP settles, then show the ports
./run.sh cut       # clean cut of sw1–sw2
./run.sh silent    # silent failure of sw1–sw2: carrier stays, frames vanish
./run.sh destroy
```

### E3b — the same ring with RSTP

The Linux bridge cannot run RSTP inside a container: the kernel hands STP to user space (mstpd) only in the initial network namespace, and `stp_state 2` reads back as 1 (`e3/rstp-check.sh`; mstpd is not packaged in Alpine or Debian either). Open vSwitch (Apache-2.0) runs its own RSTP and works in the lab with the kernel datapath (`e3/ovs-check.sh`). Each switch node runs `e3/ovs-switch.sh`: OVS daemons, bridge `br0`, RSTP on, host port `eth1` as an edge port.

```bash
cd /lab/e3
./run.sh destroy          # E3 and E3b share addresses: one lab at a time
./run.sh rstp deploy
./run.sh rstp cut
./run.sh rstp silent
./run.sh rstp destroy
```
