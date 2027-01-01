# Operational control and HMI behaviour

Status — Collecting · 2027-01-01 · [Sources](sources.md)

## 1. What it is and why

The operator needs to know what they requested, what the server accepted and what the equipment actually did. A lost response can leave the outcome unknown even when a later measurement is reliable.

## 2. Key concepts

ABB §2.3 describes direct operation and Select Before Operate (SBO). In its enhanced-security example the control exchange includes selection, operation and CommandTermination. Separate reports indicate movement and the new position. A confirmation dialog alone cannot reserve a target. Ignition documents optimistic display and readback as separate options. These examples inform the questions below. They do not establish one control model for every device.

| Concept | Proposed HMI representation | Evidence |
| --- | --- | --- |
| Intent | Fixed target ID and explicit operation, e.g. Open | Operator input |
| Availability | Available, blocked with reasons, or unknown | Server assessment plus local freshness and pending checks |
| Execution | Sending, accepted, completed, rejected, failed or outcome unknown | Correlated command responses where supported |
| Observation | Actual position, quality and timestamps | Telemetry |

## 3. Application to this project

Keep these facts together as a product of independent values. Use a discriminated union for alternatives within each fact. Define allowed transitions from the actual backend contract before introducing shared types.

- HMI validates input, shows blocking reasons, prevents duplicate submission and asks for review if target or operation changes. Show requested values separately from measurements.
- SCADA authenticates, authorizes, checks current conditions and interlocks at execution, handles concurrent operators and duplicate requests, and audits the result. Device protections remain independent. Never infer permission from a diagram.
- Choose freshness per action. Identify the writer, acceptable delay, recovery trigger and whether extra clients increase source reads. Polling can miss transitions. Push needs recovery. Neither guarantees an atomic check at execution.
- Lab controls the simulator independently of SCADA. Its screen can compare both sources. Keep this boundary if the applications separate. See [ADR-0035](../../decisions/0035-lab-service.md).

## 4. How to verify

Planned simulator experiment. Drop the reply after accepting Open. Expect an unknown outcome and no automatic resend. Restore telemetry with good quality and position Open. Show the observation separately until a correlated result explains the command. Repeat with another operator or a protection trip changing the position. Capture timestamps, command IDs and audit entries.

## 5. Open questions before stage 2

- [ ] Compare IEC 61850-7-2 control models, IEC 60870-5-101/104 activation confirmation and termination, and OPC UA Write/Call results per operation. Check applicable editions and capture an exchange.
- [ ] Define selection ownership, expiry, repeated checks, version conflicts, duplicate suppression and recovery after reconnect or restart.
- [ ] Compare ISA-101 operator guidance and IEC 62682 / ISA-18.2 alarm acknowledgement with SICAM/WinCC, MicroSCADA, Geo SCADA and Ignition examples. Distinguish acknowledgement from equipment control.
- [ ] Agree the glossary, evidence required for each outcome and the stage 2 ADR before choosing handler infrastructure.
