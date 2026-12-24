# 0029. Simulator topology: one turbine per process, a farm of ~100 as many processes

- Status: Accepted
- Date: 2026-12-19

## Context

The simulator plays one turbine. A farm of 8, later about 100, needs turbines that fail one by one, as devices do, and that can have an IP address each in the network lab.

## Decision

One turbine per process. A farm is N processes with their own id, type, port and seed, given through environment variables (`Simulator__Turbine__Id`). Locally `scripts/farm.sh` starts them from a farm list; in the field each is a container (ADR-0031).

| Rejected | Why |
| --- | --- |
| One process, a Modbus server per turbine | All share one IP, so a cut cable cannot separate them; stopping one needs a control call |
| One Modbus server, a Unit ID per turbine | Models a gateway, not turbines; a network fault takes out all at once |

## Consequences

- Stopping, freezing or cutting off one turbine is an ordinary process or network action, and the simulator stays a single-turbine program.
- **Memory is affordable.** Measured 2026-12-19 with `experiments/sim-footprint/measure.sh`: 50 processes take 717 MB (PSS) and 0.26 of a core, so 100 need about 1.5 GB. RSS says 2.5 GB for the same 50, because it counts the shared runtime in every process. Measure again when a turbine does more.
- Turbines share no objects, so a farm-wide wind needs another way. Candidate: a deterministic function of the clock and a farm seed. Not decided.
- How real farms expose their turbines to a plant SCADA is answered in ADR-0034.
