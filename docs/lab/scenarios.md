# Lab scenarios

A scenario is a situation from a real plant that you cause on purpose and watch through the system. It is the main way to learn the domain and the protocols in this project: understanding comes from seeing behaviour, not from explaining every line of code (`AGENTS.md`, rule 6).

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

Two different links can break, and the operator must be able to tell them apart: the SCADA's link to the device (A) and the browser's link to the SCADA (B). C combines them.

| Field | Content |
| --- | --- |
| Situation | A: the cable to the turbine is cut, or the turbine controller is powered off. B: the SCADA server stops or restarts while the operator watches the screen. C: during B the turbine link breaks as well |
| Predict | A: what does the operator see after 3 s and after 10 s? What value stays on the screen? Does anything change in the header? What happens when the link is back? B: what do the header and the table show? Do the values stay? What does the table show right after the SCADA is back? C: can the screen show that the turbine is lost while the SCADA is down? What does the table show when the SCADA is back? |
| Run | A: `docker compose stop simulator`, wait, `docker compose start simulator`; before week 4 — `Ctrl+C` in the `sim` pane of `scripts/dev.sh`, wait, `Enter` in the pane. B: the same with the `scada` pane, browser on `http://localhost:4200/tags`. C: stop `scada`, then `sim`; start `scada` first, `sim` later |
| Expected | A: quality `Bad` within ≤ 5 s; the last value stays with the mark "(unreliable)" and the reason "No communication with the device", never zero; the header stays `Connected`; after the start — `Good` within ≤ 5 s without restarting the SCADA. B: the header leaves `Connected` at once: `Reconnecting…` for about 7 s (quick retries at 0, 2, 5 s), then `No connection` (observed 2026-12-15, also after `Ctrl+C`, a graceful stop); the table keeps the last values under the notice "Not live"; after the start — `Live` within ≤ 10 s by itself, without reloading the page, and the table is replaced by a fresh snapshot. C: while the SCADA is down the table cannot know: the values keep the quality they had, which is why the notice says "Not live"; after the start the snapshot shows the tag `Bad` |
| Why | Architecture rules 2 and 6; ADR-0002; ADR-0006 (a reconnect starts over from a snapshot); ADR-0023 (the SCADA link in the header, device links as tag quality); neither Modbus library reconnects by itself (experiment of 2026-12-13, ADR-0003) — reconnecting is the adapter's job; [TCP 4.2]; browser reconnect timing — `signalr-channels.ts` (quick retries 0, 2, 5 s, then every 10 s) |
| Automated by | A: quality rule unit tests (timeout → Bad, recovery → Good) with `TimeProvider`. B: `tag-store.spec.ts` (starts over on every reconnect, keeps the last values meanwhile), `connection-status.component.spec.ts` |
| Available | A: week 2 (log), week 3 (screen), week 4 (compose). B and C: week 3 |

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

### S-07. The SCADA hangs

| Field | Content |
| --- | --- |
| Situation | The SCADA server process hangs: its sockets stay open, but nothing answers (a deadlock, a frozen VM, a cable cut far from both ends). Unlike S-02 B, no one closes the connection |
| Predict | What does the header show after 5 s, 20 s and 40 s? Does the quality of the tags change? What does a page reload show while the server hangs? What happens when it resumes? |
| Run | `pgrep -af ScadaLab.Scada` — take the PID of `…/bin/Debug/net10.0/ScadaLab.Scada`, not of `dotnet run`; `kill -STOP <PID>`, watch the header (DevTools → Network → WS → `/hubs/telemetry` → Messages: the server's pings stop); reload the page; `kill -CONT <PID>` |
| Expected | ADR-0025: `Connected` for at most 10 s after the last message, the tags keep their last quality; then `Reconnecting…` and `No connection` after about 30 s; after a reload `Connecting…` for at most 5 s, then `No connection` and "The SCADA server does not answer."; after `kill -CONT` `Connected` within about 15 s without a reload. Before ADR-0025 (observed 2026-12-15): `Live` for about 30 s, `Reconnecting…` for minutes (every attempt waited 100 s for negotiate), `Connecting…` after a reload until the process resumed |
| Why | ADR-0006 (report by exception: silence is normal, so only a keep-alive tells a dead link from a quiet one); ADR-0025; NFR-02; `signalr-channels.ts` (the slow loop starts only after `start()` fails) |
| Automated by | `telemetry.api.spec.ts` (a snapshot gives up after 5 s), `tag-store.spec.ts` (a timed-out snapshot reads "does not answer"); the SignalR timeouts only by this scenario |
| Available | Week 3; in compose — `docker compose pause scada` (week 4) |

### S-08. Two turbines of different types

| Field | Content |
| --- | --- |
| Situation | The farm has 3.6 MW and 4.2 MW turbines in the same wind. The operator compares two of them and asks whether the bigger one is "just 4.2 / 3.6 times more" everywhere |
| Predict | At a constant 8 m/s, what does each turbine give? What is the ratio below rated, at rated, at 14 m/s? Would two real turbines of different models keep one ratio everywhere? |
| Run | `dotnet build`, then two terminals: `dotnet run --project simulator/ScadaLab.Simulator --no-build -- --Simulator:Wind:StdDevMs=0` and `Simulator__Turbine__Id=WTG05 Simulator__Turbine__Type=4.2MW Simulator__Modbus__Port=5021 dotnet run --project simulator/ScadaLab.Simulator --no-build -- --Simulator:Wind:StdDevMs=0`; `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost`, the same with `-p 5021`. Repeat with `--Simulator:Wind:MeanMs=14`, then with `--Simulator:Wind:Seed=42` instead of `StdDevMs=0` and compare the two logs line by line at the same heartbeat |
| Expected | First log line names the type (`Turbine WTG05, type 4.2MW: rated 4200 kW, …`). 8 m/s: 1965.1 kW and 2292.6 kW; 14 m/s: 3600 and 4200 kW. With the same seed, the same heartbeat shows the same wind in both logs and power in the ratio 4200 / 3600 ≈ 1.167, at every wind speed. Real turbines of different models would not keep one ratio: they reach rated power at different wind speeds. Here they do, because both types are one reference shape scaled by rated power (ADR-0030, a simplification) |
| Why | ADR-0030 (one model in code, types in configuration, IEA table scaled by rated power); ADR-0029 (the type is chosen per process); architecture rule 4 |
| Automated by | `PowerCurveTests` (values per type, the constant ratio), `TurbineOptionsTests` (type selection, unknown type rejected) |
| Available | Now (simulator and `mbpoll`); the SCADA reads only one turbine until stage 1 |

### S-09. One turbine of the farm stops

| Field | Content |
| --- | --- |
| Situation | One turbine of eight drops off the network: its controller is switched off for maintenance, or it crashes. The other seven keep producing |
| Predict | What does `mbpoll` show on the stopped turbine's port, and on its neighbours? Does a clean stop look different from a crash? Will the SCADA notice (it still reads only WTG01)? |
| Run | `scripts/farm.sh`; `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost` and the same with `-p 5027`; `kill <pid of WTG05>`; `mbpoll` with `-p 5024` and `-p 5026`; then `kill -9 <pid of WTG06>` |
| Expected | Before: every port answers, the values differ (own type, own wind). After `kill`: the launcher prints `WTG05 exited (code 0), port 5024 is closed`, `mbpoll -p 5024` prints `Connection failed: Connection refused.`, 5026 still answers. `kill -9`: the same, with code 137 — the launcher tells a clean stop from a crash, a Modbus client cannot: for it both are a closed port. The SCADA shows nothing yet: it polls only WTG01 until stage 1, where a stopped turbine turns only its own tags `Bad` (ADR-0029, "Verify") |
| Why | ADR-0029 (one turbine per process: stopping one is an ordinary process action); architecture rule 3; ADR-0002 (from stage 1: lost link → `Bad`, per device) |
| Automated by | — (the launcher is a script; the per-device `Bad` from stage 1 by an integration test) |
| Available | Now (launcher and `mbpoll`); SCADA side from stage 1 |
