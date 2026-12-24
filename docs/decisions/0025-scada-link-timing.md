# 0025. SCADA link timing: the browser notices a lost or hung server within 10 s

- Status: Accepted
- Date: 2026-12-15

## Context

The header shows the browser's link to the SCADA server (ADR-0023). Live data is reported by exception (ADR-0006), so silence on the hub is normal and only a keep-alive tells a dead link from a quiet one.

Scenario S-07 (2026-12-15) froze the SCADA process with `kill -STOP`: its sockets stayed open, nothing answered.

- The header said `Live` for about 30 s: the SignalR client's server timeout is 30 s, the server pings every 15 s (`@microsoft/signalr` 10.0.11, `HubConnection.js`).
- Then `Reconnecting…` for minutes: every reconnect attempt starts with an HTTP request (negotiate) that waits 100 s by default (`HttpConnection.js`), and the attempts run one after another.
- After a page reload, `Connecting…`: the snapshot request `GET /api/v1/tags` had no time limit at all.

The concept asks that a lost source is marked unreliable within 10 s (NFR-02). To the operator the SCADA server is such a source: while the link is down, the values on screen are no longer live.

Constraint: each side's timeout must be at least twice the other side's ping interval, so a single lost ping is not a lost link (Microsoft Learn, "ASP.NET Core SignalR configuration").

## Options considered

1. Keep the library defaults (ping 15 s, timeout 30 s, HTTP 100 s) — no code; the header claims `Live` for 30 s and a hung server keeps attempts waiting for minutes.
2. Shorter keep-alive and timeouts on both sides — a few lines of configuration; more pings (one every 3 s per browser, negligible at our scale), a network blip over 10 s now shows as `Reconnecting…`.
3. Our own heartbeat in the data (a server time tag pushed every second, like a device heartbeat in ADR-0002) — also tells "the server is alive but its data is stuck"; a contract change and more code. Not needed to meet NFR-02; stays in `docs/open-questions.md` (a silent link).

## Decision

Option 2, the same numbers on both sides:

| Setting | Where | Value |
| --- | --- | --- |
| Server ping (`KeepAliveInterval`) | `appsettings.json`, section `SignalR` | 3 s |
| Server drops a silent client (`ClientTimeoutInterval`) | `appsettings.json`, section `SignalR` | 10 s |
| Client ping (`withKeepAliveInterval`) | `signalr-channels.ts` | 3 s |
| Client gives up on a silent server (`withServerTimeout`) | `signalr-channels.ts` | 10 s |
| SignalR HTTP requests, negotiate (`withUrl(…, { timeout })`) | `signalr-channels.ts` | 5 s |
| Snapshot `GET /api/v1/tags` (`timeout` in RxJS) | `telemetry.api.ts` | 5 s |

The server checks its pair at start (`ValidateOnStart`): `ClientTimeoutInterval ≥ 2 × KeepAliveInterval`.

## Consequences

- A hung server: `Live` for at most 10 s after its last message, then `Reconnecting…`, `No connection` after about 30 s (three attempts of at most 5 s plus the 0/2/5 s pauses). A reload during the hang: `Connecting…` for at most 5 s, then `No connection` and "The SCADA server does not answer."
- These numbers are for the browser's link to the SCADA only, the same for every hub. A request of a domain has its own limit in its `api/`: the 5 s of the telemetry snapshot is not a rule for alarms, reports or commands — a command that times out has an unknown outcome and is never simply repeated (stage 2).
- The two sides are configured in two places and two languages. Changing one means checking the other against the 2× rule; both carry a comment pointing to this ADR.
- The WebSocket handshake after a successful negotiate has no timeout of its own in the JavaScript client, as far as we could see in its code; not handled, to observe. Handled since 2026-12-23, see Deviations.
- Not covered: the hub is live but the snapshot after a reconnect fails while old tags are on screen — the header says `Live` over frozen values (`docs/open-questions.md`, the next step).
- How to verify: scenario S-07 with a stopwatch, S-02 B as a regression; `telemetry.api.spec.ts` (gives up after 5 s and not before), `tag-store.spec.ts` (a timed-out snapshot reads "does not answer").

## Deviations

- 2026-12-15 — the client values live in `RealtimeConfig` (`core/realtime/realtime-config.ts`): an `InjectionToken` with the defaults above, `provideRealtime(overrides)` replaces single values; the names are transport-neutral, so the config stays if the transport changes. Checked by `provide-realtime.spec.ts`.
- 2026-12-15 — values per environment (e.g. long timeouts while the SCADA stops on a debugger breakpoint) are not built in yet. Direction for week 4, with Docker: a runtime config the SCADA serves to the browser at start-up, so the server's `appsettings.{Environment}.json` is the one source of both sides and the 2× rule cannot drift; not `environment.ts` file replacements, which would bind one image to one environment.
- 2026-12-23 — the unlimited handshake was seen: after the laptop slept the HMI did not reconnect until a reload (developer). SignalR's automatic reconnect waits for the WebSocket to open without a limit and starts no other attempt meanwhile; `stop()` waits for the same thing, so it cannot end it (`HttpConnection.js`, `WebSocketTransport.js`, 10.0.11). Reproduced with a proxy that swallows WebSocket upgrades for 4 s: the old client was still `Reconnecting…` 39 s after the link was back, the new one connected after 3 s. Now `signalr-channels.ts` has its own loop instead of `withAutomaticReconnect`: every attempt is a new connection and has 5 s in all (`requestTimeoutMs`), the pauses are the same (0/2/5 s, then every 10 s). When the browser reports the network back or the page is shown again, the pause is cut short. Checked by `signalr-channels.spec.ts` and scenario S-17.
- 2026-12-23 — **REST requests have no time limit of their own** (developer's decision); the snapshot row of the table no longer holds. A hung server is noticed by the hub: within 10 s on an open connection, 5 s for a new attempt. The store then says "The SCADA server does not answer", and the next connection cancels the old request and sends a new one. Accepted: if the hub works and only REST hangs, the screen waits for the snapshot without an error; a hung Lab service keeps the button of a turbine disabled until the screen is left. A use case that needs a limit sets it in its store, not in `api/`; commands to equipment (stage 2) will.
- 2026-12-23 — **no retries for now** (developer's decision): a client that keeps knocking makes an overloaded server worse, so the fixed intervals are removed, for the hub and for the snapshot, until a strategy is decided (`docs/open-questions.md`). A lost page connects again when the network comes back, the tab is shown again or the page is reloaded; even a short restart of the SCADA leaves it at `No connection`. After a failed snapshot the store keeps no changes until the next connection, so its buffer cannot grow.
