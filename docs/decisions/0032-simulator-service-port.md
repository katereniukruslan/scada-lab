# 0032. Simulator service port: a local HTTP API for controller faults, a `ctl` client in the same binary

- Status: Accepted
- Date: 2026-12-20, last changed 2026-12-24

## Context

Faults inside the controller cannot be made with cables and power: the logic freezes while Modbus still answers, the wind changes. They must be switchable while the turbine runs, and the SCADA must not be able to reach the switch (LAB-05).

## Decision

HTTP inside the simulator process **on a Unix domain socket,** `/tmp/scadalab-sim/<turbine id>.sock`, in a folder only its owner can open. No TCP port, so nothing can publish it by mistake and 100 turbines need no second port range.

| Request | Effect |
| --- | --- |
| `GET /state` | Id, type, wind, power, heartbeat, faults that are on |
| `POST`, `DELETE /faults/freeze` | The logic stops; Modbus still answers |
| `POST`, `DELETE /faults/offline` | The Modbus port closes; the turbine runs on (ADR-0035) |
| `PUT`, `DELETE /faults/power` | 0–130 % of the power its wind gives, for any cause |
| `PUT`, `DELETE /wind` | Holds the wind, 0–60 m/s; back to the model from there |

- Every action is a log line at Warning, like the event log of a controller.
- The same binary is the client (`ctl`), so a container needs no `curl`. `scripts/sim` and `field` call it.

| Rejected | Why |
| --- | --- |
| Signals or a control file | One bit each, no state to read back |
| A coil in the Modbus map | The SCADA's own protocol could break the device |
| TCP on 127.0.0.1 | Built first; one wrong setting publishes it |

## Consequences

- The simulator needs the ASP.NET runtime: the image grew from 331 to 371 MB.
- The socket has no authentication; the rights of its folder are the protection.
- After a storm the held wind at 24 m/s gives rated power at once: restart hysteresis is not built (ADR-0030).
