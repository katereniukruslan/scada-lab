# Sources: wind-turbine

| Source | Type (primary / explanation / implementation / tool / data / screens) | Date viewed | Note |
| --- | --- | --- | --- |
| [Penn State AERSP 583: Wind Turbine Aerodynamics — power curve](https://www.e-education.psu.edu/aersp583/node/470) | explanation | 2026-12-13 | Regions of the power curve of a pitch-controlled turbine: below cut-in, ramp-up, rated, cut-out. Used for `PowerCurve` |
| [OpenLearn (The Open University) — wind turbine operation](https://www.open.edu/openlearn/ocw/mod/oucontent/view.php?id=73763&section=6) | explanation | 2026-12-13 | Cut-in speed and the operating range between cut-in and shut-down |
| [arXiv 2410.14681 — wind power forecasts in Germany](https://arxiv.org/pdf/2410.14681) | explanation | 2026-12-13 | Describes the power curve as four regions with cubic growth between cut-in and rated speed |
| [University of Worcester, Turbine Control worksheet](https://colin-price.wbs.uni.worc.ac.uk/Courses_2022_23/Comp3402/Unit2_Wind_Turbines/Worksheets/Turbine_Control_Rev.pdf) | explanation | 2026-12-13 | Worked example values: cut-in 4 m/s, rated 11.7 m/s, cut-out 25 m/s — for comparison with our 3 / 12 / 25 |
| IEC 61400-12-1 (power performance measurements) | primary | — | Paid standard; how real power curves are measured. Not needed for the stage 0 model |
| [Ornstein–Uhlenbeck process](https://en.wikipedia.org/wiki/Ornstein%E2%80%93Uhlenbeck_process) (Wikipedia) | explanation | 2026-12-13 | Mean-reverting random process and its exact solution over a time step (mean and variance), used for `WindModel`. Not a validated wind model, a simple choice for a believable signal |
| [Box–Muller transform](https://en.wikipedia.org/wiki/Box%E2%80%93Muller_transform) (Wikipedia) | explanation | 2026-12-13 | Standard normal numbers from two uniform ones; .NET has no built-in normal generator |
