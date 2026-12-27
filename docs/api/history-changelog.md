# history API changelog

Changes of the `history` OpenAPI document (`scada/openapi/ScadaLab.Scada_history.json`), the REST API of the History module (ADR-0042). Versions follow ADR-0018. The version in C# is `HistoryApi.Version`.

# [1.1.0] - 2026-12-27

- A span has `mean`: the mean of its values, each weighed by how long it held. Equal to `min` and `max` when it was one value, `null` exactly when they are.

# [1.0.0] - 2026-12-26

- `GET /api/v1/history/tags/{name}?from&to&points`: what a tag was during a range of time, as `spans`.
- A span is a time during which the quality did not change, with the lowest and the highest value. Both are `null` when there was no value.
- Where no span is, nobody was collecting: the value is unknown, neither 0 nor the last one.
- Up to `points` changes come one by one, `min` equal to `max`. Above that, short neighbours of the same quality are merged; a peak, a change of quality and a gap always stay visible. There can be more spans than `points`.
- 400: `to` is not after `from`, or `points` is outside 1 to 5000. 404: neither the history nor the SCADA knows the tag. 503: the history file cannot be read; live data is not affected.
