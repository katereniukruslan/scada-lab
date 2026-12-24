# 0025. SCADA link timing: the browser notices a lost or hung server within 10 s

- Status: Accepted
- Date: 2026-12-15, last changed 2026-12-23

## Context

Live data is reported by exception, so silence on the hub is normal and only a keep-alive tells a dead link from a quiet one. With the library's defaults a frozen server (S-07) stayed `Live` for 30 s, then `Reconnecting…` for minutes. NFR-02 asks for 10 s.

## Decision

| Setting | Where | Value |
| --- | --- | --- |
| Ping, server and client | `appsettings.json` `SignalR`; `ChannelConfig` | 3 s |
| A silent other side is lost after | the same two places | 10 s |
| One attempt to connect, in all | `ChannelConfig` | 5 s |

- A timeout must be at least twice the other side's ping, or one lost ping is a lost link (Microsoft Learn, SignalR configuration). The server checks its own pair at start.
- **Every attempt is a new connection.** SignalR's automatic reconnect waits for the WebSocket to open without a limit: after a laptop slept, the HMI did not come back until a reload.
- **REST requests have no limit of their own.** A hung server is noticed by the hub, and the next connection cancels the old request. A use case that needs a limit sets it in its store; commands to equipment will.
- **No retries for now** (2026-12-23): fixed intervals keep knocking at an overloaded server. A lost page connects again when the network comes back, the tab is shown again or the page is reloaded.

Not chosen: our own heartbeat in the data. It would also show "the server is alive but its data is stuck", at the price of a contract change (`docs/open-questions.md`).

## Consequences

- After a restart of the SCADA the HMI stays at `No connection`. That breaks a stage 0 criterion until a retry strategy is chosen (`docs/open-questions.md`).
- If only REST hangs, the screen waits for its snapshot without an error. Accepted.
- The two sides are configured in two languages; changing one means checking the other.
- Checked by scenarios S-07, S-17 and `signalr-channels.spec.ts`.
