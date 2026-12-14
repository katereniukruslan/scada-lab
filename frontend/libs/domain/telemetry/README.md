# domain-telemetry

The telemetry domain as pure TypeScript (ADR-0021): tag values with quality and time, snapshot + sequence + deltas (ADR-0006). No Angular, no RxJS, no transport: the app's `core/telemetry` wraps it in signals and talks to the server.

Tags: `type:domain`, `scope:telemetry`. Import it as `@scadalab/domain/telemetry`.
