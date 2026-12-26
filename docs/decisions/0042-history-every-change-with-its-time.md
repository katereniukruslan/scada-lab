# 0042. History: every change with its own time, and a gap where nobody was collecting

- Status: Accepted
- Date: 2026-12-26

## Context

Trends, alarms and the energy report need the past, and today a restart of the SCADA loses it. ADR-0009 chose SQLite through EF Core. Left to decide: what a row means, and how the past stays as honest as the live screen (ADR-0002).

Two traps. Acquisition reports by exception (ADR-0006), so silence means "unchanged". And a tag that goes `Bad` keeps the timestamps of its last value (ADR-0002, I5), so they do not say when the link was lost.

## Decision

A module `ScadaLab.History`, a project of its own (ADR-0013). It reads `ITagValues` like the hub does; Acquisition does not know it.

- **A row is one change:** tag, `ChangedAt`, value or none, quality, reason, `SourceTimestamp`. It holds until the next row of the tag.
- **`ChangedAt` is new in `TagChange`,** set by the tag store under its lock. It is the time axis; `SourceTimestamp` stays as data.
- **A collection period** (`StartedAt`, `LastSeenAt`) says when History was collecting. No row holds beyond the end of its period: between two periods there is a gap, not the last value. A server that stood still for more than 10 s (a paused container, a sleeping laptop) starts a new period too.
- **At the start of a period** every tag gets a row from the snapshot, after subscribing.
- **One transaction a second.** After a crash at most about the last second is missing.
- **A failed write never touches live data.** The batch is tried again; after 60 s it is dropped, the period ends and a new one starts, so the loss is a visible gap.
- **All tags, no deadband.** 8 turbines with 4 changing tags are about 32 rows a second, 2.8 million a day.
- **Kept for 48 hours,** a setting: the report of yesterday needs all of yesterday.
- **Time is stored as UTC milliseconds in an integer:** the SQLite provider does not compare `DateTimeOffset` in SQL ([EF Core](https://learn.microsoft.com/ef/core/providers/sqlite/limitations)).
- The file is in a Docker volume (NFR-03), on a local disk: WAL does not work over a network file system ([SQLite](https://www.sqlite.org/wal.html)).

## Rejected

- **A sample of every tag every second:** simple charts, but it repeats what has not changed and hides a change between two samples.
- **Rows without periods:** a server stopped overnight would show the evening's power until morning.
- **The time of the write as the time of the change:** late by the length of a batch, by more when the disk is slow.
- **The recording of LAB-09 in the same store:** it also holds frames and operator actions, and is kept on purpose. Decided separately.

## Consequences

- A chart draws steps, not slopes, and asks for the last row before its left edge.
- The queue between the tag store and History is unbounded; 60 s limits it.
- Deleting old rows does not shrink the file, SQLite uses the space again.
- A row takes about 111 bytes with its indexes: 0.3 GB a day for 8 turbines (2026-12-26). To measure: 1,000 changes a second (NFR-04).
