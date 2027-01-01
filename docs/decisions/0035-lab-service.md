# 0035. Lab service: faults from the UI through a process outside the SCADA

- Status: Accepted
- Date: 2026-12-23, last changed 2027-01-01

## Context

The Lab screen must break a turbine while the operator's screens show how the SCADA finds out. The browser never talks to equipment, and the SCADA must not know that its source is a simulator, so neither can carry the command.

## Decision

A small process of its own, `lab/ScadaLab.Lab`, between the browser and the simulators' sockets (ADR-0032):

```
Lab screen ──/api/v1/lab──► Lab service ──Unix socket──► simulator ──► gateway ──► SCADA
     ▲                                                                              │
     └───────────────────────── /api/v1/tags, /hubs/telemetry ──────────────────────┘
```

- **It can** list the turbines and set and undo `offline`, `wind` and `power`. It does not report what a turbine produces: that is the SCADA's to say.
- **The screen `/lab/faults`** has two sources side by side on purpose: the seconds between them are the detection time. Faults are listed under the diagram, not drawn on it, because the SCADA does not know them.
- **It asks for the turbines** on entry, on return, on demand and after commands. Since 2027-01-01 a visible screen also polls every 10 seconds. Entry and command reads alone missed changes from other clients and the simulator CLI. Each list reads every simulator, so revisit shared server observation before scaling beyond a local lab.
- **Safety, since it breaks things and has no authentication:** loopback only, fixed in code; commands are `PUT` and `DELETE`, which a browser does not send from another site without a CORS permission it never gets; foreign host names are refused; a turbine id is looked up in the socket folder, never used as a path. It is not part of compose or a public demo.
- Its contract is generated like the others, in `lab/openapi/`.

## Rejected

- **Endpoints in the SCADA:** lab code in the product.
- **The service port on TCP, called by the browser:** a fault port on the network for every turbine.

## Consequences

- One more process in development. Without it only the Lab screen is affected, and it says so.
- It reaches simulators on the same machine only; in Containerlab the tool is `field`.
- `offline` is a closed port, so a client is refused at once. A turbine without power is silent instead: that is made in the field (ADR-0031).
