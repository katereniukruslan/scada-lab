# Lab scenarios

A scenario is a situation from a real plant that you cause on purpose and watch through the system. It is the main way to learn the domain and the protocols in this project: understanding comes from seeing behaviour, not from explaining every line of code (`CLAUDE.md`, rule 6).

Each scenario follows **predict → run → explain**: write down what you expect before running it, run it, then compare. A difference between the prediction and the result is the point of the exercise; note it in the journal.

The same scenarios run in two ways (ADR-0017): by hand, from the card below, and as an automated test that checks the same expectation. From stage 1 the cards are shown in the Lab layer of the UI (LAB-04), and the faults are injected from it (LAB-05).

Source keys such as `[APP 7]` and `[TCP 4.2]` are spec sections listed in `docs/research/modbus/sources.md`.

The week 1 parts (simulator log and `mbpoll`) run with one script: `scripts/scenarios.sh`; the SCADA parts (week 2) with `scripts/scenarios.sh --scada` (`COMMANDS.md`).

## Card format

| Field | Content |
| --- | --- |
| Situation | What happened at the plant, in plain words |
| Predict | Questions to answer before running |
| Run | Commands or actions |
| Expected | Quality, timing, what the operator sees; taken from the acceptance criteria and ADRs, not guessed |
| Why | The rule or ADR and its source |
| Automated by | The test that checks the same expectation |
| Available | When the scenario can be run |

## Stage 0 scenarios

### S-01. Where the number on the screen comes from

| Field | Content |
| --- | --- |
| Situation | The operator sees 3,412 kW on the turbine card and asks where this number comes from |
| Predict | Which register, which function code and which address go into the frame? What does the SCADA add that Modbus does not carry? |
| Run | Read the simulator log; `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B localhost`; capture the exchange in Wireshark; compare with the screen |
| Expected | The same value in the log, in `mbpoll` and on the screen (difference ≤ 0.1 kW, latency < 2 s); in the frame — function `03`, address `0`, quantity `2`; quality and both timestamps are added by the SCADA |
| Why | `docs/modbus-map.md`; architecture rule 1; [APP 6.3] |
| Automated by | Integration test "SCADA receives a value from the simulator's real Modbus server" |
| Available | Log and `mbpoll` — week 1; screen — week 3 |

### S-02. Lost communication

| Field | Content |
| --- | --- |
| Situation | The cable to the turbine is cut, or the turbine controller is powered off |
| Predict | What does the operator see after 3 s and after 10 s? What value stays on the screen? What happens when the link is back? |
| Run | `docker compose stop simulator`, wait, `docker compose start simulator` (before week 4 — stop and start the simulator process) |
| Expected | Quality `Bad` within ≤ 5 s; the last value stays, marked "unreliable", never zero; after the start — `Good` within ≤ 5 s without restarting the SCADA |
| Why | Architecture rule 2; ADR-0002; neither library reconnects by itself (experiment of 2026-12-13, ADR-0003) — reconnecting is the adapter's job; [TCP 4.2] |
| Automated by | Quality rule unit tests (timeout → Bad, recovery → Good) with `TimeProvider` |
| Available | Week 2 (log), week 3 (screen), week 4 (compose) |

### S-03. The device hangs

| Field | Content |
| --- | --- |
| Situation | The turbine controller still answers but its program is stuck and keeps returning old numbers |
| Predict | Can the SCADA tell this apart from a healthy device using only the power value? What does it use instead? |
| Run | Start the simulator with `--Simulator:Faults:FreezeAfter=00:00:05`: after 5 s its logic stops and the registers stop changing, while the Modbus server keeps answering. Or `scripts/scenarios.sh --scada S-03` |
| Expected | The heartbeat does not change for 3 polls → quality `Uncertain`; the connection itself stays fine |
| Why | Architecture rule 2; ADR-0002; Modbus carries no quality or timestamps, so the SCADA derives them |
| Automated by | Quality rule unit test "frozen heartbeat → Uncertain" |
| Available | Week 2 |

### S-04. A wrong address in the configuration

| Field | Content |
| --- | --- |
| Situation | An engineer types a wrong register address in `appsettings.json` |
| Predict | Will the operator see an error or a plausible number? Why does it matter that the device answers with an exception and not with zeros? |
| Run | `mbpoll -m tcp -p 5020 -a 1 -r 101 -c 2 -t 4:hex localhost`; then set the address to 100 in the configuration and watch the tag |
| Expected | Exception `02 Illegal Data Address`; the tag gets quality `Bad` with the reason, not the value 0 |
| Why | [APP 7]; both libraries return zeros by default (experiment of 2026-12-13), so the simulator must reject addresses outside the map on purpose (ADR-0003) |
| Automated by | Integration test against the simulator: an address outside the map → `Bad` |
| Available | `mbpoll` — week 1; tag — week 2 |

### S-05. Wrong word order

| Field | Content |
| --- | --- |
| Situation | The device sends float32 high word first (ABCD); the SCADA is configured for CDAB |
| Predict | Will there be an error? What will the number look like? |
| Run | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float localhost` (without `-B`), then with `-B` |
| Expected | No error, but a meaningless number: for 3,600.0 without `-B` mbpoll showed `2.48885e-41` (experiment of 2026-12-13); with `-B` — `3600` |
| Why | ADR-0001; the word order of 32-bit values is not defined by the Modbus specification, it is set per device |
| Automated by | Decoder unit tests for both word orders on reference values |
| Available | Week 1 |

### S-06. A wrong Unit ID looks like a lost link

| Field | Content |
| --- | --- |
| Situation | The device behind the IP answers only Unit ID 1, but the SCADA is configured with 0 |
| Predict | Will the SCADA see "wrong unit" or something else? How would you tell this apart from a cut cable? |
| Run | `mbpoll -m tcp -p 5020 -a 0 -r 1 -c 1 -t 4:hex localhost`, then with `-a 1`; later set the Unit ID to 0 in the SCADA configuration |
| Expected | No answer: the client times out and the tag gets quality `Bad`, exactly as with a lost link, although the TCP connection is up; with `-a 1` the value is read (experiment of 2026-12-13) |
| Why | [TCP 4.4.1.2] (Unit Identifier); ADR-0003; a hint for diagnostics: TCP connected + every request times out → check the Unit ID |
| Automated by | Integration test against the simulator: wrong Unit ID → `Bad` |
| Available | `mbpoll` — week 1; tag — week 2 |
