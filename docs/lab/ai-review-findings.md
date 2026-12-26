# AI review findings

The log of ADR-0017, track 3. "Confirmed" says how: *by reading* means nobody has reproduced it yet. A fixed finding keeps its row with the commit.

| # | Date | Finding | Where | Confirmed | Which layer could catch it | State |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-24 | A frozen turbine behind the gateway shows `Good`: the gateway does not pass the heartbeat on | `gateway/` | An integration test | An integration test through the gateway | Fixed 2026-12-26: the gateway publishes the heartbeat, the SCADA follows it per turbine (ADR-0034) |
| 2 | 2026-12-24 | After a restart of the SCADA the HMI does not come back by itself, a stage 0 criterion. A deliberate decision (ADR-0025), so the criterion and the decision conflict until there is a retry strategy (`docs/open-questions.md`) | `signalr-channels.ts`, `telemetry.store.ts` | Documented in ADR-0025 | Scenario S-02 B | Fixed 2026-12-25; S-02 B not run yet |
| 3 | 2026-12-24 | A wrong `HeartbeatAddress` switches off the check for a frozen device without a word: the device rejects the read, the tags stay `Good`, the log is empty | `DevicePoller.cs` | By reading | A unit test with a rejected heartbeat | Fixed 2026-12-26: `Uncertain (ConfigError)` and a warning (ADR-0002, D10) |
| 4 | 2026-12-24 | The DNS lookup before a Modbus connect has no time limit, so a slow resolver can keep a lost device `Good` longer than 5 s. Not visible on `localhost` | `ModbusDeviceConnection.cs`, `TurbineModbusReader.cs` | A unit test | A unit test; scenario S-02 in Docker Compose | Fixed 2026-12-26: one limit for the lookup and the connect; S-02 in Compose not run yet |
| 5 | 2026-12-24 | A wake-up from sleep is ignored while the dead link is not noticed yet; the page then stays offline | `signalr-channels.ts`, `TODO` | By reading | A unit test; scenario S-17 | Fixed 2026-12-25 with the retries |
| 6 | 2026-12-24 | A link lost during `Subscribe` is shown as "data this page does not understand" | `live-telemetry-stream.ts` | A unit test | A unit test | Fixed 2026-12-25 |
| 7 | 2026-12-24 | One failed request for the turbine list locks the Lab screen until it is reopened | `fault-panel.component.ts` | By reading | A component test | Fixed 2026-12-26: a button asks for the list again |
| 8 | 2026-12-25 | After a reconnect the old values count as live until the hub confirms `Subscribe`, without a limit if it never does | `live-telemetry-stream.ts` | A unit test | A unit test | Fixed 2026-12-25 |
| 9 | 2026-12-25 | An attempt given up leaves its WebSocket opening, and the browser queues every later one behind it: after sleep the HMI stays offline although the server answers | `signalr-channels.ts` | The Network tab after S-17: seven pending WebSockets; a unit test | Scenario S-17 | Fixed 2026-12-25; S-17 passed without Vite's live reload, which blocks the same way (S-17, Run) |
