# 0029. Simulator topology: one turbine per process, a farm of ~100 as many processes

- Status: Accepted
- Date: 2026-12-19

## Context

The simulator plays one turbine: one wind model, one power curve, one Modbus TCP server with two registers (`simulator/ScadaLab.Simulator`). The concept plans 8 turbines for stage 1 and keeps stage 0 at one turbine ("Not in this stage: several turbines").

On 2026-12-19 the simulator work was pulled forward from stage 1 into stage 0: a farm that scales to about 100 turbines, each with its own behaviour, as close to a real turbine as sources allow. The behaviour itself (modes, signals, temperatures, faults) waits for research in `docs/research/wind-turbine/`; this ADR decides only how turbines map onto processes. The SCADA and the UI stay on one turbine until stage 1.

Constraints:

- Architecture rule 3: the simulator is a separate process with its own Modbus server, like a real device; the SCADA must not know its source is a simulation.
- The network lab (`experiments/network-lab/`, E2–E3) showed that a link failure hits only the devices behind that link, and that the SCADA sees it as quality, device by device. E4 is planned to put our simulator into that network, where each turbine needs its own IP.
- Scenarios (ADR-0024, LAB-05) need faults on one turbine while the others keep running.
- TODO: how real farms expose turbines to a plant SCADA: a controller per turbine on the farm network, or an OEM park server or gateway in front of them (IEC 61400-25, OEM documentation). This decides how realistic option 3 is; to collect in `docs/research/wind-turbine/`.

## Options considered

1. **One process, N turbines, a Modbus server per turbine** — one tick loop for all turbines, one process to start, light on memory; a farm-wide wind field is a shared object. In the network lab every turbine of a process shares one IP (ports differ), so a cut cable cannot separate them; stopping one turbine needs a control call instead of stopping a process.
2. **One process per turbine** — each turbine is a device of its own: own process, own IP in a container or Containerlab node, own port when run locally. Stopping, freezing or cutting off one turbine is an ordinary process or network action (as in scenarios S-02, S-03). Costs: 100 processes on a laptop, memory per .NET process times 100, a launcher for local runs, and turbines that cannot share objects, so a farm-wide wind field needs another way.
3. **One Modbus server, a Unit Identifier per turbine** — one port, turbines told apart by unit id, like a serial gateway. Simplest to run, but it models a gateway rather than turbines, and a network failure can only take out all turbines at once.

## Decision

Option 2: one turbine per process. A farm of N turbines is N simulator processes with per-instance configuration (turbine id, turbine type, port, seed), started by a launcher locally and as containers or Containerlab nodes elsewhere. Chosen by the user over options 1 and 3.

## Consequences

- **Easier:** a turbine is a device in every sense: own address, own lifecycle, own faults. Network experiments and scenarios act on one turbine with standard tools (stop the process, cut its link). The simulator code stays a single-turbine program; scaling is a deployment concern.
- **Harder:**
  - Memory, measured on 2026-12-19 with `experiments/sim-footprint/measure.sh` (dev container, 7.8 GB, 10 cores; Release build, 10 s warm-up, 30 s window; the current two-register turbine):

    | Processes | RSS sum | PSS sum | PSS per process | CPU |
    | --- | --- | --- | --- | --- |
    | 1 | 49 MB | 27 MB | 26.6 MB | 0.009 cores |
    | 10 | 488 MB | 161 MB | 16.1 MB | 0.071 cores |
    | 50 | 2458 MB | 717 MB | 14.3 MB | 0.257 cores |

    RSS counts the shared .NET runtime pages once per process; PSS splits them, so the PSS sum is the real cost. Extrapolated: 100 turbines ≈ 1.4–1.5 GB and about half a core; the 8-turbine demo ≈ 150 MB. Both fit a laptop and a small VPS, so no trimming, Native AOT or many-turbines-in-one-process mode now. Measure again when the behaviour (modes, signals, faults) grows the turbine.
  - An earlier idea (not recorded before this ADR) leaned towards one process for the whole farm (one tick, an endpoint per turbine) to save memory. The measurement removes that reason; if a cheaper host is ever needed, it becomes a Deviation below, with one turbine model and two hosting modes.
  - A launcher for local runs: N processes on ports 5020 + i, each with its own id and seed; logs that say which turbine wrote them.
  - Per-instance configuration through environment variables (`Simulator__Turbine__Id` and similar, the .NET configuration convention), not one shared `appsettings.json` per farm.
  - A farm-wide wind field without processes talking to each other. Candidate: farm wind as a deterministic function of wall-clock time and a farm seed (every process computes the same value for the same time step), plus local turbulence from the turbine's own seed. To decide in the wind step, with its own ADR or a Deviations entry here.
  - The register map grows with the behaviour; `docs/modbus-map.md` changes together with the code.
- **Plan:** `docs/plan/stage-0.md` records the move of the simulator work from stage 1. Week 4 (Docker, compose) waits; its Dockerfile for the simulator is reused per turbine.
- **Verify:** start N turbines with the launcher; `mbpoll` against two ports reads two different, plausible values; stopping one process turns only that turbine's tags Bad (from stage 1, when the SCADA reads many devices); memory of N processes measured and written here (done for N = 1, 10, 50, see Harder).

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.

- 2026-12-20 — The "containers or Containerlab nodes elsewhere" part is decided in ADR-0031: one image for every turbine (`simulator/ScadaLab.Simulator/Dockerfile`), Modbus on 502 inside the container, the field as a Containerlab topology on `plant`. The local launcher stays for development.
