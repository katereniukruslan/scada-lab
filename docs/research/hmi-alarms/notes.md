# Alarms

Status: Collecting · Date: 2026-12-27

## 1. What it is and why

An alarm asks the operator to do something in time. A value outside its limits is a fact about the plant; an alarm is a message with a life of its own: it is seen, acknowledged and over, in any order.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Active | — | The situation exists now [UA-9 4.8] | With the code |
| Acknowledged | `Acknowledgement` | The operator has seen it. Says nothing about whether it is over | Yes |
| Returned to normal, unacknowledged | — | It is over and nobody has seen it: it stays in the list | With the code |
| On-delay, off-delay | — | The situation must last this long to raise the alarm, or be gone this long to end it [UA-9 B.1.5] | With the code |
| Shelved, suppressed by design, out of service | — | Hidden for a time by the operator, by logic, by maintenance [UA-9 5.8.2] | Stage 4 |
| Latched | — | Stays active until a separate reset, e.g. after an inspection [UA-9 4.8] | Not used |

## 3. How it appears in our project

| Topic | What the source says | For us |
| --- | --- | --- |
| Which moment is acknowledged | `Acknowledge` names an `EventId`, not only the alarm [UA-9 5.7.3] | A late click must not acknowledge a newer alarm |
| Restart | The server should recover the acknowledged state; if it cannot, the alarm is not acknowledged [UA-9 5.7.2] | The state is stored |
| A new client | Changes start at the subscription; the present state is asked for separately [UA-9 4.5] | The same trap as ADR-0006 |
| Delays, starting points | Flow and pressure 15 s, level and temperature 60 s [SIEMENS-AM table 2]. Nothing for electrical power | 15 s for power is our assumption |
| Look | New: colour, symbol, blinking, sound. Acknowledged: colour and symbol. Over, unacknowledged: a combination, blinking optional [SIEMENS-AM table 3] | Agrees with NUREG-0700 4.2.3 (`hmi-isa101`) |
| Load | About 6 an hour acceptable, 12 the most manageable; more than 10 in 10 minutes is a flood [SIEMENS-AM table 5] | A dead gateway must not raise 8 alarms |
| Lost link | An alarm in the unit's control system after 15 minutes without the central LFC node [PSE-LFC p. 35] | Another link than ours: it shows that the delay belongs to the link |
| Time | "The time convention … is UTC, and data are stamped in UTC. Conversion to local time takes place when the data are presented" [PSE-LFC p. 46–47, our translation] | Contract and storage in UTC, screens in local time |

## 4. How to verify

Scenario S-20 (planned): a turbine above rated power, a cut link and a restart of the SCADA in the middle.

## 5. Open questions

- [ ] What happens to an active alarm when its measurement goes `Bad`: no source found. Our rule follows ADR-0002: missing data neither raises nor ends an alarm. For a practitioner
- [ ] Do wind farm control rooms show local time? PSE-LFC is about another system. For a practitioner
- [ ] Sound and flash rate (`hmi-isa101`, section 5)
