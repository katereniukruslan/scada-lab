# Questions for a power-industry practitioner

What could not be established reliably from open sources. When we find an expert, we go with this list. The answer is recorded here and moved into the relevant document.

| # | Question | Where it came from | Answer |
| --- | --- | --- | --- |
| 1 | How does a wind farm in Poland exchange data with PSE and with the distribution system operator: which protocols (IEC 104? ICCP/TASE.2?), which set of signals? | Concept, stage 6 | |
| 2 | Which float32 word order is more common in the turbine controllers and meters you have worked with? | ADR-0001 | |
| 3 | How is remote access to SCADA organised at a real plant: DMZ, jump host, VPN with 2FA? | IEC 62443 zones | |
| 4 | Is there, in practice, a separate "telecontrol unavailable" indication for a switching device, apart from the unreliability of measurements? | Stages 2–3 | |
| 5 | How do large wind turbine controllers expose data to the plant SCADA in practice: vendor protocols, OPC, IEC 61400-25, or Modbus as an extra interface? | `docs/research/modbus/notes.md` | |
| 6 | Where Modbus TCP is used at a wind farm, does each turbine or meter have its own IP, or do several devices sit behind a gateway with different Unit IDs? Which Unit ID do devices usually expect? | ADR-0003, scenario S-06 | |
| 7 | How long does a SCADA wait after a failed poll before marking values as unreliable, and is this set per device or per system? What does it show when a device sends NaN for a measurement? | ADR-0002 (D1, D4) | |
| 8 | Does anyone at a wind farm look at the plant SCADA on a phone or tablet: the operator on a tablet in the control room, an on-call engineer from home (view-only?), a technician at the turbine? What does a technician use at the turbine itself: the OEM's service tool, a laptop on the controller? | A phone or tablet variant | |
| 9 | How does a turbine supplier's gateway tell the plant SCADA that a turbine controller is frozen or silent: a status code, a life counter, an alarm? | ADR-0034 | |
| 10 | May an engineer who configures the SCADA also acknowledge alarms and operate equipment, or are these separate people or separate accounts? | ADR-0044 | |
| 11 | How do operators change shifts on a shared console: does the next one log in over the previous one, does everybody log out, or is there one account for the console? What does the screen show with nobody logged in? | ADR-0044 | |
| 12 | Does any command ask for the password again, or a second person? Which ones, and is an emergency stop from the SCADA excepted? | ADR-0044 | |
