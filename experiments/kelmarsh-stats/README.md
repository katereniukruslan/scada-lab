# Kelmarsh statistics

Signal ranges and event statistics of a real wind farm, for `docs/research/wind-turbine/signal-list.md`.

- Data: [Kelmarsh wind farm data](https://doi.org/10.5281/zenodo.16807551), 6 × Senvion MM92, Cubico Sustainable Investments Ltd, CC-BY-4.0. Downloaded into `data/`, never committed.
- Tools: Node only, no packages; `curl` and `unzip` for the download.

```bash
experiments/kelmarsh-stats/run.sh                               # 2016, ~100 MB download, ~550 MB unpacked
experiments/kelmarsh-stats/run.sh Kelmarsh_SCADA_2023_5961.zip  # another year, ~700 MB download
```

Expected: `data/<archive>/status.md` and `data/<archive>/ranges.md`. For 2016: 14,019 events (12,549 Informational, 751 Stop, 553 Warning, 166 Communication); `Power (kW)` p50 ≈ 322, p99 ≈ 2,015.

Limits: `ranges.mjs` keeps all values of a column in memory (fine for one year); `status.mjs` counts only durations in `hh:mm:ss` form, so some stop hours are missing.
