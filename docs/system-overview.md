# System overview: the whole chain, its protocols, and what we do not know yet

How the parts of the lab talk to each other today (2026-12-22, stage 0 with the turbine gateway, ADR-0034), drawn end to end. Each section says what is **implemented**, what is **our assumption**, and what is **still to research**. Decisions live in the ADRs; this page only connects them.

Run it: `scripts/dev.sh` (one turbine) or `scripts/dev.sh farm` (the farm through the gateway), see `COMMANDS.md`.

## 1. The big picture

Two launch profiles of the same SCADA. The SCADA does not know which one it is in: only its configuration differs (architecture rule 4).

### Profile `farm`: turbines → turbine operator gateway → plant SCADA → HMI

```mermaid
flowchart LR
  subgraph TURB["Turbine network (OEM side)"]
    direction TB
    W1["WTG01 simulator<br/>Modbus TCP server :5020"]
    W2["WTG02 simulator<br/>:5021"]
    WN["… WTG08<br/>:5027"]
  end

  subgraph GW["Turbine operator gateway (OEM product)<br/>gateway/ScadaLab.TurbineGateway"]
    GP["TurbinePoller<br/>Modbus TCP client, 1 s"]
    GA["OPC UA server :4840<br/>Objects/Turbines/WTGnn/ActivePower, WindSpeed"]
    GP --> GA
  end

  subgraph SC["Plant SCADA<br/>scada/ScadaLab.Scada + Acquisition"]
    AD["OPC UA adapter<br/>Read 1 s + ServerStatus/State"]
    Q["Quality rules<br/>(ADR-0002)"]
    TS["TagStore<br/>sequence"]
    API["REST /api/v1/tags<br/>SignalR /hubs/telemetry"]
    AD --> Q --> TS --> API
  end

  subgraph WEB["HMI (browser)<br/>frontend/apps/hmi"]
    UI["Overview tiles, tag table"]
  end

  W1 & W2 & WN -- "Modbus TCP<br/>FC 03, HR 0–3: 2 × float32" --> GP
  GA -- "OPC UA binary<br/>opc.tcp, security None" --> AD
  API -- "HTTP + WebSocket<br/>(dev proxy :4200 → :5059)" --> UI
```

### Profile `http` (default): one turbine read directly

```mermaid
flowchart LR
  S["WTG01 simulator<br/>Modbus TCP :5020"] -- "Modbus TCP<br/>FC 03: HR 0–3 power and wind, HR 9 heartbeat" --> M["Modbus adapter<br/>(SCADA Acquisition)"]
  M --> Q["Quality rules"] --> T["TagStore"] --> A["REST + SignalR :5059"] --> B["HMI :4200"]
```

The difference matters for quality: the direct path reads the **heartbeat** (HR 9), so a frozen controller becomes `Uncertain (DeviceStale)`. The gateway path does not pass the heartbeat on yet (step 1c), so `scripts/sim freeze` is invisible through the gateway.

### Side channels (not part of the data path)

```mermaid
flowchart LR
  CLI["scripts/sim<br/>(ls, status, freeze, watch)"] -- "HTTP over a Unix socket<br/>/tmp/scadalab-sim/&lt;id&gt;.sock (ADR-0032)" --> SIM["each simulator process"]
  FIELD["field CLI in the plant machine<br/>(Containerlab, ADR-0031)"] -- "power and cable faults<br/>on turbine nodes and switches" --> NET["field network: rings, switches"]
```

The SCADA never uses these: a fault is caused on the plant side and the SCADA only sees its effect on the wire, like a real one (architecture rule 3).

## 2. Protocols, hop by hop

| Hop | Protocol | Who is client / server | Pull or push | Port | What is on the wire | Time on the value | Quality on the value |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Turbine → gateway (or → SCADA in `http`) | Modbus TCP (ADR-0003, FluentModbus) | Gateway/SCADA client, turbine server | Pull, every 1 s | 5020–5027 (502 in a container) | FC 03 Read Holding Registers; power and wind speed float32 in HR 0–1 and 2–3, one request, word order ABCD (ADR-0001, `docs/modbus-map.md`); heartbeat uint16 in HR 9 | **None** — Modbus carries no time; the reader stamps the response time (ADR-0002 D3) | **None** — an answer, an exception (01, 02) or silence |
| Gateway → SCADA | OPC UA binary over TCP (UA-.NETStandard 2.0.4, ADR-0034) | SCADA client, gateway server | Pull: Read service every 1 s (subscriptions later) | 4840 | Session; `TranslateBrowsePathsToNodeIds` once, then `Read` of `ServerStatus/State` and of each variable | DataValue SourceTimestamp = gateway's poll time; ServerTimestamp = gateway's clock [UA Part 4 7.11] | StatusCode: `Good`, `Bad_NoCommunication`, `Bad_WaitingForInitialData`, `Bad_DeviceFailure` [UA Part 8 7.3] |
| SCADA → browser (snapshot) | HTTP REST, JSON (ADR-0015, OpenAPI 3.1) | Browser client | Pull, on start and after a reconnect | 5059 (dev proxy on 4200) | `GET /api/v1/tags` → `{ sequence, tags[] }` | `sourceTimestamp`, `receivedTimestamp`, UTC | `quality` Good/Uncertain/Bad + `reason` |
| SCADA → browser (live) | SignalR JSON over WebSocket (ADR-0006) | Browser client, hub server | **Push**, only on change (report by exception) | same | `TagsChanged { topic, previous, sequence, changes }`; keep-alive ping every 3 s, silent client dropped after 10 s (ADR-0025) | same | same |

## 3. One value, end to end (profile `farm`)

```mermaid
sequenceDiagram
  autonumber
  participant T as Turbine sim (WTG02)
  participant G as Gateway
  participant S as SCADA adapter
  participant R as Quality rules + TagStore
  participant H as SignalR hub
  participant B as Browser (HMI)

  Note over T: every 1 s: wind → power, writes HR 0–3, HR 9 += 1
  G->>T: Modbus FC 03, HR 0, count 4
  T-->>G: 0x4561 0x0000 (3600.0, ABCD)
  Note over G: Variable ActivePower = 3600.0, Good, SourceTimestamp = now
  S->>G: Read Server/ServerStatus/State
  G-->>S: 0 (RUNNING) → link alive
  S->>G: one Read of all tags (WTG02 ActivePower, …)
  G-->>S: DataValue {3600.0, Good, SourceTimestamp}
  S->>R: ReadOutcome.Read(3600.0, SourceTimestamp)
  Note over R: Good, value changed? → sequence += 1
  R->>H: TagsChanged {previous: 26, sequence: 42, changes}
  H-->>B: WebSocket frame
  Note over B: apply if sequence > snapshot.sequence → tile updates
```

The three clocks are not synchronised by anything we built: the turbine has none on the wire, the gateway stamps SourceTimestamp, the SCADA stamps receivedTimestamp. In the lab they are one machine, so they agree; at a real plant they would not without time sync (see section 9).

## 4. Failures: what each part sees

### A turbine stops answering

```mermaid
sequenceDiagram
  participant T as WTG03
  participant G as Gateway
  participant S as SCADA
  participant B as Browser
  T--xG: no answer within 1 s (or connection refused)
  Note over G: WTG03: no answer → Bad_NoCommunication, value NULL
  S->>G: one Read of all tags, WTG03 among them
  G-->>S: Bad_NoCommunication
  Note over S: DeviceUnreachable — keeps Good for up to CommLossAfter = 3 s (one lost reply is not a lost link)
  Note over S: after 3 s: Bad (DeviceUnreachable), last value and its timestamps kept — never 0 (rule 2)
  S-->>B: TagsChanged → tile shows the last value marked unreliable
```

### The gateway stops (seen live 2026-12-22)

```mermaid
sequenceDiagram
  participant G as Gateway
  participant S as SCADA
  Note over G: Ctrl+C: poller stops first, OPC UA server keeps answering ~5 s
  S->>G: Read ServerStatus/State
  G-->>S: 4 (SHUTDOWN), SecondsTillShutdown 5…1
  Note over S: link down (server state 4) — even though variables still say Good with frozen values
  G--xS: process gone: Read times out after 1 s
  Note over S: after CommLossAfter: all 8 tags Bad (CommFailure)
  Note over S: HMI: one line, "TurbineGateway: no answer. 8 turbines affected." (ADR-0002, D9)
  Note over G: restart
  S->>G: Read fails once (BadSessionIdInvalid), session reconnects by itself
  Note over S: NodeIds resolved again → link up → Good
```

### The SCADA stops

The browser's SignalR misses pings; after 10 s the header shows the server as lost (ADR-0025), the last values stay on screen marked as such, and the client waits for the network to come back, the page to be shown again or a reload; then it connects and takes a new snapshot. No retries for now (`docs/open-questions.md`).

### Quality translated at every hop

| What happened in the field | Modbus reader sees | Gateway publishes | SCADA tag | HMI |
| --- | --- | --- | --- | --- |
| Turbine answers | registers | `Good` + value + SourceTimestamp | `Good` | value |
| Turbine silent, refused, connection broken | no answer | `Bad_NoCommunication`, NULL | after 3 s `Bad (DeviceUnreachable)`, last value | last value, unreliable |
| Turbine rejects the request (exception) | exception response | `Bad_DeviceFailure`, NULL | `Bad (SourceError)` at once | last value, unreliable |
| Gateway has not polled yet | — | `Bad_WaitingForInitialData` | like a lost turbine: `Bad (DeviceUnreachable)` | "no data" |
| Gateway shutting down | — | variables `Good` but frozen; `State` = SHUTDOWN | link down → after 3 s `Bad (CommFailure)` | unreliable |
| Turbine controller frozen (heartbeat stuck) | same registers again | `Good` (heartbeat not passed on) | `Good` — **wrong** in `farm`; `Uncertain (DeviceStale)` in `http` | — (step 1c) |
| Value NaN or infinity | registers | `Good` + NaN | `Bad (InvalidValue)` | "no data" |
| Nothing: a bug in the SCADA while reading a tag | — | — | `Bad (InternalError)` at once, polling goes on (ADR-0002, D7) | last value, unreliable |
| Nothing: a bug in the gateway while polling | — | `Bad_InternalError`, NULL | `Bad (SourceError)` at once, the real code in the log | last value, unreliable |

## 5. Inside the SCADA

```mermaid
flowchart TB
  subgraph HOST["ScadaLab.Scada (host): wires modules, REST, SignalR, OpenAPI"]
  end
  subgraph ACQ["ScadaLab.Acquisition (module, internal by default — ADR-0013)"]
    CFG["Configuration/<br/>Acquisition section + validator"]
    MB["Modbus/<br/>adapter: connection, decoding"]
    OU["OpcUa/<br/>adapter: sessions, browse paths, status mapping"]
    POL["Polling/<br/>IDeviceReader port, PollingWorker, DevicePoller, TagStore"]
    QL["Quality/<br/>QualityRules, HeartbeatState, ReadOutcome"]
    APIF["Api/<br/>TelemetryApi (REST), TelemetryHub, TelemetryBroadcaster"]
    ROOT["TagValue, DataQuality, QualityReason, ITagValues<br/>(public contract)"]
  end
  HOST --> ACQ
  CFG --> MB & OU
  MB --> POL
  OU --> POL
  POL --> QL
  APIF --> ROOT
  POL --> ROOT
```

- **Ports and adapters:** polling knows a device only as `IDeviceReader` (name, tags, heartbeat, read). Modbus and OPC UA implement it; IEC 104 will. Only `Modbus/` sees FluentModbus, only `OpcUa/` sees the OPC UA stack — checked by `ArchitectureTests`.
- **One poll loop per device** (a device = a Modbus turbine or a whole OPC UA server), whatever the number of browsers (rule 5).
- **Report by exception:** `TagStore` raises `sequence` only when value, quality or reason changes; `TelemetryBroadcaster` pushes exactly those changes.

## 6. Inside the HMI

```mermaid
sequenceDiagram
  participant SR as core/channels (SignalR)
  participant SY as domain/telemetry state (sync)
  participant API as libs/api (generated REST)
  participant ST as TelemetryStore (signals)
  participant V as feature/overview, feature/tags
  SR->>SY: connected, Subscribe(all) confirmed, TagsChanged deltas start arriving → buffered
  SY->>API: GET /api/v1/tags
  API-->>SY: snapshot {sequence: 40, tags}
  SY->>ST: load snapshot, then apply buffered deltas with sequence > 40
  SR->>SY: TagsChanged {previous: 40, sequence: 56}
  SY->>ST: apply (in order, a gap or a malformed message → new snapshot)
  ST-->>V: signals → tiles and table re-render
```

Like a general interrogation in IEC 104: a full picture first, then only the changes (ADR-0006). The layers and import rules are in ADR-0014, ADR-0020, ADR-0021; the kit in ADR-0033.

## 7. Who asks, who pushes

Up to the SCADA's `TagStore` every hop is **pull**: the client asks once a second. From `TagStore` on it is **push**, and only on change (report by exception). The SCADA is where the one turns into the other.

### Who listens, who connects

The process that listens on a port is the server; the one that connects is the client, and the client starts every request — except over WebSocket, where the server may send by itself once connected.

| Listens (server) | Port | Connects (client) | Who starts each message |
| --- | --- | --- | --- |
| Turbine simulator WTGnn | 5020–5027 | Gateway (in `http`: the SCADA) | Client: "FC 03, give me HR 0–3" |
| Gateway | 4840 | SCADA | Client: "Read this variable" |
| SCADA | 5059 | Browser (through the dev proxy on 4200) | REST: the browser. SignalR: **the server**, after the browser connected |

Nobody subscribes to a turbine: it only answers. The gateway does not know the SCADA exists; the SCADA does not know how many browsers are open.

```mermaid
flowchart TB
  T["Turbine<br/>own timer 1 s → writes its registers"]
  G["Gateway<br/>TurbinePoller timer 1 s → writes the OPC UA variable"]
  S["SCADA<br/>DevicePoller timer 1 s → QualityRules → TagStore.Set"]
  C["TagStore: changed?<br/>yes → sequence + 1 → one Channel per subscriber"]
  BR["TelemetryBroadcaster<br/>await foreach Changes() → hub"]
  B["Browser<br/>SignalR → telemetry-sync → TelemetryStore (signals) → computed → tiles"]
  G -- "pull 1 s: Modbus FC 03" --> T
  S -- "pull 1 s: OPC UA Read State + 8 variables" --> G
  S --> C --> BR
  BR -- "push on change: TagsChanged over WebSocket" --> B
  B -- "pull on (re)connect: GET /api/v1/tags (snapshot)" --> S
```

| Step | Mechanism | Angular / TypeScript analogy |
| --- | --- | --- |
| Turbine computes | Own `PeriodicTimer`; the result sits in registers until someone reads them | A service that updates a field every second |
| Gateway reads a turbine | Modbus request/response every second | `interval(1000).pipe(switchMap(() => http.get(…)))` |
| SCADA reads the gateway | OPC UA `Read` every second; NodeIds resolved once by browse path | The same polling; an OPC UA **subscription** (later) would be like switching to a WebSocket |
| `TagStore` → broadcaster | `Channel<TagChange>` per subscriber, read as `IAsyncEnumerable` with `await foreach` | A `Subject` per subscriber, consumed like `for await` over an `Observable` |
| Hub → browser | `Clients.Group(topic).TagsChanged(…)` over WebSocket | A server-sent stream you `subscribe` to |
| Browser state | Snapshot + buffered deltas, applied if `sequence` is newer; a gap → new snapshot (ADR-0006) | NgRx-like reducer (`telemetry-sync`) feeding signals; components read signals, no manual subscriptions |

Consequences:

- **The timers are independent.** Three 1-second loops are not aligned, so a change in the turbine reaches the screen after a fraction of a second to about 3 s. In the live run `sourceTimestamp` (gateway poll) was about 0.3 s before `receivedTimestamp` (SCADA read).
- **Ten browser tabs do not make ten polls** (rule 5): one poll in the SCADA, browsers only listen.
- **Each part notices a lost link its own way:** the gateway by a turbine's timeout, the SCADA by the gateway's `State` or a Read timeout, the browser by missing SignalR pings.

## 8. How independent the parts are, and what it takes to replace one

The processes share **nothing but the network**: no shared database, no shared code (the gateway, the simulator and the SCADA do not reference each other's projects). Each boundary is a contract that a replacement must keep.

```mermaid
flowchart LR
  SIM["Simulator"] -- "contract: Modbus map<br/>docs/modbus-map.md" --> GW["Gateway"]
  GW -- "contract: OPC UA namespace URI<br/>+ browse paths + status codes" --> ACQ["SCADA: adapter"]
  ACQ -- "contract: IDeviceReader<br/>(in-process port)" --> POLL["SCADA: polling + quality"]
  POLL -- "contract: TagValue, ITagValues<br/>(module's public API)" --> API["SCADA: REST + hub"]
  API -- "contract: OpenAPI document +<br/>hub changelog (ADR-0018)" --> HMI["HMI"]
```

| Part | Replace it with | What must stay the same | What changes | Effort |
| --- | --- | --- | --- | --- |
| Turbine simulator | A real turbine controller or any Modbus TCP server | Speaks Modbus TCP | Register addresses, Unit ID, word order: configuration of the gateway (`Gateway:Modbus:Registers`) or of the SCADA (`Acquisition:Modbus`) | **Easy** — configuration only, if the value is a float32 in two registers |
| Turbine gateway | A real OEM gateway or another OPC UA server | OPC UA with `ServerStatus` (mandatory in every server), numeric Double variables | `EndpointUrl`, `NamespaceUri`, `BrowsePath` per tag in `appsettings.Farm.json` | **Easy in configuration, two catches:** our client accepts only an endpoint with security mode None (a real server may not offer one), and only `Bad_NoCommunication` is shown as a lost turbine; a gateway that says it differently gives `SourceError` |
| A protocol in the SCADA | A new adapter (IEC 104 in stage 3) | Implement `IDeviceReader`; translate the protocol's answers into `ReadOutcome` | A new folder in Acquisition, its options, a registration line | **Easy for polled protocols** (Modbus and OPC UA were added this way, nothing above changed). **Not yet for pushed ones** (IEC 104 spontaneous data, OPC UA subscriptions): the port is built around a poll period — open question, ADR needed |
| A turbine protocol in the gateway | A new adapter next to `Modbus/` | Implement `ITurbineReader`; translate the answers into `TurbineReading` | A new folder in the gateway, a `Gateway:<Protocol>` subsection, its ids in `GatewayOptions.TurbineIds`, a registration line | **Easy for polled protocols**; the SCADA notices nothing. Not for pushed ones, as above |
| Quality rules | Other thresholds or rules | `ReadOutcome` in, `TagValue` out | `Acquisition:Quality` options, or the pure function | **Easy**, fully unit-tested |
| SCADA host | Another host, or the same module in Docker | `AddAcquisition(configuration)` | Nothing in the module | **Easy** — the module is internal behind one entry point (ADR-0013) |
| REST + hub | Another delivery (e.g. gRPC, MQTT) | Read `ITagValues` (snapshot + `Changes()`) | A new adapter next to `Api/` | **Medium** — the backend side is easy; every client must follow the new contract |
| HMI | Another frontend, or a second one | The OpenAPI document and the hub messages | Everything on the client | **Medium** — the REST client is generated; the hub parser is written by hand from the changelog |
| SignalR inside the HMI | Another transport | `TelemetryStream` behind an `InjectionToken` | One implementation in `core/channels`; tests already use a fake | **Easy** |

Where the parts are coupled anyway:

- **Names are a convention, repeated in three places.** The turbine id (`WTG03`) appears in the farm list (`simulator/farms/demo-8.yaml`), in the gateway's `Gateway:Modbus:Turbines` and in the SCADA's tag names and browse paths (`appsettings.Farm.json`). Nothing checks that they agree: a typo shows up only as `browse path not found` in the SCADA log. A single source of truth (a generated configuration, or the plant layout of stage 1) is not built yet.
- **The HMI reads meaning from tag names.** Overview groups tags by the part before the dot (`WTG03.ActivePower` → device `WTG03`). Another naming scheme (e.g. IEC 61400-25) changes the frontend too, although the turbines themselves now come from `GET /api/v1/station-layout` (ADR-0039; the frontend does not read it yet).
- **Ports are in configuration on both sides**: farm list, gateway turbines, SCADA endpoint. In Docker they become service names on internal networks (week 4).
- **Time is trusted, not synchronised**: the SCADA keeps the gateway's SourceTimestamp as it comes (section 9).
- **Quality meanings travel across two vocabularies**: OPC UA status codes in the gateway, `QualityReason` in the SCADA. The mapping lives in one place (`OpcUa/OpcUaStatus.cs`, unit-tested), but each new code the gateway may send needs a decision there.

## 9. What we know, what we assume, what to research

**Verified** means a primary source was read or our own experiment showed it. **Assumption** means a lab decision that is plausible but not confirmed for real plants. Each open item names how to check it; the unresolved ones are also in `docs/open-questions.md` and `docs/questions-for-expert.md`.

### Verified

| Fact | Source |
| --- | --- |
| Modbus FC 03, exceptions 01/02, 0-based addresses vs 4xxxx references | [APP] in `docs/research/modbus/`, ADR-0001, S-01/S-04 |
| Modbus defines byte order inside a register only; word order of a 32-bit value is not standardised | Modbus spec, ADR-0001 |
| In the one wind farm design read in full, the plant SCADA reads an OPC UA gateway that translates turbine Modbus, not each controller; whether that is typical, especially in Poland, is open (practitioner #5) | [Cisco Wind Farm 1.3], `docs/research/wind-park-gateway/`, ADR-0034 |
| OPC UA DataValue: Bad value is NULL; SourceTimestamp vs ServerTimestamp; severity bits | [UA Part 4 7.11], [UA Part 4 7.38] |
| `Bad_NoCommunication`, `Bad_DeviceFailure`, `Bad_WaitingForInitialData` meanings | [UA Part 8 7.3], [UA Part 4 7.38] |
| ServerState values; SHUTDOWN tells clients to disconnect | [UA Part 5 12.6]; our experiment 2026-12-22 |
| The gateway keeps answering Good with frozen values while shutting down | Our experiment 2026-12-22 (`docs/research/opc-ua/notes.md`) |
| UA-.NETStandard is MIT since 2025-12-04 | Repository `LICENSE`, nuspec 2.0.4 |
| SignalR keep-alive and timeout rule (timeout ≥ 2 × the other side's ping) | Microsoft Learn, ADR-0025 |

### Our assumptions (lab decisions)

| Assumption | Where decided | How to confirm |
| --- | --- | --- |
| Float32 word order ABCD in the simulator | ADR-0001 | Real turbine/meter register maps; practitioner (questions-for-expert #2) |
| One Modbus server per turbine with its own port, Unit ID 1 | ADR-0029, S-06 | Practitioner #6; vendor manuals |
| The gateway polls each turbine over Modbus once a second | ADR-0034 | OEM gateway documentation; practitioner #5 (many OEMs use their own protocols, OPC or IEC 61400-25) |
| Gateway: silent turbine → `Bad_NoCommunication` + NULL; exception → `Bad_DeviceFailure` | ADR-0034 deviations | What real OEM gateways send: vendor docs, a capture from a real gateway |
| Gateway SourceTimestamp = its own poll time | ADR-0034 deviations | Same |
| CommLossAfter 3 s, heartbeat stale after 3 repeats | ADR-0002 | Practitioner #7 |
| SCADA reads the gateway with Read every second | ADR-0034 step 2 | Real SCADA usually subscribe — Part 4 Subscription services, vendor docs |
| OPC UA security mode None, any certificate trusted | concept "Simplifications" | Must change before the field step: IEC 62443 zones, certificate trust lists |
| Tag names `WTGnn.ActivePower`, address space `Turbines/WTGnn/ActivePower` | step 1a | IEC 61400-25 information model (needs the verified names, `docs/research/wind-turbine/`) |

### To research

| Question | Why it matters | How |
| --- | --- | --- |
| Frozen turbine controller behind the gateway: which status, or does the gateway expose the heartbeat? | Today the SCADA shows `Good` for a hung turbine in `farm` | OPC 10000-8 Uncertain codes; vendor gateway docs; decide in step 1c |
| Subscriptions instead of Read: publishing and sampling intervals, queue, keep-alive | Load and latency at 100 turbines; how real SCADA do it | OPC 10000-4 Subscription and MonitoredItem services; try in step 2b+ |
| `maxAge` in Read: does a server read the device or its cache? | Freshness of what the SCADA receives | OPC 10000-4, Read service |
| Uncertain codes from a gateway | Today they show as `Bad (SourceError)`, although the value may be usable | Decide with the frozen heartbeat, step 1c |
| Time sync across hops (NTP / PTP), clock skew between gateway and SCADA | SourceTimestamp comes from another machine's clock | IEC 61850 / IEC 104 time practice, PSE requirements; in the field: give the gateway node its own clock |
| IEC 61400-25 for turbine data | The standard model for wind turbines; would replace our folder names | Standard summaries, vendor implementations |
| What the plant SCADA sends upward to PSE / the DSO (IEC 104? ICCP/TASE.2?) and which signals | Stage 3 (IEC 104) and the grid side | NC RfG, IRiESP, practitioner #1 |
| Network zones between turbine network, gateway and SCADA; firewall rules; remote access | The field step of ADR-0034 | IEC 62443, `docs/research/ics-security/`, practitioner #3 |
| OPC UA security in practice: modes, certificate management, user authentication | Leaving security mode None | OPC 10000-2 (security model), 10000-4 security services, UA-.NETStandard docs |
| "Telecontrol unavailable" as a status apart from value quality | Stages 2–3 | Practitioner #4, `docs/research/ics-security/` |
| A real Modbus capture dissected frame by frame | Stage 0 plan item still open | Wireshark on `docs/research/modbus/captures/` |

## 10. What is not built yet

- `docker compose up` with networks `field` (internal) and `app`, nginx serving the HMI (week 4, ADR-0005).
- The gateway and the SCADA as nodes of the Containerlab field, two zones and a firewall between them (ADR-0034, ADR-0031).
- CI, the integration test SCADA ↔ gateway ↔ simulator (step 2b).
- Commands (stage 2), history (stage 1), alarms, IEC 104 (stage 3).
