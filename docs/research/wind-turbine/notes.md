# Wind turbine

Status: Collecting · Date: 2026-12-19

Collected so far: the power curve, for the stage 0 model (2026-12-13); a first pass over IEC 61400-25 and how turbines reach a plant SCADA (2026-12-19). Modes, a signal list with ranges, faults and power limitation are still open.

## 1. What it is and why

A wind turbine turns the kinetic energy of the wind into electrical power. For the SCADA the key relation is the power curve: how much active power the turbine gives at a given wind speed. It is the core of the simulator's turbine model.

IEC 61400-25 is the series that standardises how wind power plant components (turbines, met masts, the plant controller) are monitored and controlled from a SCADA: a shared information model with standard names, a set of services, and mappings onto existing protocols [Wikipedia IEC 61400-25] [Gunther 2003]. For us it is a source of standard names and of the structure of turbine data, not a protocol to implement: our wire protocol stays Modbus TCP, later IEC 104.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Power curve | `PowerCurve` | Active power as a function of hub-height wind speed | Yes (2026-12-13) |
| Cut-in speed | `CutInMs` | Wind speed below which the turbine gives no power | Within "Power curve" |
| Rated speed | `RatedMs` | Wind speed at which the turbine reaches rated power | Within "Power curve" |
| Cut-out speed | `CutOutMs` | Wind speed from which the turbine stops to protect itself | Within "Power curve" |
| Rated power | `RatedPowerKw` | The maximum continuous active power of the turbine | Glossary "Power" (rated) |
| Pitch | — | Rotating the blades to spill excess wind in the rated region | No — stage 1 (modes) |
| Logical device | — | In IEC 61400-25, everything one plant component (a turbine) exposes [Gunther 2003, "Server view"]. Like a resource root `/turbines/WTG01` | Candidate |
| Logical node | — | A functional part of a component with a standard name: `WTUR` turbine, `WROT` rotor, `WGEN` generator, `WCNV` converter, `WNAC` nacelle, `WMET` met data, `WALM` alarms [IEC 61400-25-2 TOC] [Gunther 2003]. Like a sub-resource | Candidate |
| Data object | — | A named, typed value inside a logical node, e.g. `WTUR.TotPwrAt` total active power [Gunther 2003, WTUR table, draft]. "A points list that uses names instead of an index or memory offset" [Gunther 2003] | Candidate (as a tag naming source) |
| Turbine status | `TurbineMode`? | `WTUR.TurSt`, mandatory in the 2003 draft; its value list is not in open sources — to verify | No: the name `TurbineMode` is already ours, the values wait for research |
| Operation command | — | `WTUR.SetTurOp`: start, stop, auto in the 2003 draft. Stage 2 (commands) | No — stage 2 |
| Information category | — | IEC 61400-26-1 availability states: OPERATIVE (full performance, partial performance, ready standby), OUT OF SERVICE (technical standby, out of environmental or electrical specification, requested shutdown), NON-OPERATIVE… — list from an abstract, definitions to verify [IEC 61400-26-1 abstract] | No — later (availability reports) |
| Turbine operator network | — | The OEM's own network for its turbines, separate from the plant operator's network and joined to it through a firewall [Cisco Wind Farm 1.3] | Candidate (for the network lab) |

## 3. How it appears in our project

`simulator/ScadaLab.Simulator/Turbine/PowerCurve.cs` with `PowerTable.cs`, since 2026-12-19 (ADR-0030): the turbine type comes from configuration (`Simulator:Turbine:Type`, types `3.6MW` and `4.2MW` in `Simulator:Turbine:Types`), the shape from the IEA 3.4 MW reference table (`Turbine/PowerTables/iea-3.4-130-rwt.csv`, Apache-2.0), scaled by the type's rated power:

| Wind, m/s | Region | Power |
| --- | --- | --- |
| < 3 | Below cut-in | 0 |
| 3–9.81 | Ramp-up | `P_rated · P_IEA(v) / 3,370 kW`, linear interpolation between table rows; 7.5 m/s → 1,618.6 kW for 3.6 MW |
| 9.81–25 | Rated | 3,600 or 4,200 kW |
| ≥ 25 | Cut-out | 0 |

- Before 2026-12-19 the curve was a normalised cube between 3 and 12 m/s [Penn State AERSP 583]; it gave 835.7 kW at 7.5 m/s, about half of what the reference turbine gives (see "Datasheets of turbines in our class").
- Power grows roughly with the cube of wind speed below rated, because the kinetic energy flow of the air through the rotor is proportional to v³ [arXiv 2410.14681]; the table keeps that physics and adds what a formula of ours did not have: where a modern rotor reaches rated power.
- Cut-in 3 and cut-out 25 m/s are the V136-4.2 values [Vestas V136-4.2]; re cut-in 23 m/s is in the type already and is used by the operating modes step.

Wind: `simulator/ScadaLab.Simulator/Weather/WindModel.cs`, an Ornstein–Uhlenbeck process — a random signal pulled back to its mean (8 m/s, spread 2 m/s, correlation time 60 s, all in `appsettings.json`). The exact update over a step is used, so the statistics do not depend on the tick period [Ornstein–Uhlenbeck process].

Simplifications (→ concept, "Model simplifications"):

- the shape of a reference design (IEA 3.4 MW) scaled by rated power instead of the measured curve of a real 3.6 or 4.2 MW model, so both types reach rated power at 9.81 m/s;
- no restart hysteresis after cut-out yet (planned: operating modes step, ADR-0030);
- wind is a generic random process, not fitted to measured wind; no daily cycle or weather fronts; values below 0 are clipped.

### Datasheets of turbines in our class

Two open sources for a 3–4 MW turbine (2026-12-19):

**Vestas V136-4.2 MW, official product page** [Vestas V136-4.2]: rated power 4,000 / 4,200 kW; cut-in 3 m/s, cut-out 25 m/s, **re cut-in 23 m/s**; rotor 136 m; pitch regulated with variable speed; full-scale converter; gearbox with two planetary stages and one helical stage; 50/60 Hz; operating temperature −20 °C to +45 °C "with de-rating above 30 °C"; options "Power Optimised Mode up to 4.2 MW (site specific)" and "Load Optimised Mode down to 3.6 MW". Not on the page: rated wind speed, rotor speed, power curve.

**IEA Wind Task 37 3.4 MW reference turbine** [IEA 3.4-130-RWT]: an open design of a land-based turbine (3,370 kW, rotor 130 m, hub 110 m, geared, pitch-regulated, IEC class IIIA), with a computed steady-state table per wind speed (`performance/performance_ccblade.dat`, Apache-2.0). Excerpt:

| Wind, m/s | Rotor speed, rpm | Pitch, ° | Electrical power, kW | Region |
| --- | --- | --- | --- | --- |
| 3.0 | 6.9 | 3.9 | 52 | Minimum rotor speed |
| 5.0 | 6.9 | 2.3 | 436 | Minimum rotor speed |
| 6.4 | 7.6 | 1.0 | 950 | Rotor speed follows the wind (best efficiency) |
| 7.5 | 8.8 | 1.0 | 1,510 | Same |
| 9.6 | 11.3 | 1.0 | 3,149 | Same |
| 10.4 | 11.6 | 5.3 | 3,370 | Rated: pitch spills the excess |
| 15.0 | 11.6 | 14.8 | 3,370 | Rated |
| 25.0 | 11.6 | 27.1 | 3,370 | Rated, last row |

What the sources tell us about our model (our reading, not decisions):

- **Hysteresis after cut-out is real:** the V136 stops at 25 m/s and restarts only below 23 m/s. This answers the open question below for one model.
- **Our cubic curve is too low in the middle:** at 7.5 m/s it gives 23 % of rated power (835.7 of 3,600 kW); the IEA turbine gives 45 % (1,510 of 3,370 kW). The reason is the rated wind speed: ours is 12 m/s, the IEA turbine reaches rated power at about 10 m/s (the NREL page says 9.8 m/s [NREL turbine-models IEA 3.4]). Modern low-wind rotors are large for their power. Candidate: replace the cubic formula with interpolation in a table like this, scaled to 3.6 / 4.2 MW, and take rotor speed and pitch from the same table.
- **Rotor speed and pitch come for free:** three regions are visible — minimum rotor speed (6.9 rpm) at low wind, rotor speed growing with the wind at a fixed pitch of 1°, then constant speed with pitch rising from about 5° to 27° above rated. In Kelmarsh the stopped turbine shows pitch 90° (feathered), which is a separate state outside this table.
- **A consistency check against Kelmarsh** (our calculation): blade tip speed = π · D · rpm / 60 gives about 73 m/s for the MM92 (92 m, 15.2 rpm, the p99 of the data) and about 79 m/s for the IEA turbine (130 m, 11.56 rpm). Similar tip speeds are expected, since tip speed is limited by noise and erosion (to verify in a source); larger rotors therefore turn slower.
- **Our two turbine types may be one model in two modes:** the V136 page offers 3.6 MW (load optimised) and 4.2 MW (power optimised) on the same turbine. Our 3.6 + 4.2 MW mix matches that by coincidence. To decide in the turbine types step, not now.

### IEC 61400-25: what we take from it

How the model is built [Gunther 2003] [Wikipedia IEC 61400-25]:

- **Three layers, kept apart:** the information model (what data exists and what it is called), the information exchange model (services: read on demand, reports on change, event or period, logs, control), and mappings to real protocols (IEC 61850-8-1 MMS, IEC 60870-5-104, DNP3, OPC XML-DA, web services). A web analogy: one OpenAPI schema served over REST, GraphQL or gRPC. Our own ADR-0013 does the same on a small scale: `TagValue` above the adapter, the protocol only inside it.
- **Borrowed from IEC 61850:** logical device → logical node → data object → attribute; the wind-specific nodes start with `W` [Gunther 2003, clause 7].
- **Every value carries quality and a timestamp** (the TimeStamp type with time quality in the 2003 draft). This is the same idea as our `TagValue` (ADR-0002).
- **Reports "on change, event, periodic"** [Gunther 2003, "Server view"]: the standard's form of report by exception, which we already do (ADR-0006).
- **Parts:** 25-1 principles, 25-2 information models, 25-3 exchange models, 25-4 mappings, 25-5 conformance testing, 25-6 condition monitoring, TS 25-71 configuration language [Wikipedia IEC 61400-25]. Editions: 25-1:2017, 25-2:2015 (edition 2), 25-3:2015.

`WTUR` in the 2003 draft [Gunther 2003], listed to show the shape of a turbine's top-level data. Not the 2015 text: names may have changed, to verify against 25-2:2015 before we use them:

| Group | Data object | Meaning (draft) | M/O |
| --- | --- | --- | --- |
| General | `TurAvlTm`, `TurOpTm` | Availability time, operation time | M, O |
| General | `TurStrCt`, `TurStpCt` | Number of starts, of stops | O |
| State | `TurSt` | Turbine status | M |
| Analogue | `TotPwrAt`, `TotPwrRt` | Total active, reactive power | M, O |
| Analogue | `TotEgyAt`, `TotEgyRt` | Total active, reactive energy | M, O |
| Control | `SetTurOp` | Operation command: start, stop, auto | M |
| Setpoint | `DmdPwrAt`, `DmdPwrRt`, `DmdPwf` | Active power, reactive power, power factor setpoints | O |

What this gives our project (proposals, not decisions):

- **Tag names after IEC 61400-25.** For example `WTG01.WTUR.TotPwrAt` instead of our own names: a standard vocabulary, recognisable to a wind engineer. Needs the 2015 names, so it waits for a verified source. ADR candidate.
- **A first signal list grouped by logical node** (turbine, rotor, drive train, generator, converter, transformer, nacelle, yaw, met): [signal-list.md](signal-list.md), with units and ranges from Kelmarsh 2016, plus the real stop reasons and status kinds.
- **Two kinds of state, not one:** the controller's operating state (`TurSt`, our `TurbineMode`) and the availability information category (IEC 61400-26-1) are different things. The first drives the simulator; the second is a reporting view for later stages.

### How turbines reach a plant SCADA

The TODO from ADR-0029, first pass:

- **The standard allows several topologies:** the 2003 draft shows remote and local SCADA as clients, turbines as servers, and a variant with a server acting as a gateway in front of components that speak a proprietary protocol [Gunther 2003, "Multiple topologies supported"]. So both a controller per turbine and a gateway are foreseen; the standard does not pick one.
- **One validated design (Cisco, offshore):** inside a turbine, a nacelle switch connects the "SCADA devices, IEDs, I/O devices", with a star link to the base switch; turbine base switches form fibre rings; the turbine operator's network "is independent of" the wind farm operator's network and joins it "via a firewall"; the asset operator's OPC UA client "can read turbine monitor and operational data from an OPC UA server in the turbine operator network"; inside the turbine network a PLC talks Modbus TCP to the condition monitoring system [Cisco Wind Farm 1.3]. In other words, the plant SCADA does not poll turbine controllers directly; an OEM server in front of them does, and it serves the plant side.
- **Vendor material** (a plant controller flyer, not independent): a plant controller talks to turbines of several OEMs over Modbus, IEC 61850 and IEC 104, and the plant SCADA talks IEC 104 to the dispatch centre [Wind SCADA flyer]. To read and confirm.

What this means for ADR-0029 (to discuss, not decided): a process per turbine still models a turbine controller on the OEM network. In a realistic picture, our SCADA would talk to an OEM park server or gateway, not to 100 turbines. That would be a separate component (a gateway that collects from the turbine processes and serves upward), possibly a later stage. It also changes E4 in the network lab: zones "turbine operator network → firewall → plant operator network".

## 4. How to verify

`dotnet test`: `PowerCurveTests` checks the four regions and their edges (2.9, 3, 12, 24.9, 25 m/s), one point inside the cubic region (7.5 m/s ≈ 835.714 kW), monotonic growth from cut-in to rated, and that an impossible wind speed throws instead of returning 0. `WindModelTests` checks repeatability with a seed, the exponential return to the mean without randomness, the long-run mean and spread, and that the wind never goes negative.

For IEC 61400-25 there is no tool to run at this point: we do not implement the protocol. Verification is reading the primary text: the free previews of 25-1 and 25-2 on the IEC webstore and iTeh cover the scope and the table of contents, but are image-based (no text could be extracted here). A library copy of 25-2:2015 (section 6.2, `WTUR`, and the enumeration of `TurSt`) is the check for the names before they become tag names. Optional, later: libIEC61850 (open source) examples to see a logical node model on the wire in Wireshark (licence to check before use).

## 5. Open questions

- [x] Restart hysteresis — for the V136-4.2: cut-out 25 m/s, re cut-in 23 m/s [Vestas V136-4.2]. Other models may differ. Originally: real turbines are said to restart only when the wind drops well below cut-out speed — to verify the typical restart speed in datasheets or the Kelmarsh/Hill of Towie data (`docs/research/public-data/`).
- [ ] Datasheets of 2–3 real 3–4 MW models: cut-in, rated and cut-out speeds (05-research-collection.md). Done: Vestas V136-4.2 (page), IEA 3.4 MW reference turbine (open data). Missing: a second real model with a rated wind speed and rotor speed — candidates Nordex N131/3600, Siemens Gamesa SG 3.4-132, Enercon E-138 EP3 (official pages, to check).
- [ ] Signal list (first pass done: [signal-list.md](signal-list.md)), operating modes, faults and power limitation. Next: a 3–4 MW datasheet to scale power-dependent ranges; Penmanshiel for a second turbine type.
- [ ] `WTUR.TurSt` values (the enumeration) and the 2015 data object names of `WTUR`, `WROT`, `WGEN`, `WNAC`, `WCNV`, `WMET` — from IEC 61400-25-2:2015 (library copy) or an open implementation's model files.
- [ ] Definitions and transitions of the IEC 61400-26-1 information categories — from the standard or an open paper that quotes it.
- [ ] Real farms: does the owner's SCADA usually read an OEM park server (as in the Cisco design), or turbine controllers directly? Is that the same onshore? No practitioner to ask: check public documents — OEM SCADA interface descriptions, technical specifications in public wind farm tenders (EU TED), grid connection requirements of the TSO (PSE) for plant communication, papers that describe a real farm's SCADA.
- [ ] Which protocol an OEM park server offers upward in practice (OPC UA, IEC 104, IEC 61400-25 MMS, Modbus) — decides what our future gateway speaks.

