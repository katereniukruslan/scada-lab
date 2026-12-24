# 0032. Simulator service port: a loopback HTTP API for controller faults, a `ctl` client in the same binary

- Status: Accepted
- Date: 2026-12-20

## Context

The field (ADR-0031) breaks what lies between a turbine and the SCADA: power, cables, links. Faults inside the turbine controller cannot be made that way: the logic freezes while Modbus still answers (scenario S-03), the Modbus stack hangs, a sensor sticks, the wind changes. Today only a freeze exists, and only as a start flag (`Simulator:Faults:FreezeAfter`).

ADR-0024 (Proposed) planned "a small HTTP control interface on its own port" for runtime faults; `docs/open-questions.md` left open the transport, who calls it, and where it is reachable. On 2026-12-20 the developer decided: network faults only in the field, controller faults through the simulator itself, in every way the simulator runs (local process, local farm, container, field), and the simulator becomes a part a person can work with from a terminal.

Constraints:

- Architecture rule 3 and LAB-05: the SCADA must not know its source is a simulator, so the control interface must not be reachable from the SCADA's network.
- The turbine image has no `curl` (ADR-0031): in the field the interface is reached with `docker exec`.
- No new packages without consent; ASP.NET Core is part of the .NET shared framework.

## Options considered

1. **Signals or a control file** (SIGUSR1 toggles freeze; a file the process watches) — no web server; but one bit per signal, no state to read back, nothing to grow.
2. **HTTP on loopback inside the simulator process** (ADR-0024) — state and faults as resources; one request per action; readable with any HTTP client. Costs: the Web SDK and the larger ASP.NET runtime image.
3. **A control channel through Modbus** (write a coil to freeze) — no second port; but the SCADA's own protocol could then break the device, which mixes the field with the lab.

## Decision

Option 2.

- **Where.** Kestrel inside the simulator listens on `127.0.0.1` only, port `Simulator:ServicePort:Port`, by default the Modbus port + 1000 (5020 → 6020 locally, 502 → 1502 in a container). It is reachable from the same machine or the same container, never from the field network.
- **What.** `GET /state` (id, type, wind, power, heartbeat, the faults that are on); `POST` and `DELETE /faults/freeze`. Later on the same pattern: `hang`, `stuck`, `wind`.
- **Runtime fault state.** One object holds which faults are on; the tick loop reads it. `FreezeAfter` stays as a start schedule that switches the freeze on, so the service port can switch it off again.
- **Event log.** Every action on the service port is a log line at Warning (`Service port: freeze ON at heartbeat 41`), like the event log of a controller: the log shows who touched the turbine and when.
- **Client.** The same binary as a client (`dotnet ScadaLab.Simulator.dll ctl …`, the next step), so a container needs no `curl`; `field` and a local script call it.

## Consequences

- **Easier:** controller faults switch while the system runs, the same way in every mode; the state of one turbine can be read without Modbus; scenarios can chain steps (freeze at 20 s, recover at 50 s, ADR-0024).
- **Harder:**
  - The project moves to `Microsoft.NET.Sdk.Web`; the container image moves from `dotnet/runtime` to `dotnet/aspnet` (size measured at the image step).
  - Two ports per turbine. The local farm and the launcher must keep the pairs apart (5020–5119 Modbus, 6020–6119 service).
  - The service port has no authentication: loopback is its only protection. It must never be published (compose, the field, a public demo; ADR-0024 "Safety").
- **Verify:** `curl -s localhost:6020/state` returns the state; `curl -X POST localhost:6020/faults/freeze` → the log shows the event, the heartbeat over Modbus stops changing (`mbpoll` HR 40010), `GET /state` shows the freeze; `DELETE` → the heartbeat moves again. From another machine or container, port 6020 does not answer.

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.

- 2026-12-20 — Image size with `dotnet/aspnet:10.0`: 371 MB, export 97 MB (with `dotnet/runtime`: 331 MB, 81 MB). The aspnet image sets `ASPNETCORE_HTTP_PORTS=8080`; the Dockerfile clears it, so Kestrel listens only on the service port. Found on the way: `WebApplication` resolves a relative `DOTNET_CONTENTROOT` against the app folder, not the working directory as the plain host did; the scripts pass absolute paths.
- 2026-12-20 — Transport changed from TCP on 127.0.0.1 to a Unix domain socket (developer's decision after comparing the options): `/tmp/scadalab-sim/<turbine id>.sock`, setting `Simulator:ServicePort:SocketPath`; the folder is created for the owner only (0700). No TCP port at all, so nothing can publish it by mistake and a farm of 100 needs no second port range; the same pattern as Docker and Open vSwitch (`ovs-appctl` in E3b). A socket left by a killed process is removed at start; a live one (two turbines with one id) stops the start with an error. Checked: `curl --unix-socket` locally; in a container only Modbus 502 listens on TCP.

- 2026-12-20 — `wind` added on the same pattern: `PUT /wind` `{"speedMs": …}` holds the wind (0–60 m/s, a sanity bound, `400` with ProblemDetails outside), `DELETE /wind` gives it back to the model, which goes on from the held value instead of jumping to its mean. It is the weather, not a controller fault, so `GET /state` shows it as `windHeldMs`, next to `faults`, not in them. Clients: `sim wind <turbine> <m/s|auto>`, `field wind`. Fault commands answer `{changed, state}`, so a client tells a change from a repeat. Seen: held at 26 m/s the power is 0 (cut-out 25); at 24 it is rated again at the next tick, without the restart hysteresis a real turbine has.
- 2026-12-24 — `faults/power` added: `PUT` `{"percent": 70}` lets the turbine make only that part of the power its wind gives (0 to below 100 %), `DELETE` restores it; `sim power <turbine> <%\|full>`. Not a limit in kW or in % of rated power: at a medium wind that would often change nothing. It stands for any cause (ice, a wrong pitch angle, a manual limit); the simulator models none of them. The network lab command `field` does not have it yet. Later the same day: up to 130 %, to show a power above rated (ADR-0040).
