# Ubiquitous language

The project follows Domain-Driven Design: every concept has one name in conversation, documentation, the interface and code. The terms below come from the power industry and automation; where the industry uses a word ambiguously, we fix our own meaning.

## Bounded contexts

The project is split into five bounded contexts. Inside each, a word has one meaning; at the boundaries data is translated explicitly.

```mermaid
flowchart LR
  ST["Station<br/>model of the power facility, field devices"]
  AQ["Acquisition<br/>protocol adapters = ACL"]
  OP["Operations<br/>alarms, commands, diagram"]
  HI["History<br/>archive, trends, reports"]
  LB["Lab<br/>inspectors, scenarios, faults"]
  ST -- "protocols (Modbus, IEC 104)" --> AQ
  AQ -- "TagValue (published language)" --> OP
  AQ -- "TagValue" --> HI
  OP -- "commands" --> AQ
  LB -. "reads frames and history" .-> AQ
  LB -. "injects faults" .-> ST
```

Acquisition passes tag values to Operations and History and accepts commands back from Operations. The Lab changes nothing in the product: it reads frames and history and injects faults only into the Station.

## Glossary by context

Every term lives in one context. The term is used in the interface and documentation, the code name in code.

### Station

The physical model of the power facility and the field devices. Answers the question "what is happening at the plant".

| Term | In code | Definition |
| --- | --- | --- |
| Power facility | `PowerFacility` | The renewable plant together with its substation; the root of the model |
| Wind turbine (WTG) | `WindTurbine` | A generating unit of the wind farm with a rated power and an operating mode |
| Wind turbine type | `WindTurbineType` | What turbines of one model share, from the manufacturer: rated power, cut-in and cut-out wind speed. Not alarm limits |
| Power curve | `PowerCurve` | Active power of a turbine as a function of hub-height wind speed: zero below cut-in speed, growing up to rated power at rated speed, zero again from cut-out speed (protective stop) |
| Bay | `Bay` | A part of the diagram connected to a busbar through its own breaker: a line, a transformer, a wind farm feeder |
| Busbar | `Busbar` | A node of the diagram at one voltage level, to which bays are connected |
| Switching device | `SwitchingDevice` | A device that closes and opens a circuit; common to breakers and disconnectors |
| Circuit breaker | `CircuitBreaker` | A switching device able to interrupt load and short-circuit current |
| Disconnector | `Disconnector` | A switching device for a visible isolation gap; must not be opened under load |
| Switch position | `SwitchPosition` | Closed, open, intermediate or faulty position |
| Turbine mode | `TurbineMode` | Running, waiting for wind, fault, maintenance |
| Protection function | `ProtectionFunction` | A protection relay function that trips the breaker when a quantity exceeds its setting |
| Field device | `FieldDevice` | A data source at the plant: turbine controller, meter, protection relay |
| Feeder | `Feeder` | The cable from the busbar of the substation to a group of turbines. Not "string", which in code reads as text; the turbines are connected one after another |
| Plant structure | `PlantStructure` | What the SCADA has been told about the plant: substation, voltage levels, transformers, feeders, turbines. Names after the CIM (IEC 61970). Configuration, not a measurement. Not "layout": it has no coordinates (ADR-0039) |
| Injected fault | `InjectedFault` | A fault added by the Lab: short circuit, lost communication, stuck sensor |

### Acquisition

Translates protocols into one tag model. The only context that knows about protocols.

| Term | In code | Definition |
| --- | --- | --- |
| Data source | `DataSource` | A connection to one device, or to a gateway with several devices behind it, over one protocol: address, port, parameters. Its name is the `source` of its tags |
| Protocol adapter | `ProtocolAdapter` | A component that speaks a protocol and translates its messages into tag values (anti-corruption layer) |
| Point | `Point` | The address of a quantity inside a protocol: a Modbus register, an information object address (IOA) in IEC 104, an OPC UA node |
| Tag | `Tag` | A named product quantity with a unit, e.g. `WTG01.ActivePower`; independent of the protocol |
| Point binding | `PointBinding` | The link from a tag to a point: which address, data type, byte order, scaling |
| Tag value | `TagValue` | A value together with its quality, source time and received time |
| Data quality | `DataQuality` | Reliability of a value: Good, Uncertain, Bad |
| Source timestamp | `SourceTimestamp` | When the device measured the quantity |
| Received timestamp | `ReceivedTimestamp` | When the server received the value |
| Measured point (telemetry) | `MeasuredPoint` | A point with an analogue quantity: power, current, temperature |
| Status point (telesignal) | `StatusPoint` | A point with a discrete state: switch position, protection operation |
| Command point (telecontrol) | `CommandPoint` | A point through which a command is sent to the device |
| Poll | `Poll` | A periodic request for values from a device (how Modbus works) |
| Spontaneous transmission | `SpontaneousTransmission` | The device reports a change on its own (how IEC 104 works) |
| General interrogation | `GeneralInterrogation` | A request for all current values after connecting |
| Heartbeat | `Heartbeat` | A value the device changes constantly to show it has not frozen |

### Operations

The operator's work: monitoring, commands, alarms. Knows nothing about protocols, works only with tags.

| Term | In code | Definition |
| --- | --- | --- |
| Command | `Command` | An operator's request to change a switch position or a mode (telecontrol at the acquisition level) |
| Setpoint | `Setpoint` | A target value of a quantity, e.g. a power limit of 15 MW |
| Calculated tag | `ICalculatedTags` | A tag the server calculates from other tags instead of reading it from a device; its quality is the worst of its inputs (ADR-0040) |
| Expected power | `ExpectedPower` | The power a turbine should give at the current wind, by the power curve of its type |
| Over power | `OverPower` | Power above the rated power of the turbine (warning) or above the maximum of its type (critical) |
| Select before operate | `SelectBeforeOperate` | Two-step command execution: first select the device, then execute |
| Interlock | `Interlock` | A rule that forbids a dangerous command, e.g. opening a disconnector under load |
| Alarm | `Alarm` | An abnormal state that needs the attention of the operator |
| Acknowledgement | `Acknowledgement` | The operator's confirmation that the alarm has been seen |
| Alarm priority | `AlarmPriority` | The importance of an alarm: sets the order and the way it is displayed |
| Event record | `EventRecord` | Something that happened at the plant, timestamped to the millisecond (SOE) |
| Operator | `Operator` | A user who monitors and executes commands |
| Role | `Role` | A set of permissions: viewer, operator, engineer |
| Permission | `Permission` | The right to do one kind of thing, e.g. `alarms.acknowledge`. Endpoints ask for a permission, never for a role (ADR-0044) |
| Area of responsibility | `AreaOfResponsibility` | The part of the plant (devices, bays) an operator may control; a command outside the area is rejected by the server (AoR) |
| Screen | `…Screen` | One HMI display the operator navigates to: a route with a title and one line about it (ISA-101: display); never "page" |
| SCADA link | `ConnectionStore` | The browser's (HMI's) link to the SCADA server as the worst of its channels, shown in the header; not the SCADA's link to a device, which is the data quality of its tags (`CommFailure`) |
| Channel | `Channel` | One live channel from the browser to the SCADA server that pushes changes (telemetry, later alarms); a technical term, the transport behind it is replaceable |

### History

Storing values over time and calculating indicators.

| Term | In code | Definition |
| --- | --- | --- |
| Historian | `Historian` | Storage of tag values over time |
| Stored change | `StoredChange` | One change of one tag with the time it happened; it holds until the next change of the tag |
| Collection period | `CollectionPeriod` | A time during which the history was collected without a break |
| Gap | `Gap` | The time between two collection periods: what the tags were is unknown; not zero and not the last value |
| Deadband | `Deadband` | The minimum change for a new value to be written to history |
| Aggregate | `Aggregate` | A summarised value for an interval: average, minimum, maximum |
| Metering interval | `MeteringInterval` | The time slot for energy metering; 30 minutes in our project |
| Energy produced | `EnergyProduced` | Active energy delivered during an interval, in MWh |
| Downtime | `Downtime` | Time when a turbine was not running because of a fault or maintenance |
| Report | `Report` | A summary for a period in a form suitable for export |

### Lab

Learning on top of the product. Reads the data of other contexts and injects faults into the Station.

| Term | In code | Definition |
| --- | --- | --- |
| Scenario | `Scenario` | A description in a file: initial state, events, expectations, notes; the basis of incidents and assignments |
| Incident | `Incident` | A scenario with a sudden event the user reacts to |
| Assignment | `Assignment` | A scenario with a planned operation the user performs |
| Debrief | `Debrief` | Timeline and explanations after an incident or assignment |
| Expectation | `Expectation` | A checkable statement of a scenario: which event should happen and when |
| Note | `Note` | An explanation attached to a step or event |
| Verification status | `VerificationStatus` | Draft, from a source, checked by a specialist, simplification |
| Learning mode | `LearningMode` | A toggle that shows the Lab layer on top of the product |
| Protocol inspector | `ProtocolInspector` | A screen that dissects protocol messages |
| Frame | `Frame` | One raw protocol message with its fields dissected |

## Trap words

These words mean different things in the industry and in programming. In the project we use only the exact forms in the last column.

| Word | Possible meanings | How we say it |
| --- | --- | --- |
| Quality | Data reliability (Good/Bad) or power quality (frequency, voltage) | "Data quality" and "power quality indicators", never just "quality" |
| Failure, emergency | In the power industry, a disturbance with serious consequences; in everyday speech, any breakdown | Turbine mode — "fault" (`Fault`); a training event — "incident"; "emergency" is not a model term |
| Object | Power facility, IEC 104 information object, or an object in code | "Power facility" and "information object (IOA)"; never a bare "object" |
| Point and tag | Often synonyms in the industry, sometimes also "signal" or "parameter" | A point is an address in a protocol, a tag is a product quantity; one tag can be bound to points in several protocols |
| State, status | Switch position, turbine mode, data quality, alarm state | "Position" for switching devices, "mode" for turbines, "quality" for data, "state" only for alarms. Outside the plant domain: "state" for a technical connection (`ChannelState` for one channel or the aggregate connection), "status" only for display (`ConnectionStatus`, `NodeStatus` of a diagram); a text for the operator is a "notice" |
| Event | SOE record, DDD domain event or `event` in C# | Log record — `EventRecord`; domain events end in `…Occurred` (`BreakerTripOccurred`) |
| Command | Telecontrol of a device or a command in CQRS | `Command` only for controlling equipment; application use cases are `…Request` and `…Handler` |
| Message and notice | Data between programs, a line of text on the screen, an alarm | "Message" is read by a program: a protocol, the SignalR hub, `BroadcastMessage`. "Notice" is read by a person: a level and a text (`Notice`). An alarm is neither, it has its own word |
| Alarm and incident | In IT an "incident" is a service outage | An alarm tells the operator about an abnormal state, in Operations; an incident is only a training scenario in the Lab |
| Task | A training task, a work order, `Task` in .NET | "Assignment" in the interface, `Assignment` in code |
| Page and screen | A web page or a display of the HMI | "Screen" for an HMI display (`TagsScreen`); "page" only for the browser document |
| Power | Active, reactive, apparent, rated | Without a qualifier — active, in kW or MW; in code always the full name with the unit (`ActivePowerKw`, `RatedPowerKw`) |

## Rules

A language helps only while the code and the glossary agree. So:

1. **Glossary first, then code.** A new concept enters the glossary in the same pull request where it appears in code. The class name comes from the "In code" column, the interface label from the "Term" column.
2. **One context — one module.** Each context is a separate project or namespace (`Station`, `Acquisition`, `Operations`, `History`, `Lab`). Terms of one context are not used in another: Operations does not know the words "register" and "IOA".
3. **Translation between contexts is explicit.** Protocol adapters are the anti-corruption layer between the Station and Acquisition. The tag value (`TagValue`) is the published language Acquisition speaks to everyone else.
4. **Units in names.** Numeric fields carry their unit in the name: `ActivePowerKw`, `WindSpeedMs`, `GearboxTempC`.
5. **No clashes with language and platform words.** We do not name types `Task`, `Event`, `Action`: we have `Assignment`, `EventRecord` and specific names instead.
6. **DDD where there are rules.** Aggregates, value objects and domain events live in the Station (protection, switching devices) and Operations (interlocks, alarms). History and the Lab need only simple models.
7. **An expert checks the glossary.** The definitions come from general industry practice and need checking with a specialist (`docs/questions-for-expert.md`).
