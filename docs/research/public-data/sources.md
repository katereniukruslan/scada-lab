# Sources: public data

All entries come from a first overview on 2026-12-13 and are **not verified**: the licence, limits and contents are checked on each source's own page before use (`notes.md`, section 4). Exact dataset records are filled in when verified.

| Source | Type (primary / explanation / implementation / tool / data / screens) | Date viewed | Note |
| --- | --- | --- | --- |
| [Open-Meteo](https://open-meteo.com/) — weather forecast and historical weather API | data | — | Wind at several heights, no API key for non-commercial use (to verify: limits, licence, attribution). Stage: after 1 |
| Kelmarsh wind farm SCADA data, [Zenodo, DOI 10.5281/zenodo.16807551](https://doi.org/10.5281/zenodo.16807551) (v4) | data | 2026-12-19 | Verified: CC-BY-4.0 (Cubico), 6 × Senvion MM92, 10-min SCADA and status/event logs 2016–2024, signal mapping. First use: `docs/research/wind-turbine/signal-list.md`. Stage 1 (signals), 4 (alarms), 5 (replay) |
| Penmanshiel wind farm SCADA data, published on [Zenodo](https://zenodo.org/) | data | — | Same kind of dataset, a larger farm (to verify). Stages 1, 4, 5 |
| Hill of Towie wind farm data, published on [Zenodo](https://zenodo.org/) | data | — | 10-minute statistics and SCADA alarm logs (to verify). Stages 1, 4, 5 |
| PSE reports API (`api.raporty.pse.pl`) | data | — | National wind and solar output; curtailment information (to verify: version, reports, machine-readable notices). Stage 6 |
| [ENTSO-E Transparency Platform](https://transparency.entsoe.eu/) | data | — | Load, generation by type, prices, flows; API token on request (to verify: access procedure, reuse terms). Stages 5–7 |
| [Energy-Charts](https://www.energy-charts.info/) (Fraunhofer ISE), API `api.energy-charts.info` | data | — | Generation, prices, grid frequency (to verify: licence, rate limits). Stage 7 |
