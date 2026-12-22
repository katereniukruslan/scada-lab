# Research collection

Dec 11, 2026

The first phase of the project is collecting the material we later write documentation from: protocol behaviour in simulators, the equipment model and HMI rules. We collect in the order of the project stages: Modbus and the wind farm first, the rest when its turn comes.

## What we collect for each topic

For any topic — a protocol, equipment or a screen — we collect the same set of seven kinds of material. Skipping one is acceptable only if such material does not exist.

1. **Primary source.** A standard or an official specification. IEC and ISA standards are paid (hundreds of francs or dollars per document), so free descriptions replace them: library documentation, books, vendor training material.
2. **A clear explanation.** An article, course or video after which the primary source is easier to read.
3. **Reference implementation.** A .NET library whose code shows how the protocol really works.
4. **Verification tool.** A third-party client or server and Wireshark: we use them to check that our simulator behaves like a real device.
5. **Real data.** Register and address maps of real devices, traffic captures (pcap), sample configuration files.
6. **How others do it.** Screenshots and videos of real screens where the topic is visible to the operator.
7. **Our notes.** New terms for the ubiquitous language, decisions for the simulator, open questions.

## Protocols

Protocols are collected in stage order: Modbus is needed for the walking skeleton, IEC 104 for the substation, the rest later. For each protocol the outcome is an understanding of how it will behave in our simulator.

| Protocol | Stage | What to understand | What to collect | How to verify | Status |
| --- | --- | --- | --- | --- | --- |
| Modbus TCP | 0 | Register types and functions; addressing; byte and word order for float/int32; exception codes; what happens on a lost connection | Modbus Application Protocol and Modbus TCP Implementation Guide specifications (free at modbus.org); .NET libraries NModbus and FluentModbus; register maps of real devices ("Domain" section) | `mbpoll`, FUXA, Wireshark | Collecting |
| IEC 60870-5-104 | 2–3 | APCI/ASDU, ASDU types (measurements, single and double point status, commands); general interrogation; spontaneous transmission; quality and timestamps; select-before-operate; k/w windows and t0–t3 timeouts | Free descriptions of the standard (the standard itself is paid); lib60870.NET documentation and code; IEC 104 traffic captures | Wireshark (has an IEC 104 dissector), a test client on lib60870 | Not started |
| OPC UA | 0 (ADR-0034) | Address space and nodes; subscriptions and monitoring; quality (StatusCode) and timestamps; security and certificates | The OPC Foundation online specification; the UA-.NETStandard reference stack; sample information models | UaExpert, Wireshark | Collecting (`docs/research/opc-ua/`) |
| MQTT (+ Sparkplug B) | 5 | Topics and QoS; retained and last will; how Sparkplug B defines the payload format and node state | MQTT (OASIS) and Sparkplug B (Eclipse) specifications — both free; .NET client MQTTnet | Mosquitto, MQTT Explorer | Not started |
| IEC 61850 | 6–7 | Data model (logical nodes); MMS, GOOSE, reports; SCL configuration files | Free overviews of the standard (the standard itself is paid); libIEC61850 and its .NET wrapper; sample SCL files | Wireshark (MMS, GOOSE), clients from the libIEC61850 examples | Not started |

Capturing our own traffic to pcap is a mandatory part of every protocol: the capture "our simulator + a third-party client" is later shown in the documentation and in demos.

## Domain and equipment

Here we collect what the simulator's equipment model needs: signals, ranges, behaviour and real register maps. The learning side (what to read and in which order) is in the Domain learning plan.

| Topic | What to understand | What to collect | Status |
| --- | --- | --- | --- |
| Wind turbine | Power curve, operating modes, typical faults and power limitation | Datasheets of 2–3 real models; a signal list from IEC 61400-25 overviews; screenshots of wind farm SCADA | Collecting (power curve; IEC 61400-25 first pass) |
| Wind park gateway | How a plant SCADA reaches the turbines in practice: OEM park server or gateway, protocol upward, network zones, how a lost turbine is reported through it | Cisco Wind Farm design guides; OEM park SCADA catalogues; gateway vendor notes; IEC 61400-25-4 mappings (previews); a practitioner's answer (questions 5, 6) | Collecting (`docs/research/wind-park-gateway/`) |
| Inverters and meters | How real manufacturers lay data out in Modbus registers | Public register maps: SunSpec models, the Eastron SDM630 meter — a sample for our map | Not started |
| 110/35 kV substation | Typical layouts, equipment, switching sequences, interlocks | Sample single-line diagrams; switching rules; a typical telecontrol signal list (measurements, status, commands) | Not started |
| Protection relays | What a trip is, which signals and events reach the SCADA, SOE | Introductory material from protection relay vendors; sample event lists | Not started |
| EU and Polish requirements | What the grid operator requires from a generator: data exchange, limitations, security | ENTSO-E network code RfG (EU Regulation 2016/631); PSE instruction IRiESP; an overview of NIS2 requirements for energy | Not started |
| Public data | Which open data make the model realistic: wind, real wind farm SCADA signals and alarms, grid state and curtailment | Open-Meteo; Kelmarsh, Penmanshiel, Hill of Towie (Zenodo); PSE, ENTSO-E, Energy-Charts — see `docs/research/public-data/` | Collecting (sources listed, not verified) |

## UI and HMI

For the interface we collect rules (standards and their summaries) and examples of other systems' screens. Reviews of existing systems are kept in HMI references.

| Topic | What to understand | What to collect | Status |
| --- | --- | --- | --- |
| Screens per ISA-101 | Screen hierarchy, grey palette, colour only for deviations, a trend next to the value; spacing and density of the UI kit | Summaries of the standard and high-performance HMI examples; if possible, "The High Performance HMI Handbook"; NUREG-0700 as the free primary source | Collecting (`docs/research/hmi-isa101/`) |
| Alarms per ISA-18.2 | Alarm life cycle and states, priorities, shelving, alarm floods | Summaries of ISA-18.2 and EEMUA 191; an alarm state diagram; examples of good and bad messages | Not started |
| Single-line diagram symbols | Symbols and how switching device positions are shown; colour conventions in different countries | IEC 60617 symbol tables; screenshots of substation mimic diagrams | Not started |
| References of existing systems | What market leaders do and where they fail | Screenshots and reviews: Ignition, Rapid SCADA, FUXA, Ecava IGX | Collecting |
| Design system | Which UI kit we take and how we wrap it | Siemens iX guidelines; comparison with Angular Material and PrimeNG | Decided: ADR-0033 (Angular Aria and our own egui-style kit) |
| HMI on mobile devices | Whether a phone or tablet variant is needed, for whom, what it may do remotely; touch layout | NUREG-0700 11.3.3 and 11.3.2.3.6; IEC 62443-3-3 SR 1.13, 2.2, 2.3; CISA remote-access guidance; vendor practice (Ignition Perspective, OEM apps) | Collecting (`docs/research/hmi-mobile/`) |

## Storage and the "done" criterion

Material lives in the repository next to the code, one folder per topic:

```
docs/research/
  modbus/
    notes.md        ← note per the template below
    sources.md      ← links with the date viewed
    captures/       ← pcap captures
    screenshots/
  iec104/
  wind-turbine/
  hmi-alarms/
```

Template of `notes.md`:

1. What it is and why — two or three sentences in your own words.
2. Key concepts — candidates for the ubiquitous language.
3. How it appears in our simulator or interface, what we simplify.
4. How to verify — the tool and the expected result.
5. Open questions.

A topic is collected when everything on the list is done:

- [ ] the note is filled in per the template, sources.md has the primary source or its free replacement;
- [ ] new terms are moved to the ubiquitous language;
- [ ] for a protocol: the verification tool is installed, and one exchange is captured to pcap and dissected in Wireshark;
- [ ] for equipment: a signal list with units and ranges is compiled;
- [ ] decisions for the documentation or ADRs are formulated.

First round: Modbus TCP, wind turbine, inverters and meters (as a sample register map), ISA-101. This is enough to start the walking skeleton.
