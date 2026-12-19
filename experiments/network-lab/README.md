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

Remove the machine and everything in it: `orb delete plant` (on the Mac).

## Experiments

| # | Topology | Topic |
| --- | --- | --- |
| E1 | `e1/` — two hosts, one link | IP, ARP, capture, delay and loss |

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
