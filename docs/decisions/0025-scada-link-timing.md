# 0025. SCADA link timing: the browser notices a lost or hung server within 10 s

- Status: Accepted
- Date: 2026-12-15, last changed 2026-12-31

## Context

Live data is reported by exception, so silence on the hub is normal and only a keep-alive tells a dead link from a quiet one. With the library's defaults a frozen server (S-07) stayed `Live` for 30 s, then `Reconnecting…` for minutes. NFR-02 asks for 10 s.

## Decision

| Setting | Where | Value |
| --- | --- | --- |
| Ping, server and client | `appsettings.json` `SignalR`; `ChannelConfig` | 3 s |
| A silent other side is lost after | the same two places | 10 s |
| One attempt to connect or one request, in all | `RetryConfig` | 5 s |

- A timeout must be at least twice the other side's ping, or one lost ping is a lost link (Microsoft Learn, SignalR configuration).
- **Every attempt is a new connection.** SignalR's own reconnect waits for the WebSocket to open without a limit: after a laptop slept, the HMI did not come back until a reload. An attempt given up closes its WebSocket itself: `stop()` leaves one that never opened, and the browser opens the next only after it (RFC 6455, 4.1).
- **A lost link is tried again without end:** nobody reloads a screen on a control room wall. The pause doubles from 1 s to 30 s, its second half is random ([jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter)). It starts from 1 s again after a link that held for 10 s, when the network is back or the page is shown. A hidden page does not try.
- **A login over the present user replaces the links at once,** in every page of the browser. The server closes those of the ended session (ADR-0044), and a planned end is not a loss: no `Offline`, no pause.
- **A failed read** (REST) is given up after 5 s and asked for again with the same pauses, in one place: `RetrySchedule.request`. Not after a 4xx, the request is wrong, and not after a 500, a bug that only a repair ends: then with the next connection. 503 is "not now". Only the session is asked for again after any failure: without it there is no screen. History, read every 5 s, slows down to 30 s while it fails; so does the log of alarms, read when the hub announces new lines (ADR-0043). A message that breaks the contract leads to a new snapshot too.
- **One notice in one place.** The header says `Offline` at once, without flicker, and the status line that the values are not live. After 30 s (our choice) a banner in the header takes over: since when, by the clock beside it, and `Try now`. It leaves with the link.

Not chosen: our own heartbeat in the data. It would also show "the server is alive but its data is stuck", at the price of a contract change (`docs/open-questions.md`).

## Consequences

- After a restart of the SCADA the live values come back by themselves, at most about 30 s after the server is up.
- After a repair without a restart of the server, a screen that met a 500 waits for a reload.
- The two sides are configured in two languages; changing one means checking the other.
- Checked by scenarios S-02, S-07, S-17 and `signalr-channels.spec.ts`.
