# Wind turbine

Status: Collecting · Date: 2026-12-13

Collected so far: the power curve, for the stage 0 model. Modes, signals, faults and power limitation follow in stage 1.

## 1. What it is and why

A wind turbine turns the kinetic energy of the wind into electrical power. For the SCADA the key relation is the power curve: how much active power the turbine gives at a given wind speed. It is the core of the simulator's turbine model.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Power curve | `PowerCurve` | Active power as a function of hub-height wind speed | Yes (2026-12-13) |
| Cut-in speed | `CutInMs` | Wind speed below which the turbine gives no power | Within "Power curve" |
| Rated speed | `RatedMs` | Wind speed at which the turbine reaches rated power | Within "Power curve" |
| Cut-out speed | `CutOutMs` | Wind speed from which the turbine stops to protect itself | Within "Power curve" |
| Rated power | `RatedPowerKw` | The maximum continuous active power of the turbine | Glossary "Power" (rated) |
| Pitch | — | Rotating the blades to spill excess wind in the rated region | No — stage 1 (modes) |

## 3. How it appears in our project

`simulator/ScadaLab.Simulator/Turbine/PowerCurve.cs`, four regions [Penn State AERSP 583]:

| Wind, m/s | Region | Power |
| --- | --- | --- |
| < 3 | Below cut-in | 0 |
| 3–12 | Ramp-up | `P_rated · (v³ − v_in³) / (v_rated³ − v_in³)` |
| 12–25 | Rated | 3,600 kW |
| ≥ 25 | Cut-out | 0 |

- Power grows roughly with the cube of wind speed, because the kinetic energy flow of the air through the rotor is proportional to v³ [arXiv 2410.14681].
- The normalised cube is our choice: it gives exactly 0 at cut-in and exactly rated power at rated speed, without air density, rotor area or Cp.
- 3 / 12 / 25 m/s are typical values, not the datasheet of a real model; a teaching example uses 4 / 11.7 / 25 [Worcester].

Wind: `simulator/ScadaLab.Simulator/Weather/WindModel.cs`, an Ornstein–Uhlenbeck process — a random signal pulled back to its mean (8 m/s, spread 2 m/s, correlation time 60 s, all in `appsettings.json`). The exact update over a step is used, so the statistics do not depend on the tick period [Ornstein–Uhlenbeck process].

Simplifications (→ concept, "Model simplifications"):

- ideal cubic shape instead of a measured curve;
- no restart hysteresis after cut-out;
- wind is a generic random process, not fitted to measured wind; no daily cycle or weather fronts; values below 0 are clipped.

## 4. How to verify

`dotnet test`: `PowerCurveTests` checks the four regions and their edges (2.9, 3, 12, 24.9, 25 m/s), one point inside the cubic region (7.5 m/s ≈ 835.714 kW), monotonic growth from cut-in to rated, and that an impossible wind speed throws instead of returning 0. `WindModelTests` checks repeatability with a seed, the exponential return to the mean without randomness, the long-run mean and spread, and that the wind never goes negative.

## 5. Open questions

- [ ] Restart hysteresis: real turbines are said to restart only when the wind drops well below cut-out speed — to verify the typical restart speed in datasheets or the Kelmarsh/Hill of Towie data (`docs/research/public-data/`).
- [ ] Datasheets of 2–3 real 3–4 MW models: cut-in, rated and cut-out speeds (05-research-collection.md).
- [ ] Signal list, operating modes, faults and power limitation — stage 1.
