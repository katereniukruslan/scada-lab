# OPC UA: what we need for the turbine operator gateway

Status: Collecting · Date: 2026-12-22 · For ADR-0034

## 1. What it is and why

OPC UA is a client–server protocol where the server publishes an **address space**: a tree of nodes, each with a `NodeId`, and variables whose value comes as a **DataValue** — value, StatusCode, SourceTimestamp, ServerTimestamp. A client reads values, or subscribes and gets changes. In our plant (ADR-0034) the turbine operator's gateway is the server, the plant SCADA is the client [Cisco Wind Farm 1.3].

Web analogy: Modbus is a raw array of 16-bit words at fixed offsets (like reading a binary blob by offset). OPC UA is closer to a typed REST/GraphQL API with a schema you can browse, where every field comes wrapped in `{ value, status, sourceTime, serverTime }`, and subscriptions are like a WebSocket that pushes changes.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Address space / node / NodeId | — | The server's browsable model; a NodeId addresses one node. For us: the OPC UA form of a `Point` | No (a `Point` kind) |
| DataValue | — | Value + StatusCode + SourceTimestamp + ServerTimestamp [UA Part 4 7.11] | No |
| StatusCode | — | 32 bits; severity in bits 30:31: 00 Good, 01 Uncertain, 10 Bad, 11 reserved and treated as Bad; SubCode in 16:27 [UA Part 4 7.38] | No — maps onto `DataQuality` + `QualityReason` |
| SourceTimestamp | `SourceTimestamp` | Time "applied to a Variable value by the data source"; a server relaying another server's value passes it "without changes"; null if the source that applies it is not available [UA Part 4 7.11.3] | Yes (exists) |
| ServerTimestamp | ≈ `ReceivedTimestamp` | Time the server "received a Variable value or knew it to be accurate"; each server in a chain applies its own [UA Part 4 7.11.4] | Close to the existing term |
| Subscription / monitored item | — | Client asks the server to report changes of chosen nodes; the OPC UA form of report by exception (to read: Part 4 subscription services) | No |

## 3. How it appears in our project

### Quality: OPC UA vs our `TagValue` (ADR-0002)

The fit is close, with one important difference.

| Situation | OPC UA rule | Our rule (ADR-0002) |
| --- | --- | --- |
| Value fine | Good | `Good` |
| Link to the device failed, last value held | **Uncertain_NoCommunicationLastUsable**: "Communication to the data source has failed", value is the last good one, "uncertain whether this value is still current"; ServerTimestamp = last time the communication status was checked [UA Part 8 7.3, Table 62] | `Bad (CommFailure)`, last value kept |
| Link defined but not established, no last value | **Bad_NoCommunication** [UA Part 8 7.3, Table 61] | `Bad (CommFailure)` / `NoDataYet` |
| Any Bad severity | Value **must be NULL**: "in particular when Severity is BAD, it shall return a NULL value" [UA Part 4 7.11.5]; Part 8 maps a fieldbus "Bad_LastKnown" to Uncertain_NoCommunicationLastUsable for this reason [UA Part 8 7.3] | Last value kept with `Bad` |
| Device answers, value frozen | No exact code found. Uncertain_LastUsableValue: "Whatever was updating this value has stopped doing so", but "not used to indicate that a value is stale" [UA Part 8 7.3] | `Uncertain (DeviceStale)` |
| Device reports a failure | Bad_DeviceFailure / Bad_SensorFailure / Bad_OutOfService | (later, with turbine faults) |

**What this means:**

- OPC UA never sends "Bad + last value". The gateway has two honest options when a turbine stops answering: Uncertain_NoCommunicationLastUsable with the last value, or Bad_NoCommunication with null. The spec writes no rule for an aggregating server; this is our choice, to record in ADR-0034.
- The SCADA adapter translates, not copies: the anti-corruption layer maps OPC UA statuses onto `DataQuality` + `QualityReason`, and on a `Bad` with null keeps the previous value itself (rule 2). Proposal: Uncertain_NoCommunicationLastUsable and Bad_NoCommunication both become our `Bad (CommFailure)`, since ADR-0002 says comm loss is Bad. To decide with the adapter step.
- **Clients "shall" check severity before using a value** [UA Part 4 7.38.1]: the adapter must never pass a value without looking at its status.

### Timestamps across two hops

- Modbus gives no timestamp, so on the turbine side the gateway is the first to stamp the value. Whether the gateway should set SourceTimestamp to its poll time or leave it null ("if the source that applies the timestamp is not available, the source timestamp is set to null" [UA Part 4 7.11.3]) is open. Proposal: poll time as SourceTimestamp, since for the plant the gateway is the data source; to check against how the spec treats a server that reads a non-UA device.
- ServerTimestamp is the gateway's clock; our `ReceivedTimestamp` stays the SCADA's own receive time.

### Library for .NET (needs the developer's consent)

| Option | Licence | State | For us |
| --- | --- | --- | --- |
| OPC Foundation UA-.NETStandard [UA .NET Std] | **MIT since 2025-12-04** (commit #3388; checked in `LICENSE` and the 2.0.4 nuspec files). Before that: RCL / GPL 2.0 — the 2023 forum answer and the concept describe the old state | The reference stack, client and server; 2.0.4 stable | Most complete, permissive; dependencies MIT |
| LibUA [LibUA] | Apache-2.0 | Original last commit 2019; a fork exists | Permissive, but maintenance doubtful |
| JinianNet.OpcUaServer [JinianNet] | MIT | 0.0.4 | Too young to trust without a look |
| open62541 [open62541] | MPL-2.0 | Mature, C | Only through interop: not a C# learning path |
| node-opcua [node-opcua] | MIT | Mature, active | Node, not .NET. The gateway is the OEM's side, so it could be written in another language; the SCADA client would still need a .NET library |

The OPC Foundation row is checked in the primary files; the other rows come from search summaries.

### The SCADA's client (step 2, seen 2026-12-22 with stack 2.0.4)

Throwaway probe in the scratchpad, then the adapter (`scada/ScadaLab.Acquisition/OpcUa/`) against the gateway and a simulator:

- **Connecting to servers named at run time:** `AddClient` registers a cached session delegate for one fixed endpoint; for several servers `IManagedSessionFactory.ConnectAsync(ConfiguredEndpoint, ct)` (docs/DependencyInjection.md in [UA .NET Std]). The endpoint comes from GetEndpoints; `AddClient` registers no `IOpcUaDiscoveryService`, so the adapter creates `OpcUaDiscoveryService` itself. The gateway offers four endpoints: three SignAndEncrypt policies and None.
- **TranslateBrowsePathsToNodeIds** resolves `Turbines/WTG02/ActivePower` (names in the gateway's namespace, index looked up from its URI) to `ns=2;i=770553271`; a missing turbine gives `BadNoMatch`.
- **Gateway stopped:** for about 5 s the server kept answering, `ServerStatus/State` = 4 (SHUTDOWN) and `SecondsTillShutdown` counting 5 → 1, while the turbine variables stayed **Good with a frozen value** (the gateway's poller stops first). [UA Part 5 12.6] defines SHUTDOWN as "intended as an indication to Clients ... to orderly disconnect". Hence the adapter's link check reads the State, not CurrentTime (CurrentTime kept running).
- **Gateway down:** a Read waits until our own timeout (1 s); the stack logs a stack trace per reconnect attempt (set to `Critical` in the SCADA's logging).
- **Gateway back:** the first Read after the restart fails with `BadSessionIdInvalid`, then the `ManagedSession` has reconnected by itself; the numeric NodeId was the same.
- **.NET:** the Client package needs `Microsoft.Extensions.*` 11.0.1, which a .NET 10 host behind `PrivateAssets` cannot compile against (CS1705); the project moved to .NET 11 (ADR-0004). `Variant.Value` is obsolete in 2.0.4, use `AsBoxedObject()`.

### Tools for checks

- **Wireshark / tshark**: built-in OPC UA dissector on TCP 4840 [Wireshark OPC UA]; already in the dev container. With security mode None the payload is readable; with signing and encryption it is not (to verify).
- **A third-party client** (the role `mbpoll` plays for Modbus): UaExpert (GUI, freeware, to check licence and macOS) or a CLI client from one of the stacks above. To choose with the library.

### Not yet covered

- Security: security modes (None, Sign, SignAndEncrypt), application certificates, user authentication. Needed before the firewall step; for the first gateway step security mode None inside the lab, recorded as a simplification (the concept already lists protocol security as simplified).
- Subscriptions in detail (publishing interval, sampling interval, queue) — Part 4 services.
- How to model the turbines in the address space: plain folders `WTG01/ActivePower`, or IEC 61400-25 names (waits for the verified names, `wind-turbine` research). Step 1a (2026-12-22) uses plain folders `Objects/Turbines/WTG01/ActivePower`.
- NodeIds (seen 2026-12-22 with stack 2.0.4): the fluent builder takes no explicit NodeId; the default mode derives a numeric id from the browse path (`ns=2;i=3103041591`), stable across restarts; mode `String` writes an encoded path (`ns=2;s=v1:53:l:48:…`), not readable either (docs/NodeIdAssignment.md in [UA .NET Std]). Proposal for the SCADA adapter: configure browse paths and resolve them with the TranslateBrowsePathsToNodeIds service at connect — done in step 2, see "The SCADA's client".

## 4. How to verify

- After the gateway step: a third-party client reads `WTG03/ActivePower` with status Good and timestamps; stopping turbine WTG03 changes only its status (Uncertain_NoCommunicationLastUsable or Bad_NoCommunication, per the decision).
- `tshark -Y opcua` on port 4840: the Read or Publish response shows the DataValue with StatusCode and timestamps.
- Unit tests of the SCADA adapter: each OPC UA status maps to the expected `DataQuality` and `QualityReason`; a Bad with null keeps the previous value.

## 5. Open questions

- [x] Licence of UA-.NETStandard: MIT since 2025-12-04 (2.0.4 checked, with its dependencies).
- [x] Library: UA-.NETStandard 2.0.4, developer's consent 2026-12-22 — ADR-0034.
- [x] Gateway on lost turbine: Bad_NoCommunication with NULL, decided 2026-12-22 (ADR-0034). Still unverified: what real OEM gateways do.
- [x] SourceTimestamp from a Modbus device: the gateway's poll time (ADR-0034).
- Stack 2.0.4, seen 2026-12-22: the fluent `IValueUpdater` takes a typed value only; a nullable type throws `BadNotSupported` (FluentVariant.ToVariant), so a Bad with NULL is written to the variable directly, with the same recipe as the stack's ValueUpdater (`gateway/…/OpcUa/VariableWriter.cs`). A variable with a NULL value and status Good is read as `BadWaitingForInitialData` (BaseVariableState.cs at 2.0.4).
- [x] Frozen device behind the gateway: the gateway exposes the heartbeat as a variable and the SCADA decides, decided 2026-12-26 (ADR-0034). Still unverified: what real OEM gateways do.
- [x] Bad_WaitingForInitialData: read in Part 4 7.38.2; the SCADA treats it like a turbine lost behind the gateway, so a tag shows `Bad (DeviceUnreachable)` (ADR-0002 D8) until the gateway has read the turbine (step 2).
- [ ] Security mode for the lab and the third-party client choice.
