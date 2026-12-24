# 0028. Frontend data flow and state ownership

- Status: Superseded by [ADR-0041](0041-frontend-architecture.md)
- Date: 2026-12-16

Every value has one owner: domain store, URL or component; no feature stores and no feature API. Names in older texts: `core/realtime` is now `core/channels`, `RealtimeChannels` is `ChannelRegistry`, `ScadaLink` is `ConnectionStore`, the `TagStore` of the frontend is `TelemetryStore`.

The full text, with options, measurements and deviations, is in git: `git show 6172ba6:docs/decisions/0028-frontend-data-flow.md`.
