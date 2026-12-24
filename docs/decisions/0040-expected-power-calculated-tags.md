# 0040. Expected power: the server calculates it, the result travels as tags

- Status: Accepted
- Date: 2026-12-24

## Context

The power indicator on Overview shows how much a turbine gives, but not whether that is enough. 1,500 kW is fine at 7.5 m/s and a problem at 12 m/s, so fixed limits on the scale say nothing. The indicator needs zones that move with the wind. Something has to know the power curve and choose the limit.

## Options considered

Where the calculation is:

1. **In the browser** — no server work; every client repeats the rule, and alarms and reports would need it a second time.
2. **In Acquisition** — it has the values; but it is about collecting them, not about what they mean (ADR-0013).
3. **In a new module Operations** — where alarms will live.

How the result reaches the browser:

1. **An endpoint and a hub of its own** — a typed contract; a second live path with its own snapshot, sequence and recovery (ADR-0006).
2. **Calculated tags** in the existing stream — quality, snapshot, deltas and reconnect already work, and later history records them like any tag.

What the zones say:

1. **Normal, warning, critical in alarm colours** — built first, then dropped the same day. Yellow and red read as a danger or a breakdown; a turbine that gives less power loses energy, it is not in danger. ISA describes an alarm as something "requiring a timely response" ([ISA, alarm management questions](https://www.isa.org/web/acom/article/alarm-management-questions-that-everyone-asks)).
2. **One limit, two neutral colours** — normal and below normal.

## Decision

A module `ScadaLab.Operations` calculates the power every turbine should give at its current wind and publishes calculated tags through a new port of Acquisition, `ICalculatedTags`:

| Tag | Meaning |
| --- | --- |
| `WTG01.ExpectedPower` | kW from the power curve of the turbine type at the current `WindSpeed` |
| `WTG01.ExpectedPowerMin` | the lowest power that is still normal: 15 % below the expected power |
| `WTG01.OverPower` | 0 up to the rated power, 1 above it (warning), 2 above the maximum of the type (critical) |

- **Too little and too much are different things.** Too little is lost energy: neutral colours. Too much loads the turbine more than it is rated for: yellow and red, with words.
- **Two zones above the rated power**: yellow up to `MaxPowerKw` of the turbine type, red above it. They are always there, pale; full colour only when the power is in them, and at critical both are lit. The red zone is 1.5 times as wide as the yellow one, so the scale ends at 125 % of rated: room above the limit, a choice of the display, not a limit. Before, the scale ended at the rated power and 5,000 kW of a 4,200 kW turbine looked like full power. A value above the scale turns the pointer into an arrow up.
- **`MaxPowerKw` is 110 % of rated: our assumption.** The turbines are fictional, so there is no data sheet; a patent on turbine control gives 10 % as an example of a short overpower after a gust ([US 9,719,494](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9719494), seen in search results, not read). For a real turbine it comes from the manufacturer. It is in the REST contract, because the scale needs it.
- **Two zones up to the expected power.** Blue from the minimum to the expected power: normal. Grey below it: less than the wind allows. Their colours never change with the value, and there is no text about it.
- **15 % of the expected power** is one of the two constants usual in ice loss studies, "a constant -15% or -25% clean power curve drop" ([IEA Wind TCP Task 19](https://iea-wind.org/task19/t19icelossmethod/)). Using it for any shortfall, not only ice, is our simplification. It is a setting: `Operations:ExpectedPower:AllowedShortfallPercent`.
- **Quality comes from the input**: a calculated tag is as good and as old as the wind or the power it comes from, with the same reason. Without a wind there is no value, not 0 (architecture rule 2). `source` is the source of the input, so a silent gateway is silent with all its tags (ADR-0002, D9).
- **The power curve belongs to the turbine type in `StationLayout`**: data of the manufacturer. Ten points, computed from the table of ADR-0030, straight lines between them; at most 0.7 % of rated power away from that table. It is not in the REST contract, because no screen reads it.
- **The indicator compares nothing.** It gets the ends of the zones. An unreliable wind, or a wind too low or too high to give power: no zones.

None of this is an alarm yet: no list, no acknowledgement, no delay.

## Consequences

- Operations sees Acquisition and StationLayout; neither knows it. It is the first consumer of the change stream besides the hub.
- The calculated tags are visible on the Tags screen next to the measured ones. Nothing in the contract tells them apart.
- A calculated name must not be used for a tag in the settings; nothing checks this yet.
- A turbine standing still in a good wind does not catch the eye. The turbine itself has to say that it is stopped or tripped: a `TurbineMode` tag, not there yet.
- A short gust above rated power turns yellow at once and back again. A delay comes with the alarms (ISA-18.2).
- Close to cut-in the normal zone is only a few kW wide, and a gust moves the power out of it. Without a colour change this disturbs nobody.
- After a storm stop a real turbine waits for the re-cut-in wind speed; the curve does not know that.
- Verify: with the farm running, expected and actual power differ by less than 1 % of rated power (seen 2026-12-24: 0.7 %). Below normal: scenario S-18.
