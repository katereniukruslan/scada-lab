# alarms API changelog

Changes of the `alarms` OpenAPI document (`scada/openapi/ScadaLab.Scada_alarms.json`), the REST API of the alarms in the Operations module (ADR-0043). Versions follow ADR-0018. The version in C# is `AlarmsApi.Version`; the hub has [its own](alarms-hub-changelog.md).

# [3.0.0] - 2027-01-01

- Breaking change to acknowledgement. A missing, zero or negative occurrence number returns 400. A different positive occurrence of a known alarm still returns 409. Never acknowledge zero, the initial value before an alarm has ever been raised (ALARM-1).
- The current list publishes positive Int64 values for `sequence` and `number`. The HMI rejects a list containing a counter above 9,007,199,254,740,991 because JavaScript could compare two distinct counters as equal.

# [2.0.0] - 2027-01-01

- Breaking change to `GET /api/v1/alarms`. Each occurrence has a required `state` discriminator. Active states `Unacknowledged` and `Acknowledged` omit `endedAt`. Only `ReturnedUnacknowledged` carries a required end timestamp. `Normal` is internal. The log, acknowledgement request and routes are unchanged.
- Deploy with the updated HMI and reload older tabs. The updated HMI also reads the previous active shape with `endedAt: null`.

# [1.1.0] - 2026-12-29

- `GET /api/v1/alarms/log`: every line has `user`, the name of who acknowledged. `null` when it was no person, and for acknowledgements from before the SCADA had users. The server takes it from the session (ADR-0044).

# [1.0.0] - 2026-12-27

- `GET /api/v1/alarms`: every alarm that asks for something, active or over and not acknowledged, with a `sequence`. 503 in the first second after a start: an empty list would say that all is well.
- `POST /api/v1/alarms/{id}/acknowledge` with the `number` the operator saw. 204; the new list comes through the hub. 404: no such alarm. 409: the alarm was raised again or became worse since, the operator has to look first. The same number twice is no error.
- `GET /api/v1/alarms/log?before&limit`: what happened, the newest first. `before` is the `id` of the last line of the page before. 503: the file cannot be read; the alarms themselves still work.
