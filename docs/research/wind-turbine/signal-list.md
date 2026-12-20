# Wind turbine signal list (first pass, from Kelmarsh 2016)

Status: Collecting · Date: 2026-12-19

Real signals of a 2 MW-class turbine with units and ranges, to make the simulator's register map and value ranges realistic. Source: [Kelmarsh v4], the 10-minute SCADA export of 6 × Senvion MM92 (2,050 kW, rotor 92 m, hub 68.5–78.5 m), 2016 file (data from 2016-01-03), 6 turbines together. CC-BY-4.0, attribution: Cubico Sustainable Investments Ltd. The data files are not in the repository; only the statistics below.

How the numbers were made (reproduce with `experiments/kelmarsh-stats/run.sh`): every 10-minute mean column of the six `Turbine_Data_*` files, `NaN` skipped, then min, 1st, 50th, 99th percentile and max over all rows. p1–p99 is the "normal" range; min and max show outliers and sensor faults. The values are 10-minute means: a 1 s signal (our tick) spreads wider. The signal mapping file of the dataset names each signal as the turbine manufacturer calls it, and several are marked "1s" there, so the turbine controller itself works with second-level values.

Grouping by IEC 61400-25 logical node is our proposal for structure, not the standard's data names (those are still to verify, see `notes.md`).

## Signals

| Group (logical node, proposed) | Signal (Kelmarsh name) | Unit | p1 – p50 – p99 | Min / max, remarks |
| --- | --- | --- | --- | --- |
| Turbine (`WTUR`) | Power | kW | −4.5 – 322 – 2,015 | −17.7 / 2,072. Negative = own consumption at standstill. The mapping file says kWh, the data file says kW: the mapping is wrong |
| Turbine | Reactive power | kvar | −546 – −131 – 548 | −827 / 933 |
| Turbine | Power factor (cos φ) | — | −0.98 – −0.87 – 1.00 | Sign convention of the export not documented — to verify |
| Turbine | Apparent power | kVA | 0.5 – 360 – 2,051 | max 2,187 |
| Turbine | Energy export counter | kWh | 1.1 M – 2.5 M – 4.7 M | Monotonic counter; its start point is not documented |
| Turbine | Turbine power setpoint | kW | — | In the mapping, not in the 2016 file |
| Rotor (`WROT`) | Rotor speed | rpm | 0 – 10.1 – 15.2 | max 49.9: an outlier |
| Rotor | Blade angle (pitch) A, B, C | ° | 0 – 0.02 – 90.0 | 0° = working, 90° = feathered (stopped). Max 356–360°: values wrap around, a sensor or export artefact |
| Rotor | Hub temperature | °C | 12.2 – 21.0 – 31.0 | |
| Rotor | Pitch motor current axis 1–3, motor temperature 1–3 | A, °C | — | In the mapping, not in the 2016 file |
| Drive train (`WTRM`) | Gearbox speed | rpm | 0 – 1,197 – 1,803 | Generator side of the gearbox |
| Drive train | Gear oil temperature | °C | 33.2 – 55.0 – 59.7 | max 59.9: looks regulated at ~60 °C — to verify |
| Drive train | Gear oil inlet temperature | °C | 25.1 – 51.7 – 58.6 | |
| Drive train | Front / rear (main) bearing temperature | °C | 33.9 – 68.8 – 75.1 / 33.3 – 67.4 – 73.4 | |
| Drive train | Rotor bearing temperature | °C | 17.4 – 27.8 – 36.4 | |
| Drive train | Drive train acceleration | mm/s² | 31 – 56 – 173 | Vibration |
| Drive train | Gear oil pressures, metal particle count | bar, — | — | In the mapping, not in the 2016 file |
| Generator (`WGEN`) | Generator speed | rpm | 0.4 – 1,193 – 1,798 | min −589: artefact |
| Generator | Stator temperature | °C | 38.2 – 61.6 – 78.6 | max 93.1 |
| Generator | Generator bearing front / rear temperature | °C | 26.3 – 40.6 – 48.0 / 29.9 – 40.6 – 47.5 | |
| Converter (`WCNV`) | Converter inlet air temperature | °C | 4.1 – 15.9 – 29.6 | |
| Grid side (`WCNV` / `WTRF`?) | Voltage L1, L2, L3 | V | 397 – 401 – 416 | 0 at grid loss |
| Grid side | Current L1, L2, L3 | A | ~3 – 305 – 1,685 | |
| Grid side | Grid voltage | V | 398 – 403 – 720 | p99 near 720 V: two different values in one column? — to verify |
| Grid side | Grid frequency | Hz | 49.9 – 50.0 – 50.1 | 0 at grid loss |
| Transformer (`WTRF`) | Transformer temperature | °C | 27.0 – 42.5 – 95.6 | max 113 |
| Transformer | Transformer cell temperature | °C | 6.3 – 18.2 – 30.2 | |
| Nacelle (`WNAC`) | Nacelle temperature (inside) | °C | 10.6 – 23.0 – 33.1 | |
| Nacelle | Top box temperature | °C | 18.4 – 26.2 – 33.9 | Probably the control cabinet in the nacelle — to verify |
| Nacelle | Tower acceleration X, Y | mm/s² | — | In the mapping, not in the 2016 file |
| Yaw (`WYAW`) | Nacelle position | ° | 3.6 – 221 – 356 | |
| Yaw | Yaw bearing angle | ° | 3.5 – 221 – 356 | Same as nacelle position here |
| Yaw | Cable windings from calibration point | turns | −1.16 – 0.43 – 1.65 | ±1.97 max; the controller unwinds the cable (stop code 6200 "Cable autounwind") |
| Met (`WMET`) | Wind speed | m/s | 0.97 – 5.74 – 13.6 | max 22.9 (a 10-min mean). Nacelle anemometer, behind the rotor |
| Met | Wind direction | ° | 4.2 – 221 – 356 | |
| Met | Nacelle ambient temperature | °C | 3.2 – 13.6 – 26.0 | 2016, central England |

Not turbine signals: the export also has about 50 columns computed by the secondary SCADA (Greenbyte): availability ("Time-based IEC B.2.2 (Users View)" and others — these names refer to views in IEC 61400-26), lost production by reason, potential power by several methods, capacity factor. They belong to reporting, not to the turbine's register map.

## Status and events

The `Status_*` files are an event log: start, end, duration, status, code, message, a service contract category and an IEC category. 2016, six turbines: 14,019 events.

| Status | Events | Meaning (from the data) |
| --- | --- | --- |
| Informational | 12,549 | Notices, e.g. "Cable panel breaker open" |
| Stop | 751 | The turbine stopped, with a code and a reason |
| Warning | 553 | A condition worth attention, the turbine runs on |
| Communication | 166 | Lost contact between the turbine and the SCADA |

The "IEC category" column is empty for all 2016 events in our run — to verify on a later year (2023–2024) whether it is filled there.

Most frequent stop reasons (count over the year, six turbines):

| Code | Message | Count | Kind |
| --- | --- | --- | --- |
| 710 | Battery test | 258 | Routine self-test |
| 20 / 21 / 25 | Manual stop on site / remote / without login | 117 / 23 / 10 | Operator |
| 6200 | Cable autounwind | 68 | Routine (yaw) |
| 3500 | Grid loss | 33 | Grid |
| 5760 | Hydraulic oil flushing operation | 28 | Routine |
| 3000 / 3110 | Frequency converter not ready / error | 27 / 14 | Fault (converter) |
| 455 | Repeating error BP52 | 19 | Fault (unknown meaning) |
| 8000 | Park master stop | 17 | Command from the park level |
| 4588 / 4510–4540 | Tower oscillation (encoder, X, Y levels) | 17 / 15 | Protection |
| 100 | Safety chain open | 14 | Protection |
| 805 | High rotor speed nacelle | 8 | Protection |
| 3590 / 3585 | Overvoltage / maximum grid frequency | 7 / 3 | Grid |

Some durations in the log are not in `hh:mm:ss` form and were not counted; the counts are complete, the hours are not.

## What this gives the simulator (proposals)

- **Register map grows by logical node:** power, reactive power, rotor and generator speed, pitch, yaw, nacelle wind, a few temperatures (gear oil, generator stator, transformer, nacelle). Ranges from the table, scaled to our 3.6 / 4.2 MW turbines where they depend on size (power, current); temperatures and pitch angles carry over.
- **Modes from real stop reasons:** run, stopped manually (on site, remote), stopped by park command, grid loss, fault (converter, safety chain), routine stops (battery test, cable unwind). A status code register plus a mode register, the way the dataset separates status and code.
- **Communication loss is its own event** in a real log. In our SCADA it is quality `Bad`, not a turbine state (ADR-0002).
- **Kelmarsh as calibration, not as our turbine:** an MM92 is 2 MW; our turbines are 3.6 and 4.2 MW. Shapes, units, event frequencies — yes; power curve — no.
