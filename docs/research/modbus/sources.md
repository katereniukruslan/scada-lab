# Sources: modbus

| Source | Type (primary / explanation / implementation / tool / data / screens) | Date viewed | Note |
| --- | --- | --- | --- |
| [Modbus Application Protocol Specification V1.1b3](https://www.modbus.org/file/secure/modbusprotocolspecification.pdf), Modbus Organization, 2012 | primary | 2026-12-12 | Current version. Sections 4.1–4.4 (frame, big-endian, data model, addressing), 6.3/6.4/6.6/6.12 (functions 03/04/06/16), 7 (exceptions). Downloads page: [modbus.org/modbus-specifications](https://modbus.org/modbus-specifications) |
| [Modbus Messaging on TCP/IP Implementation Guide V1.0b](https://www.modbus.org/file/secure/messagingimplementationguide.pdf), Modbus Organization, 2006 | primary | 2026-12-12 | Section 3.1 (MBAP, port 502), 4.2 (connection management, half-open connections), 4.4.1.2 (Unit Identifier: 0xFF or 0 for direct TCP). Section 5 (the 2006 UML implementation model) is not needed — the library does that |
| `mbpoll` (in the dev container) | tool | 2026-12-12 | Third-party client: `-r` counts from 1, `-0` — frame addresses, `-B` — ABCD word order for 32-bit types (default is CDAB), `-t 4:float` / `4:hex` |
| Wireshark / `tshark` | tool | 2026-12-12 | Dissector `mbtcp`; for port 5020 — Decode As or `-d tcp.port==5020,mbtcp` |
| Modbus Security Protocol (TLS), Modbus Organization, page [modbus.org/modbus-specifications](https://modbus.org/modbus-specifications) | primary | — | Listed on the specifications page; not read. For security research (stage 3) |
| Modbus Serial Line Protocol and Implementation Guide V1.02 | primary | — | RS-485, RTU/ASCII, CRC; not needed until gateways appear |
