# Wind park gateway: how a plant SCADA reaches the turbines

Status: Collecting · Date: 2026-12-22

## 1. What it is and why

Our SCADA polls every turbine controller directly. In the designs found so far, a plant SCADA usually does not: the turbines sit on the turbine maker's (OEM's) network, an OEM park server or a protocol gateway collects from them in the OEM's own protocol, and the plant side reads that server through a firewall in a standard protocol [Cisco Wind Farm 1.3] [Gunther 2003] [Matrikon Vestas]. The question for us: what changes if we model it, and what breaks.

Web analogy: a backend-for-frontend in front of microservices. The browser (plant SCADA) talks to one BFF (park server), the BFF talks to services (turbines) in an internal protocol. The classic BFF bug is ours too: a service is down, the BFF answers 200 with a cached body, and the client cannot tell.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Park server (OEM SCADA) | — | The turbine maker's server for one wind farm: collects from every turbine controller, keeps the OEM's own history, serves data to the plant side [VestasOnline cat.] | No |
| Protocol gateway | — | A device or service that reads points in one protocol and serves them in another, with a point mapping [TMW SDG wind] | No |
| Turbine operator network / asset operator network | — | Two network zones: the OEM's (turbines, park server) and the owner's (plant SCADA), joined through a firewall [Cisco Wind Farm 1.3] | No |
| Communication status (per device) | — | What the gateway knows about its link to each device; must reach the plant SCADA, or a dead turbine looks alive [Chipkin gateway] | No |
| Turbine operator | — | The party that runs the turbine network, usually the turbine supplier ("Turbine operators like Siemens, Vestas etc.") [Cisco Wind Farm 1.3, "New Capabilities"] | No |
| Wind farm (asset) operator | — | The party responsible for daily operation of the wind farm as a power-producing entity; runs the plant SCADA [Cisco Wind Farm 1.3, "Solution overview"] | No |
| Farm area SCADA network (FSN) / Turbine SCADA network (TSN) | — | The turbine operator's fibre rings linking turbines to the substation, and the network inside one turbine [Cisco Wind Farm 1.3, "Solution Architecture"] | No |
| Point mapping | `PointBinding` | Already in the glossary: from tag to protocol address. Behind a gateway it points at the gateway's address, not the turbine's | Yes (exists) |

## 3. How it appears in our project

### Cisco Wind Farm 1.3, read in full (2026-12-22)

A vendor design guide (it sells Cisco switches and firewalls), but the only text so far that draws the whole path. What it says, by section:

- **Two owners, two networks.** "Turbine supplier: … design, test, and manufacture … WTGs, and ancillary systems such as SCADA … It is typical for the monitoring and maintenance of the wind turbine network to be outsourced to these same suppliers" ("Solution overview"). The turbine operator network is the "turbine vendor's SCADA control network that runs separately from a wind farm operator's network" ("Solution Architecture"); it "is independent of Wind Farm operator network … but interconnects with it via a firewall for the exchange of turbine telemetry data" ("Turbine Operator Network Design").
- **Inside the turbine operator network: Modbus TCP.** "A PLC or an I/O device connected to a wind turbine SCADA switch communicates with a Conditional Monitoring SCADA System (CMS) … uses SCADA MODBUS TCP protocol" ("SCADA Applications and Protocols", figure 44).
- **Upward: OPC UA, the plant side is the client.** "An asset operator's OPC UA client in the OSS infrastructure can read turbine monitor and operational data from an OPC UA server in the turbine operator network"; the use case table names an "OPC-UA gateway/server which translates turbine telemetry data (For example, SCADA MODBUS) into OPC-UA protocol messages", provided "on demand" (table 1). Example in figure 45: reading turbine rotational speed.
- **The firewall between them.** The OSS DMZ firewall has its outside interface toward "third-party turbine vendor networks" (GE, Vestas are named) and does NAT for them ("OSS DMZ and Third-Party Network", "Network Firewall Design"). Allowed toward the plant: "SCADA OPC-UA (Turbine SCADA network to OSS infrastructure) TCP ports: 4840, 4843, 4990" (table 17). The compact variant allows OPC UA on port 62550 from the DMZ (table 20). Read-only can be enforced at the firewall for protocols such as DNP3 ("CIP-005-7").
- **The plant also has its own field devices.** PLCs and I/O "external to the turbine supplier's dedicated SCADA network" talk DNP3, Modbus or T104 to the wind farm operator SCADA (table 2). So direct polling exists too, just not for the turbine controllers.
- **Protocols "commonly used" in the turbine SCADA network:** Modbus, DNP3, IEC 60870-5-101 (serial); OPC UA, Modbus-IP, IEC 60870-5-104 (IP) ("SCADA Applications and Protocols").
- **Turbine SCADA devices cannot talk to each other.** Private VLANs: IEDs, PLCs, switchgear in isolated VLANs reach only the SCADA server on a promiscuous port ("Network micro-segmentation using Private VLAN"). A rule for our field network.
- **Time.** PTP over MRP in the turbine SCADA network; IEDs that need precise time are PTP ordinary clocks ("Turbine SCADA network timing synchronization"). Relevant to `SourceTimestamp`: the turbine side has a precise clock.
- **Ring sizes.** FSN open ring of up to 10 switches; MRP ring of up to 20 nodes (`IE9320` manager); FAN ring of at most 18 ("Farm Area SCADA Network (FSN) Design", "MRP Ring Design Considerations", "FAN Ring Size"). Compare with our field profiles 8 and 20 (ADR-0031).
- **What it does not say:** how the OPC UA server reports a turbine it cannot reach. Nothing on quality or status codes. That stays open.

### Other sources (first pass)

- **Topology.** Cisco: separate turbine operator network, joined to the wind farm operator network through a firewall; an OPC UA gateway translates turbine telemetry (e.g. Modbus) into OPC UA for the operator [Cisco Wind Farm 1.3]. The IEC 61400-25 draft allows both turbines as servers and a gateway in front of devices with a proprietary protocol [Gunther 2003].
- **The turbine protocol is the OEM's.** A third-party OPC server reaches Vestas controllers through Vestas' own protocol [Matrikon Vestas] (summary, to read). So the plant SCADA rarely speaks to a controller itself.
- **Upward, standard protocols.** The OEM park SCADA lists OPC, Modbus, DNP3, IEC 60870-5-104 for third-party systems [VestasOnline cat.] (summary, to read). Which one a Polish plant SCADA uses toward the park server: unknown, question 5 for a practitioner.
- **Reading and control differ.** Third-party control of Vestas turbines is said to need an O&M contract and a separate dispatch interface [Withthegrid Vestas] (summary, to read). For us: a gateway may be read-only even when commands exist (stage 2+).
- **Quality across a gateway is the known trap.** Modbus has no "stale" flag; a gateway either serves a sentinel value after a timeout or a per-device status that the SCADA must use [Chipkin gateway]; operators have seen dead links logged as "last known value" [SE GeoSCADA quality] (both summaries, to read). Protocols with quality in the message (IEC 104, OPC UA) carry it per point (to verify in their specs: IEC 104 quality descriptor, OPC UA StatusCode).

### What modelling it would take (proposal, not decided)

| Piece | What | Notes |
| --- | --- | --- |
| Gateway process | A worker like the simulator (rule 3): Modbus client to 8 turbines below, a server for the SCADA above | "a small OEM SCADA" |
| Upward protocol | Modbus first (one server, a block per turbine, or a Unit ID per turbine); IEC 104 at stage 3; OPC UA at stage 7 | Block vs Unit ID: question 6 for a practitioner |
| Per-turbine status | A status register per turbine (link OK, last good poll age) and the turbine's heartbeat passed through | Without it, rule 2 breaks silently |
| SCADA side | One data source instead of eight; tags stay `WTGnn.ActivePower`, only the point mapping moves; a tag's quality also depends on the turbine's status point | Nothing above Acquisition changes: a test of ADR-0013 |
| Network | A gateway node in the Containerlab field between the turbine rings and the SCADA, two zones and a firewall (E4 variant) | ADR-0031 |
| Scenarios | A turbine behind the gateway dies (expected: only its tags `Bad`); the gateway dies (all `Bad`); the gateway freezes (all `Uncertain`) | `docs/lab/scenarios.md` |

**Decided 2026-12-22 (developer): a realistic gateway over OPC UA, in stage 0 — ADR-0034.** Earlier recommendation, kept for the record: not in stage 0. Direct polling stays and is recorded as a model simplification; the gateway is a candidate for stage 1 or for the step "the SCADA as a lab node" (ADR-0031).

## 4. How to verify

- Read the primary or near-primary texts behind the summaries: Cisco 1.2 OPC UA and firewall sections, the VestasOnline catalogue, the ETSU report.
- Once built: `field` fault on one turbine behind the gateway → only that turbine's tags `Bad` within the comm-loss time; `mbpoll` on the gateway shows its status register change.
- Wireshark on both sides of the gateway: turbine-side requests continue while the SCADA side sees the status change.

## 5. Open questions

- [ ] What protocol does a plant SCADA in Poland use toward the OEM park server, and is it read-only? Cisco's design says OPC UA, plant side as client; is that typical onshore in Poland? (`docs/questions-for-expert.md`, question 5)
- [ ] Block of registers per turbine or Unit ID per turbine behind a Modbus gateway (question 6).
- [ ] How the park server reports a lost turbine upward: a status point, quality, a sentinel?
- [ ] IEC 61400-25-4 mappings to IEC 104 and Modbus: what a "standard" point list looks like (paid; previews).
- [ ] IEC 104 quality descriptor and OPC UA StatusCode: read the spec sections before relying on them.
- [x] Does the plant SCADA also poll some devices directly, while turbines go through the park server? Yes in Cisco's design: PLCs and I/O outside the turbine supplier's network talk DNP3, Modbus or T104 to the wind farm operator SCADA (table 2).
