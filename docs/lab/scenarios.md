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
| Run | A: in compose `docker compose stop wtg02`, wait, `docker compose start wtg02`; in the dev container — `Ctrl+C` in the `sim` pane of `scripts/dev.sh`, wait, `Enter` in the pane. B: the same with the `scada` pane, browser on `http://localhost:4200/tags`. C: stop `scada`, then `sim`; start `scada` first, `sim` later |
| Expected | A: quality `Bad` within ≤ 5 s; the last value stays with the mark "(unreliable)" and the reason "No communication with the device", never zero; the header stays `Connected`; after the start — `Good` within ≤ 5 s without restarting the SCADA. B: the header leaves `Connected` at once: `Offline`, without flicker; the table keeps the last values under the notice "Not live"; after 30 s a banner in the header says since when and offers `Try now`, and the notice below goes; at most about 30 s after the SCADA is up, sooner after a short stop, it is `Connected` with a fresh snapshot, without a reload (ADR-0025; not observed yet). C: while the SCADA is down the table cannot know: the values keep the quality they had, which is why the notice says "Not live"; after the start the snapshot shows the tag `Bad` |
| Why | Architecture rules 2 and 6; ADR-0002; ADR-0006 (a reconnect starts over from a snapshot); ADR-0023 (the SCADA link in the header, device links as tag quality); neither Modbus library reconnects by itself (experiment of 2026-12-13, ADR-0003) — reconnecting is the adapter's job; [TCP 4.2]; browser reconnect timing — ADR-0025 |
| Automated by | A: quality rule unit tests (timeout → Bad, recovery → Good) with `TimeProvider`. B: `tag-store.spec.ts` (starts over on every reconnect, keeps the last values meanwhile), `connection-status.component.spec.ts` |
| Available | A: week 2 (log), week 3 (screen), week 4 (compose). B and C: week 3 |

### S-03. The device hangs

| Field | Content |
| --- | --- |
| Situation | The turbine controller still answers but its program is stuck and keeps returning old numbers |
| Predict | Can the SCADA tell this apart from a healthy device using only the power value? What does it use instead? |
| Run | Start the simulator with `--Simulator:Faults:FreezeAfter=00:00:05`: after 5 s its logic stops and the registers stop changing, while the Modbus server keeps answering. Or `scripts/scenarios.sh --scada S-03`. On a running turbine, at any moment: `scripts/sim freeze WTG01` (local) or `./field freeze wtg16` (plant), `unfreeze` undoes it. Behind the gateway: `scripts/dev.sh farm`, then `scripts/sim freeze WTG03` |
| Expected | The heartbeat does not change for 3 polls → quality `Uncertain`; the connection itself stays fine. Behind the gateway only the frozen turbine changes |
| Why | Architecture rule 2; ADR-0002; Modbus carries no quality or timestamps, so the SCADA derives them |
| Automated by | Quality rule unit test "frozen heartbeat → Uncertain"; `GatewayChainTests` behind the gateway |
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
| Run | `pgrep -af ScadaLab.Scada` — take the PID of `…/bin/Debug/net11.0/ScadaLab.Scada`, not of `dotnet run`; `kill -STOP <PID>`, watch the header (DevTools → Network → WS → `/hubs/telemetry` → Messages: the server's pings stop); reload the page; `kill -CONT <PID>` |
| Expected | ADR-0025: `Connected` for at most 10 s after the last message, the tags keep their last quality; then `Offline`; after a reload `Connecting` for at most 5 s, then `Offline` and "The SCADA server does not answer."; after `kill -CONT` `Connected` by itself within about 30 s. Before ADR-0025 (observed 2026-12-15): `Live` for about 30 s, `Reconnecting…` for minutes (every attempt waited 100 s for negotiate), `Connecting` after a reload until the process resumed |
| Why | ADR-0006 (report by exception: silence is normal, so only a keep-alive tells a dead link from a quiet one); ADR-0025; NFR-02; `signalr-channels.ts` (the slow loop starts only after `start()` fails) |
| Automated by | `telemetry.store.spec.ts` (a link lost while the snapshot is awaited reads "does not answer"); the SignalR timeouts only by this scenario |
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

## Field scenarios (plant)

These run in the `plant` machine, on the field of `plant/field/` (ADR-0031): every turbine its own node behind its own tower switch, the switches in RSTP rings. They need a deployed field: `cd /plant/field && ./field deploy farms/farm-20.yaml` (`plant/README.md`). The SCADA is not in the field yet; the probe, a node on `sub` where the SCADA server will stand, reads the turbines with `mbpoll`. Every fault command prints what it did and explains it (what, ring, SCADA, undo); `./field log -v` shows it all again afterwards.

"Seen" marks what the lab showed on that date; "not observed yet" marks an expectation from the mechanism that the run has to confirm. Write down the difference in the journal.

### S-10. A cut cable or a turbine without power

| Field | Content |
| --- | --- |
| Situation | An excavator cuts the cable to WTG07. Elsewhere WTG13 loses its supply. The SCADA has to raise an alarm for both; the maintenance team needs to know whom to send: a cable crew or an electrician |
| Predict | What does the probe get from each: `Connection refused`, a timeout, something else? Compare with S-09, where a stopped process answered `refused`. Does any ring change its standby port? What do POWER and LINK in `./field status` show for each? After power-on: how long until WTG13 answers, and what does its heartbeat do? |
| Run | `./field status` (note the ring lines); `./field cut wtg07`; `./field read wtg07`; `./field power-off wtg13`; `./field read wtg13`; `./field status`; `./field topo`; `./field topo wtg13`; then `./field repair wtg07`; `./field power-on wtg13`; `./field read wtg13` every few seconds until it answers |
| Expected | Both: no answer, `connect timed out (no answer)`: in the field there is no host left to refuse, unlike S-09 where the machine was up and only the port closed. `status`: WTG07 POWER `running`, LINK `down`; WTG13 POWER `exited`, LINK `gone`. The standby ports stay where they were (seen 2026-12-20: cut wtg07 and power-off wtg13 touched only their turbine). From the probe, the place of the SCADA, both look the same; only the switch's view (LINK) tells them apart, and this SCADA does not read the switches. After power-on: no answer for a while (seen 2026-12-20: none after 6 s, answering two minutes later; the restart time is not measured yet), then the heartbeat starts again from 0 |
| Why | ADR-0031 (fault table); a tower port is an RSTP edge port, outside the ring; architecture rule 2: no answer → `Bad`, the last value stays |
| Automated by | — |
| Available | Now in `plant` (probe); SCADA side once the SCADA is a field node (`plant/README.md`, To do) |

### S-11. The link is up, nothing passes

| Field | Content |
| --- | --- |
| Situation | A media converter in the tower of WTG05 hangs: its link LED is green, the switch port is up, but no frame gets through |
| Predict | What do LINK and FAULT show? What does the probe get? Is there anything a monitoring system watching only link state would notice? |
| Run | `./field silent wtg05`; `./field status`; `./field read wtg05`; `./field topo wtg05`; `./field repair wtg05`; `./field read wtg05` |
| Expected | LINK `up`, FAULT `netem loss 100% + drop in`; the read gets no answer (`connect timed out`); the rings stay as they were. Only a timeout tells. Not observed yet in `plant` |
| Why | ADR-0031 (silent failure: carrier stays, frames dropped both ways on the switch port); architecture rule 2 |
| Automated by | — |
| Available | Now in `plant` |

### S-12. A poor link

| Field | Content |
| --- | --- |
| Situation | Water in a connector of WTG09's cable: frames are late, some are lost |
| Predict | With 200 ms of delay, does a read still succeed? How much longer does it take, and why more than 200 ms? At 30 % loss, how many reads of ten fail? |
| Run | `time ./field read wtg09`; `./field degrade wtg09 --delay 200ms`; `time ./field read wtg09` three times; `./field degrade wtg09 --delay 200ms --loss 30%`; `./field read wtg09` ten times; `./field repair wtg09` |
| Expected | With delay only: every read succeeds, each one slower. The delay acts on every frame sent to the turbine, and one `mbpoll` sends at least two (the TCP handshake, then the request), while `field read` runs `mbpoll` twice (power, heartbeat): expect about 0.8 s more per `field read`. With loss: TCP sends a lost frame again after its retransmission timeout, so some reads are slow and some end at the 1 s timeout of `mbpoll` with an error. Not observed yet: measure and note the numbers |
| Why | ADR-0031 (degrade: netem on the switch port, switch → turbine, as in E1); ADR-0002 (when a slow device turns `Uncertain` or `Bad` is the SCADA's timeout rule) |
| Automated by | — |
| Available | Now in `plant` |

### S-13. A clean stop or a power loss, seen by an open connection

| Field | Content |
| --- | --- |
| Situation | A technician shuts the controller of WTG08 down for maintenance. A week later the same turbine loses its supply. A SCADA keeps its connection to the device open between polls |
| Predict | Does the client learn about the clean stop sooner than about the power loss? What does it get in each case: the connection closed, an error, nothing? |
| Run | In a second terminal, continuous polling from the probe: `docker exec -it clab-field-probe mbpoll -m tcp -a 1 -r 10 -c 1 -t 4 -B 10.10.1.18`; `./field shutdown wtg08` and watch the poller; `./field power-on wtg08`, wait until it answers; then `./field power-off wtg08` and watch again; `./field power-on wtg08` |
| Expected | Not observed yet. From the mechanism: on `shutdown` the .NET host stops in order and closes its Modbus server, so an open connection should end at once (FIN or RST) and the poller report an error right away; on `power-off` nothing comes back, and the poller reports only after its timeout. Whether `mbpoll` keeps one connection between polls at all is part of the check: capture on `sub` with Wireshark or tcpdump if the difference is unclear |
| Why | ADR-0031 (`shutdown`: SIGTERM, `power-off`: SIGKILL); TCP: a closed socket sends FIN or RST, a vanished host sends nothing |
| Automated by | — |
| Available | Now in `plant` |

### S-14. A storm stop, and the restart

| Field | Content |
| --- | --- |
| Situation | A gust front passes the farm: the wind rises above 25 m/s, then falls back to 24 m/s |
| Predict | What power does WTG01 report at 26 m/s, and how soon? At 24 m/s right after? What would a real turbine do at 24 m/s after a storm stop? Which quality should the SCADA give 0 kW here? |
| Run | `./field read wtg01`; `./field wind wtg01 26`; `./field read wtg01` twice, a second apart; `./field wind wtg01 24`; `./field read wtg01`; `./field wind wtg01 auto`; `./field watch wtg01` (Ctrl+C stops). Locally the same with `scripts/sim wind WTG01 26` |
| Expected | 26 m/s: the first read may still show the old power, the next one 0 kW (the change takes effect at the next 1 s tick; seen 2026-12-20). Modbus keeps answering: 0 kW is a real value, quality `Good`. 24 m/s: rated power (3600 kW for a 3.6MW turbine) at the next tick (seen 2026-12-20). A real turbine would wait until the wind drops below its re-cut-in speed (23 m/s in `appsettings.json`): the simulator does not model this restart hysteresis yet (concept, "Simplifications"). `auto`: the wind model goes on from the held value and drifts (seen 2026-12-20: from 24 m/s down to 22.6 m/s and on). There is no turbine mode yet, so 0 kW in a storm looks the same as in a calm (stage 1, `TurbineMode`) |
| Why | `Simulator:Turbine:Types` (cut-in 3, cut-out 25, re-cut-in 23 m/s); ADR-0032 (wind held through the service port); architecture rule 2 (a value is not a fault) |
| Automated by | `WindOverrideTests` (held wind, release, the model goes on from the held value); `PowerCurve` tests (cut-in, cut-out) |
| Available | Now, locally and in `plant` |

### S-15. Which way the frames go round the ring

| Field | Content |
| --- | --- |
| Situation | An engineer new to the farm asks: the turbines of a string are wired in a ring, yet one port of the ring is blocked. Which way does a request to WTG03 go, and which way to WTG04? What is the blocked port for? |
| Predict | Which port is standby in each ring, and on which switch? Does the path to WTG03 start at `sub:eth3` or `sub:eth2`? And to WTG04? |
| Run | `./field status` (the ring lines at the end); `./field topo`; `./field topo wtg03`; `./field topo wtg04` |
| Expected | One standby port per ring, RSTP state discarding, role Alternate: `sw03:eth3`, `sw08:eth2`, `sw13:eth3`, `sw18:eth2` for farm-20 (seen 2026-12-20). The path to WTG03 goes forward, `sub:eth3 → sw01 → sw02 → sw03`; to WTG04, past the standby port, backward, `sub:eth2 → sw05 → sw04`. The blocked port turns the ring into a line, so no frame circles forever (E2: a loop without STP is a broadcast storm); when a link of the ring breaks, RSTP opens the standby port and the turbines behind the break are reached from the other side. That second half needs a ring link fault (`ring-cut`, To do in `plant/README.md`) |
| Why | ADR-0031 (one RSTP ring per string, `sub` the root with priority 4096); `plant/network-lab/` E2 and E3 |
| Automated by | — |
| Available | Now (the paths); breaking a ring link after `ring-cut` |

### S-16. A turbine disconnected from the Lab

| Field | Content |
| --- | --- |
| Situation | One turbine disappears from the network, another stops in a storm. On the diagram both have stopped producing: what tells them apart? |
| Predict | How long after "Disconnect" does the diagram change, and why not at once? What number stays on WTG05? What does WTG03 show in the storm, and is it marked? What happens to the sum of the farm in each case? |
| Run | `scripts/dev.sh farm`, open `http://localhost:4200/lab/faults`; select WTG05 on the diagram, "Disconnect"; select WTG03, "Storm"; then "Connect" and "Normal wind". The same from a terminal: `scripts/sim offline WTG05`, `scripts/sim wind WTG03 26` |
| Expected | WTG05: the control says "Disconnected" at once, the diagram follows after about 3 s: dashed outline, "No connection", the last value stays; the sum counts 7 of 8 turbines. WTG03: 0 kW within about 2 s, no mark: a real value, still counted. After "Connect" WTG05 shows its current power, not the old one: the turbine ran on meanwhile |
| Why | ADR-0035; ADR-0002 (D1: 3 s before a link is lost, D8: `DeviceUnreachable`); architecture rule 2 (missing data is not 0) |
| Automated by | `ModbusLinkTests.Offline_…`, `LabEndpointsTests`, `farm-diagram.component.spec.ts` |
| Available | Now, for the local farm. Through the gateway not run yet: seen 2026-12-23 with one turbine read directly over Modbus (reason `CommFailure`) |

### S-17. The laptop sleeps with the HMI open

| Field | Content |
| --- | --- |
| Situation | The laptop with the HMI goes to sleep and wakes up. The browser may still hold a connection that no longer exists: nobody told it |
| Predict | What does the header show right after waking up, and for how long can it be wrong? Do old values look live? Does it recover by itself? |
| Run | `scripts/dev.sh farm`, then `pnpm build && pnpm serve:dist` in `frontend/`, open `http://localhost:4300/overview`. Not on `pnpm start`: after sleep the live reload of Vite can hold the browser's only place for an opening WebSocket, and the HMI stays `Offline` until a reload (`pnpm start --live-reload=false` avoids it). Put the laptop to sleep for a few minutes, wake it up, do not reload; watch the header and the status line |
| Expected | `Connected` for at most 10 s if the old connection is dead, then `Offline` and "Not live"; then attempts with a growing pause, and one at once when the page is shown or the network is back: `Connected` with fresh values and no reload |
| Why | ADR-0025: every attempt has a limit and is a new connection; ADR-0006: a new snapshot after every reconnect |
| Automated by | `signalr-channels.spec.ts` (an unanswered attempt, the network is back); the sleep itself only by this scenario |
| Available | Now |

### S-18. A turbine makes less or more than the wind allows

| Field | Content |
| --- | --- |
| Situation | One turbine works, answers and reports no fault, but makes less power than it should at this wind: ice on the blades, a wrong pitch angle, a limit someone forgot |
| Predict | The wind is 12 m/s and a 3.6 MW turbine makes 90 % of what it could: in which zone is the pointer, blue or grey? At 70 %? Then the wind falls to 8 m/s and it still makes 70 %: do the zones move, does the pointer change its zone? Does anything turn yellow or red? What is the quality of the power all this time? And at 12 m/s with 105 %, then 119 %: what is different from too little? And at 0 %: what is left of the scale? |
| Run | `scripts/dev.sh farm`, then `scripts/sim wind WTG01 12` and `scripts/sim power WTG01 90`. Open `http://localhost:4200/overview`, look at WTG01. `scripts/sim power WTG01 70`, look again. `scripts/sim wind WTG01 8`, look again. Then `scripts/sim power WTG01 full` and `scripts/sim wind WTG01 auto` Last: `scripts/sim wind WTG05 12`, `scripts/sim power WTG05 105`, then 119, then 0, then `full` and wind `auto` |
| Expected | At 12 m/s 3,600 kW are expected, normal starts at 3,060 kW. 90 %: 3,240 kW, in the blue zone. 70 %: 2,520 kW, in the grey one. At 8 m/s 1,965 kW are expected, normal starts at about 1,670 kW; 70 % are about 1,375 kW: grey again, because the zones follow the wind. No yellow, no red, no text: lost energy is not a danger. Quality stays `Good`: the value is right, the turbine is not. WTG05 at 105 %: 4,410 kW, in the yellow zone, "Above rated". At 119 %: 4,998 kW, in the red zone, yellow and red are lit, "Above maximum". At 0 %: an empty scale without zones, however strong the wind: the turbine does not work |
| Why | ADR-0040 (15 % below the expected power is still normal, a constant of ice loss studies); architecture rule 2 (a bad state is not a bad value) |
| Automated by | `ExpectedPowerTests` (curve, limit, quality), `TurbineStateTests` (reduced power), `power-zones.spec.ts`, `OverPowerTests` |
| Available | Now, for the local farm |

### S-19. What the history says about a bad night

| Field | Content |
| --- | --- |
| Situation | In the morning the engineer asks what WTG03 did at night. The turbine lost its link for a while, and later the SCADA server itself was down |
| Predict | Two times without good data: will they look the same in the history? What does it say about the power while the turbine was lost, and while the server was down? From which moment is the turbine lost: when its last value was read, or later? |
| Run | `scripts/dev.sh farm`, wait a minute. `scripts/sim offline WTG03`, wait 20 s, `scripts/sim online WTG03`, wait 20 s. Then `Ctrl+C` in the `scada` pane, wait 20 s, `Enter` in the pane, wait 20 s. `node scripts/history.mjs WTG03.ActivePower`, then the same for `WTG04.ActivePower`, and with `--all`. The same on screen: `http://localhost:4200/trends?tag=WTG03.ActivePower&range=15m`; put the cursor on each mark, by mouse and with the arrow keys; zoom to the lost link, by a drag and with Shift, the arrows and Enter |
| Expected | WTG03: `Good`, then about 20 s of `Bad (DeviceUnreachable)` with the last value, `Good` again, a gap of about 20 s, a moment of `Bad (NoDataYet)` without a value, `Good`. `Bad` begins some seconds after the last reading: a lost link is believed only after 3 s. WTG04: only the gap. Never 0 in place of missing data. On the chart: the lost link is hatched with a dashed line at the last value, the gap is empty, the line crosses neither; the key says how long each lasted |
| Why | ADR-0042: `Bad` is knowledge about the turbine, a gap is the absence of any; ADR-0002 (D1), TAG-5; architecture rule 2 |
| Automated by | `HistoryCollectorTests` (K2–K13), `TagStoreTests` (K3, K4), `HistorySpansTests` (T1–T9), `trend-chart.*.spec.ts` |
| Available | Now |
