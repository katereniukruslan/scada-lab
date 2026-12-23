# 0035. Lab service: faults from the UI through a process outside the SCADA

- Status: Accepted
- Date: 2026-12-23

## Context

The Lab screens must switch a turbine off and on (LAB-05) while the operator's screens show how the SCADA finds out. The browser never talks to equipment (architecture rule 8), and the SCADA must not know that its source is a simulator (architecture rule 3, ADR-0024), so neither can carry the command. ADR-0032 gave the simulator a service port on a Unix domain socket, which a browser cannot reach. ADR-0024 left "a Lab service outside the SCADA" to be decided when faults appear in the UI.

## Options considered

1. **Endpoints in the SCADA** that call the simulator — no new process; but the product would contain lab code and know about the simulator. Rejected by ADR-0024.
2. **The simulator's service port on TCP**, called by the browser — no new process; but a fault port on the network, one per turbine, and ADR-0032 chose a socket to avoid exactly that.
3. **A small Lab service**, a process of its own between the browser and the sockets — one more process to start; the SCADA and the simulator stay as they are.

## Decision

Option 3: `lab/ScadaLab.Lab`, ASP.NET Core, no packages.

```
Lab screen ──/api/v1/lab──► Lab service ──Unix socket──► simulator (service port) ──Modbus──► gateway ──► SCADA
     ▲                                                                                                      │
     └──────────────────────────────── /api/v1/tags, /hubs/telemetry ───────────────────────────────────────┘
```

- **API:** `GET /api/v1/lab/turbines`; `PUT` and `DELETE …/{id}/offline`; `PUT` (`{"speedMs": 26}`) and `DELETE …/{id}/wind`. The list has no power: what a turbine produces is the SCADA's to report.
- **New simulator fault `offline`:** the Modbus port closes and open connections drop, the turbine runs on, the service port stays. Terminal: `scripts/sim offline WTG03`, `online`.
- **Screen** `/lab/faults`: the diagram from the SCADA above, the controls from the Lab below. Two sources side by side on purpose: the seconds between them are the detection time. The operator's screens have no such controls.
- **Safety.** The service breaks things and has no authentication, so: it listens on loopback only, fixed in code; commands are `PUT` and `DELETE`, which a browser does not send from another site without a CORS permission this service never gives; foreign host names are refused (`AllowedHosts`, DNS rebinding); a turbine id is looked up in the socket folder, never used as a path. It is not part of `compose.yaml` or a public demo.

## Consequences

- One more process in development (a pane of `scripts/dev.sh farm`). Without it the Lab screen says so and the other screens are not affected.
- It reaches only simulators on the same machine: the local farm, not the field in Containerlab (`./field` stays the tool there).
- The runner of ADR-0024 can use the same service port directly; the service holds no scenarios and no state.
- `offline` is a closed port: the client is refused at once. A controller without power is silent instead; that kind is made in the field (ADR-0031).
- **Verify:** `ModbusLinkTests` (offline and back over real Modbus), `LabEndpointsTests` (API, unknown ids, foreign host); scenario S-16.

## Deviations

- 2026-12-23 — The API is not in an OpenAPI document and the client is written by hand with a Zod schema, unlike ADR-0015 and ADR-0019: five endpoints of a development tool, one shape. Generate it when the Lab gets scenarios or inspectors.
- 2026-12-23 — The entry above no longer holds: the service writes its contract to `lab/openapi/` at build time (`Microsoft.AspNetCore.OpenApi`, `Microsoft.Extensions.ApiDescription.Server`, MIT, developer's consent) and the client is generated (ADR-0019). Not in `scada/openapi/`: it is another process, unknown to the SCADA. The Zod schema is gone, REST is not validated at run time (ADR-0015).
