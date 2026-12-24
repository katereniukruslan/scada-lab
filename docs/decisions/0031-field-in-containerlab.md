# 0031. The field in Containerlab: physical faults as network and power actions, a `field` CLI

- Status: Accepted
- Date: 2026-12-20

## Context

A local farm cannot show physical faults. A stopped local process answers `Connection refused` at once, while a turbine without power sends nothing and the client waits for a timeout. And there is no cable to cut.

## Decision

The realistic field is a Containerlab topology in the isolated machine `plant`: every turbine is a node with its own IP behind switches. The local farm stays for fast development; both run the same build.

| Fault | Action in the lab | What the SCADA side sees |
| --- | --- | --- |
| Power loss | `docker kill` the node | No answer, no reset: a timeout |
| Shutdown, power on | `docker stop`, `docker start` | A clean stop; heartbeat from 0 |
| Cable cut | The switch port goes down | Carrier lost, a timeout |
| Silent failure | `netem loss 100%` on the port | The link stays up, frames vanish |
| Poor link | `netem` delay, loss, jitter | Slow or lost answers |
| Controller faults, wind | The service port (ADR-0032) | A frozen heartbeat, another power |

- **Network faults exist only here.** An imitation in the local farm would teach the wrong symptom.
- **Topology** after the Cisco offshore design: a switch per turbine and one RSTP ring per string of 4–5 turbines, closed through the substation switch. Farm lists: `plant/field/farms/`.
- **One image for every turbine,** Modbus on 502, exported as a file: `plant` sees only the `plant/` folder and no registry.
- **The `field` CLI** (`plant/README.md`) only acts and explains nothing in advance; scenarios call it.

Rejected: Toxiproxy between the SCADA and the simulator. A proxy accepts the connection itself, so it cannot show a connect without an answer, and it has no carrier to lose.

## Consequences

- The lab is not in CI, so its scenarios are manual.
- Before the SCADA joins the lab, `plant` needs a firewall rule for inbound traffic.
- To check before relying on it: RSTP limits how far its information travels (max age 20 hops, IEEE 802.1D-2004, from memory).
