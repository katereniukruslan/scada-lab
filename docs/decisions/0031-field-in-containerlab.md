# 0031. The field in Containerlab: turbines as lab nodes, physical faults as network and power actions, a `field` CLI

- Status: Accepted
- Date: 2026-12-20

## Context

The farm runs as eight simulator processes in the dev container (`scripts/farm.sh`, ADR-0029). On 2026-12-20 the developer asked for a field to act on: switch a turbine off, cut its cable, everything that can happen at the physical level, as close to reality as possible.

What the local farm cannot show:

- **Power loss.** Locally a stopped process answers a connect with `Connection refused` at once (scenario S-02): the kernel of the same machine sends a reset. A real turbine behind a switch that loses power sends nothing, and the client waits for a timeout.
- **Cable faults.** All local turbines share `localhost`; there is no link to cut and no way to tell a clean cut (the carrier drops) from a silent failure (the link stays up, frames vanish). The network lab showed both on switches (`experiments/network-lab/`, E3, E3b).
- **Per-turbine addresses.** ADR-0029 planned E4: the simulator inside the lab network, each turbine with its own IP.

ADR-0024 (Proposed) planned network faults through Toxiproxy between the SCADA and the simulator. A proxy accepts the TCP connection itself, so it cannot show a connect that gets no answer at all, and it has no carrier to lose.

Constraints:

- The lab machine `plant` is isolated: it sees only `experiments/network-lab/` (at `/lab`), has its own Docker engine and Containerlab 0.83.0. The agent cannot reach it; the developer runs commands there.
- `containerlab tools netem` fails on OrbStack; `tc … netem` inside a node works (E1).
- Architecture rule 3 and ADR-0029: a turbine is a separate process, like a real device; the SCADA must not know its source is a simulation.
- LAB-05: a fault happens in the field, never inside the SCADA.

## Options considered

1. **Local processes plus Toxiproxy** (ADR-0024) — no lab machine needed, works in CI; but no power loss as the network sees it, no carrier, no silent failure, a new tool.
2. **The field in Containerlab** — each turbine a container node with its own IP behind lab switches; power is the container's lifecycle, cables are links. The real network stack shows the real symptoms. Costs: an image, a way to get it into `plant`, a topology, a CLI so nobody types `docker` and `tc` by hand. Not in CI.
3. **Both** — Containerlab for the lab, Toxiproxy for CI scenarios. Two ways to break one network; decided later, when CI scenarios exist.

## Decision

Option 2. The realistic field is a Containerlab topology on `plant`; the local farm stays for fast development. Both run the same simulator build.

- **Image.** One image for every turbine, `simulator/ScadaLab.Simulator/Dockerfile`, built from the repository root; per-turbine settings through environment variables (ADR-0029). Inside the container Modbus listens on 502, the registered port [TCP 3.1.3]. The process runs as the non-root user `app` of the .NET images. The same Dockerfile is the simulator's image for week 4 compose.
- **Delivery.** `scripts/sim-image.sh` builds the image and saves it to `experiments/network-lab/images/simulator.tar.gz` (gitignored); inside `plant`: `docker load -i /lab/images/simulator.tar.gz`. No registry, nothing leaves the machine.
- **Where each fault lives:**

  | Fault | Action in the lab | What the SCADA side sees |
  | --- | --- | --- |
  | Power loss | `docker kill` the node | No answer and no reset: a timeout, or `No route to host` once ARP gets no reply on the same subnet (to observe in E4) |
  | Shutdown, power on | `docker stop`, `docker start` | A clean stop; heartbeat from 0 after the start |
  | Clean cable cut | the switch port goes down | Carrier lost, a timeout |
  | Silent failure | `netem loss 100%` on the switch port | The link stays up, frames vanish |
  | Poor link | `netem delay/loss/jitter` on the switch port | Slow or lost answers |
  | Controller faults (logic frozen, Modbus stack hung, stuck value) and the wind | none: the network and power cannot do it | The simulator's service port (ADR-0024), reached only with `docker exec`, like an engineer's laptop on the turbine's service port |

  Impairments go on switch ports, where the cable is (as in E3), so the turbine image needs no network tools.
- **The `field` CLI.** A bash script in `experiments/network-lab/e4/`, in the style of E3's `run.sh`: `status`, `power-off`, `power-on`, `shutdown`, `cut`, `silent`, `degrade`, `repair`, `read`; later `freeze`, `unfreeze`, `wind` through the service port. It only acts, it does not ask for predictions: scenarios call it. Turbine ids, types and seeds come from the farm list (`simulator/farms/*.yaml`), the same list `farm.sh` reads.

## Consequences

- **Easier:** every physical fault is one command against one turbine, with the symptoms of a real network. The verbs of `field` become the vocabulary of scenario steps (ADR-0024); the runner can call the same actions later.
- **Harder:**
  - The image measured on 2026-12-20: Ubuntu 24.04 (`mcr.microsoft.com/dotnet/runtime:10.0`), arm64, 331 MB; the export 81 MB. Chiseled images (no shell) would be smaller but `docker exec` needs a shell in the lab; revisit for production compose.
  - The image has no `ip`, `tc` or `curl`. Two open points for E4: how a turbine node loses its management `eth0` (the lab rule from E1), and how `docker exec` talks to the service port without `curl` (step 4).
  - Port 502 as non-root works because Docker sets `net.ipv4.ip_unprivileged_port_start=0` in containers: read as 0 inside the container on 2026-12-20 (OrbStack, Docker 29.8.2). To check again on `plant`.
  - The lab is not in CI: scenarios that need it are manual until option 3 is decided.
  - The farm list is read by two consumers (`farm.sh`, `field` and the topology generator); its format changes in all of them.
- **Order:** (1) this ADR, the Dockerfile, `sim-image.sh`; (2) E4 topology and `field` with the physical commands; (3) the SCADA as a lab node, and how a browser on the Mac reaches it; (4) the simulator's service port, then `freeze` and `wind` in `field`; (5) turbine faults (modes, trips) after the research in `docs/research/wind-turbine/`.
- **Verify:** `scripts/sim-image.sh` ends with `exported scadalab/simulator:dev (arm64)`; `docker run -e Simulator__Turbine__Id=WTG05 -e Simulator__Turbine__Type=4.2MW scadalab/simulator:dev` logs `listening on port 502` and `mbpoll` against the container's IP reads a plausible power (done 2026-12-20: 2552.05 kW). In E4: `field power-off` gives no `refused` (a timeout or `No route to host`, whichever the capture shows) and `field cut` a lost carrier, both on one turbine only.

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.
