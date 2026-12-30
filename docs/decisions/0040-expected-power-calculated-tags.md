# 0040. Expected power: the server calculates it, the result travels as tags

- Status: Accepted
- Date: 2026-12-24

## Context

1,500 kW is fine at 7.5 m/s and a problem at 12 m/s, so fixed limits on a scale say nothing. The indicator needs zones that move with the wind.

## Decision

A module `ScadaLab.Operations`, where alarms will live, calculates three tags per turbine and gives them back to Acquisition through `ICalculatedTags`:

| Tag | Meaning |
| --- | --- |
| `ExpectedPower` | kW from the power curve of the type at the current wind |
| `ExpectedPowerMin` | 15 % below it: the lowest power that is still normal |
| `OverPower` | 0; 1 above rated power (warning); 2 above the maximum of the type (critical) |

- **Too little and too much are different things.** Too little is lost energy: neutral colours, no text. Too much loads the turbine beyond its rating: yellow, then red, with words.
- **No power, no zones.** At 0 kW the scale is empty, whatever the wind, so Overview shows at a glance which turbines work. No text: why one stands is for its own screen. An unreliable 0 does not count as stopped.
- **Quality comes from the input:** a calculated tag is as good and as old as the wind or power behind it. Without a wind there is no value, not 0.
- **15 %** is one of the two constants usual in ice loss studies ([IEA Wind TCP Task 19](https://iea-wind.org/task19/t19icelossmethod/)). Using it for any shortfall is our simplification; it is a setting.
- **The maximum, 110 % of rated, is our assumption:** the turbines are fictional. For a real one it comes from the manufacturer.
- **The power curve belongs to the turbine type** in the plant structure: ten points from the table of ADR-0030, at most 0.7 % of rated power away from it.

## Rejected

- **In the browser:** every client, and later alarms and reports, would repeat the rule.
- **An endpoint and hub of its own:** a second live path with its own snapshot and recovery.
- **Low power in alarm colours:** built and dropped the same day. An alarm is something "requiring a timely response" ([ISA](https://www.isa.org/web/acom/article/alarm-management-questions-that-everyone-asks)), and lost energy is not a danger.

## Consequences

- This is not an alarm yet: no list, no acknowledgement, no delay, so a short gust turns yellow and back.
- An empty scale does not say whether the wind is missing or the turbine is stopped: the wind speed on the tile does. The reason needs a `TurbineMode` tag.
- Nothing in the contract tells calculated tags from measured ones, and nothing checks that a configured tag does not use a calculated name.
