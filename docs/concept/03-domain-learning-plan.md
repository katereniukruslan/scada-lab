# Domain learning plan

The domain is learned through the project: each module is tied to the stage where the knowledge is applied in code straight away. The core course is 8 modules, about 12 weeks at a calm pace alongside stages 0–4.

## How to learn

We learn "as much as the next stage needs", not "all of power engineering first, code later".

- **Depth by need.** For every protocol, learn four levels first: its **role** in the system, its **data model**, its **pitfalls** (addressing, word order, zero instead of an error) and its **failure modes** (what the SCADA and the operator see when the link breaks). Frame bytes are learned when code needs them (e.g. the Modbus inspector, LAB-02), not "just in case"; a full stack (serial lines, every function code) is not learned at all. Review questions follow the same levels. Deeper protocol study goes where the job market asks for it: IEC 104 and IEC 61850.
- **From questions, not from a textbook.** Each module has a "Check yourself" list. A module is closed when every question can be answered in your own words, without peeking.
- **Straight into code.** Each topic has an "In the project" item: what exactly to build so the knowledge becomes your own.
- **Learning journal.** After each session, 2–3 lines in the private journal (`docs/journal/README.md`): what was unclear and how it became clear. These entries later become explanations for the Lab and articles.
- **Questions for an expert.** Everything that could not be established precisely from sources goes to `docs/questions-for-expert.md`. When an expert appears, there is something to bring.
- **Look at real data.** Wireshark and public traffic captures teach protocols faster than any description.
- **Rhythm.** 3–4 hours a week on the domain plus project work. Regularity matters more than volume.

## Modules 1–4: the basics

The first four modules run alongside stages 0–1 and take about 5 weeks. Modules 1 and 3 can be done at the same time.

### Module 1. The power system as a whole (weeks 1–2)

**What to understand:** how electricity travels from the plant to the consumer; why there are different voltage levels; active and reactive power, power and energy; why the 50 Hz frequency is the main indicator of balance; who the system operator is and what a dispatcher does.

**Check yourself:**

- [ ] Why is energy transmitted over long distances at 110 kV and above, rather than at 35 kV?
- [ ] What is the difference between MW and MWh, and which one does a dashboard show and which one a report?
- [ ] What happens to the frequency if generation drops sharply?
- [ ] Why does a plant need a substation, and why can a dispatcher require it to reduce power?

**In the project:** draw your plant from the concept by hand and explain every element; check it against the ubiquitous language.

### Module 2. Wind energy (weeks 2–3)

**What to understand:** the structure of a wind turbine (rotor, gearbox, generator, converter); the power curve and the cut-in, rated and cut-out speeds; blade pitch and nacelle yaw control; capacity factor; typical faults.

**Check yourself:**

- [ ] Why does power grow roughly with the cube of wind speed, and why does that stop after rated power?
- [ ] Why does a turbine stop in strong wind?
- [ ] How does a turbine reduce power on a dispatcher's command?
- [ ] Which parameters does the turbine controller send to the SCADA, and why each one?

**In the project:** check and, if needed, fix the turbine model from the earlier wind farm learning project; compile the turbine's tag list for stage 1.

### Module 3. Industrial data and Modbus (weeks 1–3)

**What to understand:** the four Modbus data types; functions 03, 04, 06, 16; the Modbus TCP frame format; how a float is stored in two registers and why word order differs between manufacturers; polling versus report-by-exception; data quality and timestamps.

**Check yourself:**

- [ ] What is the difference between a holding and an input register?
- [ ] Write out, byte by byte, the request "read 2 registers from address 0" and its response.
- [ ] Why does Modbus not report data quality, and how does the SCADA work it out?
- [ ] How is address 0 different from "40001", and why is this a constant source of errors?

**In the project:** all of stage 0; read your simulator with `mbpoll` and look at the frames in Wireshark.

### Module 4. SCADA, telecontrol and the operator's work (weeks 4–5)

**What to understand:** what a SCADA consists of; telesignals, telemetry and telecontrol, the controlled station and the control centre; automation levels (the Purdue model); what a plant operator does during a shift; the historian and reports.

**Check yourself:**

- [ ] Give two examples each of a status point, a measured point and a command point for our plant.
- [ ] How is a plant SCADA different from the system operator's dispatch system?
- [ ] Why is the source time set on the device and not on the server?
- [ ] At which Purdue level does each component of our architecture sit?

**In the project:** stage 1 — dashboard, alarms, daily report; add new terms to the glossary.

## Modules 5–8: power-specific topics

These modules run with stages 2–4 and take about 7 weeks. This is where an expert's help is needed most.

### Module 5. Substation and switching (weeks 6–7)

**What to understand:** how to read a single-line diagram and its symbols; the difference between a breaker, a disconnector and an earthing switch; the order of taking a line out for maintenance and back into service; interlocks and why they save lives; the switching programme.

**Check yourself:**

- [ ] In which order do you operate the breaker and disconnectors when taking a line out for maintenance, and why exactly that way?
- [ ] What happens if a disconnector is opened under load?
- [ ] Which four position states does a double-point signal distinguish, and why?
- [ ] Read a public single-line diagram of a substation and name all its elements.

**In the project:** stage 2 — single-line diagram and interlocks; write the interlock rules in your own words before writing code, and add them to the questions for an expert.

### Module 6. IEC 60870-5-104 (weeks 8–10)

**What to understand:** APDU and ASDU structure; I, S and U formats; information object types and timestamps; causes of transmission; general interrogation and spontaneous transmission; sequence counters and timeouts t1–t3; select and execute for commands.

**Check yourself:**

- [ ] Dissect, byte by byte, one frame with a measurement from a public traffic capture and check it against Wireshark.
- [ ] Why is spontaneous transmission better than polling for dispatch control?
- [ ] Why does a command have two steps, and what happens if execute arrives without select?
- [ ] How does a client know the connection is alive if the data does not change?

**In the project:** stage 3 — the plant as a controlled station and an IEC 104 inspector; check compatibility with a third-party simulator.

### Module 7. Protection relays and the event log (weeks 11–12)

**What to understand:** why protection is needed and what a setting is; overcurrent protection and time delay; selectivity; protection pickup and trip; auto-reclosing; why an event log with milliseconds is needed and how a disturbance is analysed.

**Check yourself:**

- [ ] Why should the nearest breaker trip on a short circuit, not the upstream one?
- [ ] How is a protection pickup different from a trip?
- [ ] Reconstruct the sequence of events for a short circuit on a line, from the current appearing to the alarm at the dispatcher.

**In the project:** stage 4 — overcurrent protection, SOE log and the "short circuit on a line" incident; show the scenario to an expert before implementing it.

### Module 8. Alarms and HMI (ongoing, from stage 1)

**What to understand:** the alarm life cycle per ISA-18.2; priorities and alarm floods; high-performance HMI principles per ISA-101: grey background, colour only for deviations, screen hierarchy.

**Check yourself:**

- [ ] Why is an alarm the operator can do nothing about a bad alarm?
- [ ] How is acknowledging an alarm different from resetting it?
- [ ] Why does a bright, colourful dashboard keep the operator from noticing a problem?

**In the project:** restyle the dashboard per ISA-101 at stage 1, alarm states per ISA-18.2 at stage 4.

## Later, as needed

These topics are studied only when the project reaches them. Earlier they would only distract.

| Topic | When needed | Where to start |
| --- | --- | --- |
| Power and frequency control | Stage 6 | How a renewable plant follows a curtailment command; primary frequency control; the system operator's requirements for renewables |
| Energy metering | Stage 5 | Revenue and technical metering; half-hour intervals; how energy produced is calculated |
| Historian and time series | Stage 5 | Report-by-exception storage, compression, aggregation; TimescaleDB documentation |
| OPC UA | Stage 7 | Address space, subscriptions, certificates; a sandbox with OPC PLC and UaExpert |
| IEC 61850 | Stage 7 | Data model (logical nodes), MMS, GOOSE, SCL files; webinars from test software vendors |
| ICS cybersecurity | Stage 3 onwards | Purdue model, IEC 62443 (zones and conduits), IEC 62351, NIS2 requirements for the energy sector |

## Material

One main source per module plus practice in the project is enough. Older editions of textbooks are fine: the principles are the same, but technology and regulations should be checked against current sources.

| Modules | Material | Type |
| --- | --- | --- |
| 1, 5 | An introductory textbook on power stations and substations — to choose (the Russian mirror lists the textbook used) | Textbook |
| 1, 5 | Grid connection and substation rules in Poland and the EU (PSE IRiESP, ENTSO-E network codes) — for reference | Regulation |
| 2 | Manwell, McGowan, Rogers, "Wind Energy Explained" | Book |
| 3 | Modbus Application Protocol Specification and Modbus Messaging on TCP/IP Implementation Guide at modbus.org | Standard, free |
| 4, 6 | Clarke, Reynders, Wright, "Practical Modern SCADA Protocols: DNP3, 60870.5 and Related Systems" | Book |
| 6 | IEC 60870-5-104 | Standard (paid) |
| 6, 7 | Documentation and examples of the lib60870 and libiec61850 libraries (MZ Automation) | Documentation |
| 7 | A protection relay textbook in English — to choose | Textbook |
| 7 | Webinars and demo videos from Triangle MicroWorks and OMICRON on substation testing | Video, free |
| 8 | Hollifield, Habibi, "The Alarm Management Handbook" | Book |
| 8 | Hollifield et al., "The High Performance HMI Handbook" | Book |
| 4, 7 | Public documents of PSE and ENTSO-E | Regulation |

**Practice tools:** Wireshark (Modbus, IEC 104, IEC 61850 dissectors), `mbpoll` (Modbus client), FreyrSCADA IEC 104 simulators, UaExpert and Microsoft OPC PLC in Docker (OPC UA).
