# 0009. Storage: none in stage 0, SQLite from stage 1, TimescaleDB in stage 5

- Status: Accepted
- Date: 2026-12-12

## Context

Stage 0 has no history. Stage 1 needs turbine reference data, alarms with acknowledgement and a few hours of trends. Stage 5 needs month-long trends with aggregation.

## Decision

- Stage 0: in-memory only.
- Stage 1: SQLite via EF Core — single file, no extra container, enough for the learning volume.
- Stage 5: PostgreSQL + TimescaleDB for time series (continuous aggregates); switching mostly means changing the EF Core provider for relational data.

## Consequences

- Keep time-series access behind a repository interface so the History context can switch storage.
- SQLite is single-writer: batch inserts from the acquisition loop.
