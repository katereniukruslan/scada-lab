# Public data

Status: Collecting · Date: 2026-12-13

Facts in this note come from a first overview and are **not verified yet**: licences, rate limits, dataset contents and API versions are marked "to verify" and are checked against the source's own terms page when the stage that needs them starts. Nothing is downloaded until then.

## 1. What it is and why

Open data from the real world that makes the virtual plant believable: real wind for the simulator, signal lists and alarm codes from real wind farm SCADA systems, and the state of the Polish and European power system. The SCADA still does not know its source is a simulator; these data feed the simulator and the Lab layer, not the acquisition path.

Web analogy: our synthetic wind is a mock API; a real SCADA dataset is a recorded production traffic dump (like a HAR file) used for replay; a weather API is a third-party API that only a backend service calls, never the browser and never the "device".

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Hub-height wind speed | `WindSpeed` | Wind speed at the height of the turbine rotor hub, which drives the power curve; ground-level wind is lower. Weather APIs give wind at several heights (to verify which) | No — when the weather source appears (after stage 1) |
| 10-minute SCADA data | — | Wind farm SCADA archives usually store statistics per 10 minutes (mean, min, max, standard deviation) rather than every second (to verify per dataset) | No — only for the replay mode (stage 5) |
| Curtailment | `Curtailment` (candidate) | The grid operator orders a plant to reduce output, e.g. because of surplus power in the system; the plant follows a power limit `Setpoint`. Polish term and the exact PSE procedure — to verify | No — stage 6 |
| Weather source | `WeatherSource` (candidate) | Where the simulator's wind comes from: synthetic model or an external API; it has its own quality like any signal | No — after stage 1 |
| Replay | — | Feeding the simulator recorded real data instead of the synthetic model | No — stage 5 |
| Attribution | — | Most sources are CC BY: the stand must name every data source (to verify per source) | — |

## 3. How it appears in our project

| Source | What it gives | Stage | How it is used |
| --- | --- | --- | --- |
| Kelmarsh, Penmanshiel, Hill of Towie (open wind farm SCADA datasets) — signal list | Real signals of a wind turbine, units and ranges | 1 (8 turbines, larger register map) | Compare with `docs/research/wind-turbine/` and make the register map realistic. Other turbine models than ours: use for signal names, shapes and ranges, not to validate our 3.6 MW curve |
| Same — alarm and event logs | Real alarm codes and frequencies | 4 (protection, events, alarms) | Realistic alarm list and an "alarm flood" scenario |
| Same — replay | A real year instead of synthetic wind | 5 (historian, trends) | Replay mode in the simulator; one turbine, one year, not the whole archive |
| Open-Meteo (weather API) | Real wind forecast and archive for a real location | After stage 1, optional | A fictional wind farm placed at a real point (e.g. the Baltic coast); hourly wind from the API + second-level fluctuations from our Ornstein–Uhlenbeck model |
| PSE (Polish TSO) reports API | National wind and solar output; curtailment notices | 6 (dispatcher sets a power limit, OPS-08) | Scenario "the grid operator orders a reduction"; a "Power system now" panel |
| ENTSO-E Transparency Platform | Load, generation by type, day-ahead prices, cross-border flows | 5 (reports: revenue), 6–7 | Prices for revenue reports; context panels |
| Energy-Charts (Fraunhofer ISE) | European generation, prices, grid frequency | 7 (frequency control) | Real grid frequency for frequency-response scenarios |

**Architecture consequence.** The simulator lives in the `field` network without internet access (ADR-0005). An external API is therefore read by a separate small service with outbound access that passes values to the simulator over an internal network. Weather is the physical world (level 0), not part of the equipment, so a separate service fits. This changes network isolation and needs its own ADR when it is built.

**Rules for any external source:**

- The stand never depends on a foreign API: responses are cached, and if the API is unavailable the simulator falls back to synthetic wind.
- The source is shown honestly: synthetic wind or an unavailable API is visible on screen with its own quality, like any other signal (architecture rule 2).
- A "Data sources" line on the stand names every source with its licence.
- Large archives are never committed: a small extract or a download script with a checksum, the data itself outside git.

**Simplifications:** real data feed only the wind or the grid context; aerodynamics and wake effects are still not modelled (concept, "Simplifications").

## 4. How to verify

Before using a source, at the start of its stage:

- licence and terms of use on the source's own page, including non-commercial limits and attribution text;
- rate limits and whether an account or token is needed;
- the dataset's actual contents: turbine model, period, signal list, sampling interval;
- one manual request or download of one file, recorded in `sources.md` with the date.

## 5. Open questions

- [ ] Open-Meteo: licence (CC BY 4.0?), request limits for non-commercial use, available wind heights, historical archive — to verify on its terms and docs pages.
- [ ] Kelmarsh, Penmanshiel, Hill of Towie: exact Zenodo records, licence, turbine models, years, which signals and alarm logs are included — to verify at stage 1. Kelmarsh done 2026-12-19 (see sources.md); Penmanshiel and Hill of Towie open.
- [ ] PSE API: current base URL and version, which report gives wind output, whether curtailment notices are published in machine-readable form — to verify at stage 6.
- [ ] ENTSO-E: how API access is granted (token), and which datasets may be republished — to verify before stage 5.
- [ ] Energy-Charts: licence and current API rate limits; whether grid frequency is available through the API — to verify at stage 7.
- [ ] Is a portfolio project "non-commercial" under each source's terms — read each licence, do not assume.
