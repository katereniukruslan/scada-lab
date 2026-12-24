# System overview

How the parts talk to each other today, and what each sees when another fails. The reasons are in the ADRs, commands in `COMMANDS.md`.

## 1. The big picture

Profile `farm`: turbines → turbine operator gateway → plant SCADA → HMI.

```mermaid
flowchart LR
  subgraph TURB["Turbine network (OEM side)"]
    W1["WTG01 … WTG08<br/>simulators, one process each<br/>:5020–5027"]
  end
  subgraph GW["Turbine operator gateway"]
    GP["Modbus client, 1 s"] --> GA["OPC UA server :4840<br/>Turbines/WTGnn/ActivePower, WindSpeed"]
  end
  subgraph SC["Plant SCADA :5059"]
    AD["OPC UA adapter"] --> Q["Quality rules"] --> TS["TagStore<br/>sequence"] --> API["REST + SignalR"]
    TS <--> OP["Operations<br/>expected power"]
  end
  UI["HMI in the browser<br/>:4200 (dev proxy)"]
  W1 -- "Modbus TCP" --> GP
  GA -- "OPC UA" --> AD
  API -- "HTTP + WebSocket" --> UI
```

Profile `http` (default): the SCADA reads one turbine over Modbus directly. Only the configuration differs. This path also reads the turbine's heartbeat, which the gateway does not pass on yet.

**Beside the data path:** `scripts/sim` and the Lab service act on a simulator through its Unix socket (ADR-0032, ADR-0035); the `field` CLI breaks power and cables in Containerlab (ADR-0031). The SCADA knows none of them: it sees only the effect on the wire.

## 2. Protocols, hop by hop

| Hop | Protocol | Who asks | What is on the wire | Time of the value | Quality of the value |
| --- | --- | --- | --- | --- | --- |
| Turbine → gateway (or SCADA) | Modbus TCP | The reader, every 1 s | FC 03: power and wind as float32 in HR 0–3, heartbeat in HR 9 (`docs/modbus-map.md`) | None: the reader stamps it | None: an answer, an exception or silence |
| Gateway → SCADA | OPC UA binary | The SCADA, every 1 s | `Read` of `ServerStatus/State`, then one `Read` of all variables | SourceTimestamp: when the gateway polled | StatusCode |
| SCADA → browser, snapshot | HTTP, JSON | The browser, after every connection | `GET /api/v1/tags` | Both timestamps, UTC | `quality` + `reason` |
| SCADA → browser, live | SignalR | **The server**, only on change | `TagsChanged { topic, previous, sequence, changes }`; ping every 3 s | The same | The same |

Up to `TagStore` every hop is pull, from there on push. Consequences:

- The three one-second timers are not aligned, so a change reaches the screen after a fraction of a second to about 3 s.
- Ten browser tabs do not make ten polls: there is one poll loop per device.
- The gateway does not know that the SCADA exists, and nobody subscribes to a turbine.

## 3. One value, end to end

```mermaid
sequenceDiagram
  participant T as Turbine
  participant G as Gateway
  participant S as SCADA
  participant B as Browser
  G->>T: Modbus FC 03, HR 0, count 4
  T-->>G: 0x4561 0x0000 … (3600.0, ABCD)
  Note over G: ActivePower = 3600.0, Good, SourceTimestamp = now
  S->>G: Read State, Read all tags
  G-->>S: RUNNING, {3600.0, Good, time}
  Note over S: quality rules, value changed → sequence + 1
  S-->>B: TagsChanged {previous 40, sequence 56, changes}
  Note over B: previous ≤ mine < sequence → apply, a gap → new snapshot
```

## 4. Failures: what each part sees

| What happened | Gateway publishes | SCADA tag | HMI |
| --- | --- | --- | --- |
| Turbine silent, refused, link broken | `Bad_NoCommunication`, NULL | After 3 s `Bad (DeviceUnreachable)`, last value kept | Last value, unreliable |
| Turbine rejects the request | `Bad_DeviceFailure`, NULL | `Bad (SourceError)` at once | The same |
| Turbine controller frozen | `Good`: the heartbeat is not passed on | `Good`, **wrong**; read directly: `Uncertain (DeviceStale)` | Nothing in `farm` |
| Value NaN or infinity | `Good` + NaN | `Bad (InvalidValue)`, no value | "No data" |
| Gateway has not polled yet | `Bad_WaitingForInitialData` | `Bad (DeviceUnreachable)` | "No data" |
| Gateway shutting down | `Good` with frozen values for ~5 s, State = SHUTDOWN | The state counts as a lost link | As below |
| Gateway gone | — | After 3 s all its tags `Bad (CommFailure)` | One line: "TurbineGateway: no answer. 8 turbines affected." |
| A bug in the gateway | `Bad_InternalError`, NULL | `Bad (SourceError)`, the code in the log | Last value, unreliable |
| A bug in the SCADA while reading a tag | — | `Bad (InternalError)` at once, polling goes on | Last value, unreliable |
| SCADA gone or hung | — | — | Within 10 s the header says so; the last values stay, marked. It connects again when the network returns, the tab is shown or the page is reloaded |

## 5. What it takes to replace a part

The processes share nothing but the network: no database, no common code.

| Part | What must stay the same | What changes |
| --- | --- | --- |
| A turbine | Modbus TCP, float32 in two registers | Configuration: addresses, Unit ID, word order |
| The gateway | OPC UA with `ServerStatus`, numeric variables | Configuration: endpoint, namespace, browse paths. Two catches: our client accepts only security mode None, and only `Bad_NoCommunication` reads as a lost turbine |
| A protocol in the SCADA | The port `IDeviceReader` | A folder in Acquisition. Not for protocols that report by themselves: the port is built around a poll (ADR-0038, step 4) |
| A protocol in the gateway | The port `ITurbineReader` | A folder in the gateway |
| The HMI | The OpenAPI documents and the hub changelog | Everything on the client |

Coupled anyway: **the turbine id is repeated** in the farm list, the gateway settings, the SCADA tags and the station layout, and only the last two are compared at start. **The HMI reads the device from the tag name**, the part before the dot. **Time is trusted, not synchronised.**

## 6. What is our assumption

Plausible, not confirmed for real plants. Facts with their sources are in `docs/research/`.

| Assumption | How to confirm |
| --- | --- |
| Word order ABCD, one Modbus server per turbine, Unit ID 1 | Vendor register maps, a practitioner |
| The gateway polls turbines over Modbus once a second | OEM documentation: many use their own protocols |
| A silent turbine is `Bad_NoCommunication`, an exception `Bad_DeviceFailure` | A capture from a real gateway |
| The SCADA reads with `Read` every second | Real systems usually subscribe |
| Lost after 3 s, frozen after 3 equal heartbeats | A practitioner |
| Security mode None, any certificate trusted | Must change before the field step (ADR-0034) |

Still to research: `docs/open-questions.md`, `docs/questions-for-expert.md`.
