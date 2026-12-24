# Modbus TCP

Status: Collecting · Date: 2026-12-12

Primary sources (see `sources.md`): **[APP]** — Modbus Application Protocol Specification V1.1b3 (2012), **[TCP]** — Modbus Messaging on TCP/IP Implementation Guide V1.0b (2006). The section number in square brackets is where a fact was checked.

## 1. What it is and why

Modbus is an open protocol for exchange between a SCADA and field devices (meters, controllers, inverters). It works as request–response: the SCADA reads or writes, the device answers; the device never sends anything on its own, so the SCADA polls it in a loop. Only raw 16-bit registers and bits travel over the wire: their meaning is described by the manufacturer's register map, and the SCADA works out quality and time itself.

## 2. Key concepts

### Client–server model and frame

- The client (master; in our project the SCADA server) sends a request, the server (the device; in our project the simulator) answers. The server never sends anything unprompted: **polling only** [APP 4.1].
- **PDU** = function code (1 byte) + data; independent of the transport. **ADU** = PDU + transport framing [APP 4.1].
- Maximum PDU is 253 bytes (an RS-485 legacy: 256 − address − CRC). An ADU in Modbus TCP is up to 260 bytes: 253 + 7 bytes of MBAP [APP 4.1].
- Everything multi-byte is **big-endian**: most significant byte first. `0x1234` goes as `12 34` [APP 4.2].

### MBAP header (Modbus TCP only) [TCP 3.1.3]

| Field | Bytes | Meaning |
| --- | --- | --- |
| Transaction Identifier | 2 | Request number; the server copies it into the response — this is how the client matches a response to its request |
| Protocol Identifier | 2 | Always `0` = Modbus |
| Length | 2 | Number of bytes **after** this field: Unit Identifier + PDU |
| Unit Identifier | 1 | Device number behind a gateway (TCP ↔ RS-485). For a device directly on TCP the recommended value is `0xFF`; `0` is also accepted [TCP 4.4.1.2] |

- Port **502** is registered for Modbus [TCP 3.1.3]. With `dotnet run` we use 5020 (ports below 1024 need root, see `docs/modbus-map.md`).
- There is no CRC in Modbus TCP: TCP and Ethernet ensure integrity [TCP 3.1.2].

### Four data tables [APP 4.3]

| Table | Element | Access | Example in our project | Read / write |
| --- | --- | --- | --- | --- |
| Discrete Inputs | 1 bit | read-only | (later) a sensor signal | 02 |
| Coils | 1 bit | read-write | (later) a "start" command | 01 / 05, 15 |
| Input Registers | 16 bits | read-only | measurements can go here too | 04 |
| Holding Registers | 16 bits | read-write | `WTG01.ActivePower`, `WTG01.Heartbeat` | 03 / 06, 16 |

- The specification explicitly allows a device to keep all four tables in one memory — the split says nothing about behaviour [APP 4.3]. Where a quantity lives is the **manufacturer's** choice, so every device has its own **register map**.
- **The protocol has no types larger than 16 bits.** float32, int32 and strings are a convention of "put it in several consecutive registers" that the specification does not describe. Hence the word order problem (ADR-0001).
- **The protocol has no quality and no timestamps.** Only bits and 16-bit words. The SCADA computes quality (`DataQuality`) and received time itself: from timeouts, exceptions and the heartbeat.

### Addressing: the main source of errors [APP 4.4, 6.3]

- **In the frame (PDU) an address runs from 0 to 65535.** In the "data model" elements are numbered **from 1**. Element number X is sent in the frame as address X−1 [APP 4.4]. Example from the specification: "registers 1–16 are addressed as 0–15" [APP 6.3].
- The notation `40001` (4 = holding register, then a 1-based number) is **a convention of manufacturers' documentation, not part of specification V1.1b3**: the notation does not appear there. It comes from Modicon documentation (source not verified).
- Our `docs/modbus-map.md` always gives both: frame address `0–1` and number `40001–40002`.
- `mbpoll` takes 1-based numbers by default (`-r 1` = frame address 0); the `-0` flag switches to frame addresses.

### Stage 0 functions

| Code | Function | Request | Response | Limit |
| --- | --- | --- | --- | --- |
| 03 (0x03) | Read Holding Registers | address (2) + quantity (2) | byte count (1) + values, 2 bytes each | 1–125 registers [APP 6.3] |
| 04 (0x04) | Read Input Registers | same | same | 1–125 [APP 6.4] |
| 06 (0x06) | Write Single Register | address (2) + value (2) | echo of the request | 1 register [APP 6.6] |
| 16 (0x10) | Write Multiple Registers | address (2) + quantity (2) + byte count (1) + values | address + quantity | 1–123 registers [APP 6.12] |

To read a float32 from two registers we use 03 with quantity 2. Writing (06/16) comes at stage 2, for commands; in stage 0 the map is read-only.

### Exceptions [APP 7]

An error response is the function code **+ 0x80** (most significant bit = 1) and a 1-byte exception code. An error reading holding registers is `0x83`.

| Code | Name | When |
| --- | --- | --- |
| 01 | ILLEGAL FUNCTION | The function is not supported (or the device is in the wrong state) |
| 02 | ILLEGAL DATA ADDRESS | Address + quantity out of range. The specification's example: with 100 registers, a request from address 96 for 5 registers is an error |
| 03 | ILLEGAL DATA VALUE | Malformed request (e.g. quantity outside 1–125). **Not** "value out of range" — the protocol knows nothing about the meaning of values |
| 04 | SERVER DEVICE FAILURE | An unrecoverable device error while executing |
| 05, 06 | ACKNOWLEDGE, SERVER DEVICE BUSY | For long programming commands |
| 08 | MEMORY PARITY ERROR | For file functions 20/21 |
| 0A, 0B | GATEWAY PATH UNAVAILABLE, GATEWAY TARGET DEVICE FAILED TO RESPOND | TCP ↔ serial line gateway errors |

**Important for the quality rules:** on a communication error or a corrupted frame the server **does not answer at all**; the client learns about it only from its own timeout [APP 7; APP 4.1: "It is desirable to manage a time out"]. So the timeout is the main signal of lost communication, and the client sets it (in our project, through Options, ADR-0002).

### TCP connection [TCP 4.2]

- **Keep the connection open** rather than opening one per request; the client must handle the server closing it and reconnect [TCP 4.2.1, rule 2].
- **Minimum connections to one device**, "one per application" [TCP 4.2.1, rule 3]. In our project: one poller and one connection per data source, however many tabs are open (rule 5 in `CLAUDE.md`).
- Several requests can be in flight on one connection; responses are then matched by Transaction Identifier [TCP 4.2.1, rule 4]. We send requests one at a time.
- **Half-open connection:** after a server reboot the client considers the connection alive until it sends data (then the stack answers with RST) or TCP keep-alive fires [TCP 4.2.2.2]. We poll every second, so we learn about a simulator restart on the next poll.
- **Cable break** during an exchange: TCP retransmits by its own algorithms and may reset the connection much later [TCP 4.2.2.1]. **So the response timeout is set by the application, not by TCP**: the "Bad within ≤ 5 s" rule cannot rely on the stack.
- A device may accept only IPs from a list (Access Control) [TCP 4.2.3], but this is optional; in our project the `field` network provides isolation (ADR-0005).

## 3. Byte example: reading 3600 kW of power

Request "read 2 holding registers from address 0" (Unit Identifier 1, transaction 1):

```
00 01   Transaction Identifier = 1
00 00   Protocol Identifier = 0 (Modbus)
00 06   Length = 6 bytes follow: unit + PDU(5)
01      Unit Identifier
03      function 03 — Read Holding Registers
00 00   starting address 0 (= register 40001)
00 02   quantity 2
```

Response, if float32 3600.0 is stored in ABCD order (high word first). 3600.0f in IEEE 754 = `0x45610000`:

```
00 01   Transaction Identifier — copied from the request
00 00   Protocol Identifier
00 07   Length = unit(1) + function(1) + byte count(1) + data(4)
01      Unit Identifier — copied
03      function 03 (no error — same code)
04      byte count = 2 registers × 2
45 61   register 0 — high word
00 00   register 1 — low word
```

In CDAB order the data would be `00 00 45 61`. Inside each register the bytes are still most significant first [APP 4.2] — only the order of registers changes.

Error response to a request outside the map (e.g. address 100 when there are fewer registers):

```
00 01 00 00 00 03 01   MBAP: Length = 3 (unit + 2 bytes of PDU)
83                     0x03 + 0x80 — error on function 03
02                     ILLEGAL DATA ADDRESS
```

## 4. How it appears in our project

- **Simulator** — a Modbus server with the map from `docs/modbus-map.md`: holding registers 0–1 (power, float32), 9 (heartbeat).
- **SCADA** — the client: function 03 once a second; response timeout → `Bad`; exception → `Bad` with a reason; heartbeat unchanged for 3 polls → `Uncertain` (ADR-0002).
- **Modbus knowledge lives only in the Acquisition adapter** (ADR-0013): address, function and word order are a `PointBinding`; above the adapter there is only `TagValue`.
- **Simplifications:** one device, one TCP connection, holding registers only, no gateways and no serial line.

## 5. How to verify

| What | Command | Expected |
| --- | --- | --- |
| Read a float | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost` (`-c` counts floats, not registers; `-B` = ABCD, without it mbpoll reads CDAB — checked 2026-12-13) | The same value as in the simulator log, ±0.1 kW |
| Raw registers | `mbpoll ... -t 4:hex` | With ABCD for 3600 kW: `0x4561`, `0x0000` |
| Exception 02 | `mbpoll ... -r 101 -c 2` | "Illegal data address" error. Neither library does this by default (section 6), the simulator must reject addresses outside the map itself |
| Frames | a `tshark` capture per `docs/dev-environment.md` → Wireshark, Decode As → Modbus/TCP | MBAP and PDU match section 3 |

Capture `captures/first-read.pcapng` (2026-12-13, simulator with frozen wind `--Simulator:Wind:StdDevMs=0`, so power is constant: 3600 · (8³ − 3³) / (12³ − 3³) = 1026.455 kW). Read it with `tshark -r docs/research/modbus/captures/first-read.pcapng -d tcp.port==5020,mbtcp -V`.

| Frame | TCP payload | MBAP: transaction · protocol · length · unit | PDU |
| --- | --- | --- | --- |
| Request | `0001 0000 0006 01 03 0000 0002` | 1 · 0 · **6** · 1 | function 03, address 0, quantity 2 |
| Response | `0001 0000 0007 01 03 04 4480 4E90` | 1 · 0 · **7** · 1 | function 03, 4 bytes, `0x44804E90` = 1026.455 (ABCD) |
| Request | `0001 0000 0006 01 03 0064 0002` | 1 · 0 · 6 · 1 | function 03, address 100 (`mbpoll -r 101`), quantity 2 |
| Response | `0001 0000 0003 01 83 02` | 1 · 0 · **3** · 1 | function 0x83 = 03 + 0x80, exception 02 [APP 7] |

Length counts the bytes after itself: unit (1) + PDU. Request: 1 + 5 = 6; response: 1 + 6 = 7; exception: 1 + 2 = 3 [TCP 3.1.3].

## 6. Open questions

- [x] Which Unit Identifier does the library's server expect? Experiment of 2026-12-13: the FluentModbus 5.3.2 TCP server answered only unit 0 and closed the connection for 1, 2 and 255 (its documentation names 0x00 and 0xFF as TCP defaults); with `AddUnit(1)` it answers **only unit 1**, and requests for 0 or 255 get no answer at all (the client times out), so the map's unit 1 works; the NModbus 3.0.83 server answers only the slave ids added to it and stays silent for others. The recommendation [TCP 4.4.1.2] is `0xFF` or `0`; `docs/modbus-map.md` says 1 — settled in ADR-0003.
- [x] FluentModbus 5.3.2 `Connect` reports a connect timeout as a plain `System.Exception` ("ModbusClient_TcpConnectTimeout", `ModbusTcpClient.cs:171` at tag v5.3.2), not as a timeout type. Seen 2026-12-22 in the gateway against a simulator whose accept queue was full (SYN dropped, no refusal): the exception passed the failure filter and ended that turbine's poll loop silently. The gateway now connects the `TcpClient` itself with a cancellable timeout and hands it to `Initialize(TcpClient, …)`. The SCADA adapter (`ModbusDeviceConnection`) had the same risk and connects the same way since 2026-12-22; test `A_device_that_drops_connection_attempts_is_no_answer_within_the_timeout` (a listener with a full accept queue) failed with this exception before the fix.
- [x] Exception 02 or zeros outside the map? Experiment of 2026-12-13: **both libraries return zeros** from a 65,536-register buffer; FluentModbus raises 02 only past the end of the buffer. FluentModbus has `RequestValidator` (`Func<byte, ModbusFunctionCode, ushort, ushort, ModbusExceptionCode>`) to reject addresses outside the map. Scenario S-04.
- [ ] float32 word order in real wind turbines and meters — from public register maps (SunSpec, Eastron SDM630; not collected yet), for ADR-0001.
- [x] Client on a TCP break? Experiment of 2026-12-13: both clients throw and **neither reconnects by itself**, even after the server is back; the adapter must reconnect. FluentModbus: `ReadTimeout` is honoured (1,000 ms → `TimeoutException` after ~1 s), `CancellationToken` is supported, the client must be recreated after a timeout. NModbus: no `CancellationToken`, `Retries = 3` by default turns a 1 s timeout into ~5 s. Scenario S-02.
- [x] How does the FluentModbus 5.3.2 client report failures in our SCADA adapter? Experiment of 2026-12-13 against our simulator: `ReadTimeout` and `ConnectTimeout` must be set (the read timeout is infinite by default, so a wrong Unit ID would hang the poll); a refused connection comes from `Connect` as `AggregateException` around `SocketException`; a connection closed by the server comes from a read as `InvalidOperationException` ("The TCP connection closed unexpectedly"); an exception response comes as `ModbusException` with `ExceptionCode`. Code: `scada/ScadaLab.Acquisition/Modbus/ModbusDeviceConnection.cs`.
- [ ] Origin of the `4xxxx` notation — find the primary source (Modicon) or keep it as "a manufacturers' convention".
