# Invariants

What is always true in this system, whatever fails. Only rules whose breach would mislead an operator, let somebody act who may not, or send a wrong command. Everything else belongs to an ADR or a test.

- **The number is the link.** Code and tests name it (`TAG-1`, in a C# name `TAG_1`), so a search finds the rule, its code and its proof. A number is never used again.
- **Why** a rule exists is in its source, the words are in the [glossary](concept/02-ubiquitous-language.md).
- **Held by**, from strong to weak: *type* (does not compile), *constructor* (cannot be created), *server* (refused), *test*, **review** (nothing but attention). A new rule takes the strongest one it can have at a reasonable price.
- `node scripts/check-invariants.mjs` fails when a rule has no test, or when code names a rule that is not here. It does not judge whether the test is a good one. Rules held by **review** and **not held** ones need no test: they are the weak places.

## Tag values

| # | Always true | Source | Held by |
| --- | --- | --- | --- |
| `TAG-1` | No value ⇒ `Bad` | ADR-0002 | Constructor; type in the HMI |
| `TAG-2` | `Good` ⇒ a finite value | ADR-0002 | Follows from `TAG-1` and `TAG-3`; type in the HMI |
| `TAG-3` | A value is never NaN or infinity | ADR-0002 | Constructor, in the HMI too |
| `TAG-4` | No value ⇔ no timestamps | ADR-0002 | Constructor; type in the HMI |
| `TAG-5` | Going `Bad` because of the link changes neither value nor timestamps | ADR-0002 | Test with random sequences |
| `TAG-6` | Timestamps are UTC | ADR-0002 | Constructor |
| `TAG-7` | `Good` ⇔ reason `None` | ADR-0002 | Constructor; type in the HMI |
| `TAG-8` | A calculated value is never better than what it was calculated from | ADR-0040 | Test |
| `TAG-9` | Only a `Good` value is used for a decision | ADR-0002 | Type in the HMI: the others have `last`, not `value` |

## Live data and history

| # | Always true | Source | Held by |
| --- | --- | --- | --- |
| `LIVE-1` | An old value is not taken for a live one in code | ADR-0041 | Type: `stale` has `last`, not `value` |
| `LIVE-2` | An old value looks old on the screen | ADR-0041 | Test for `*hmiLoaded`; **review** where a value is drawn without it |
| `LIVE-3` | "Nothing came" never looks like "there are none" | ADR-0041 | Type; test |
| `LIVE-4` | A lost change is noticed, and everything is read again | ADR-0006 | Test |
| `HIST-1` | Time in which nobody was collecting is a gap, never the last value | ADR-0042 | Test |

## Alarms

| # | Always true | Source | Held by |
| --- | --- | --- | --- |
| `ALARM-1` | An acknowledgement counts only for the occurrence the operator saw | ADR-0043 | Server returns 409 on replacement. Screen tests cover focus, mouse targeting before and during a press, and touch across refresh. [Chrome verification](plan/frontend-improvements.md#a3-native-interaction-alarm-1) |
| `ALARM-2` | Missing data neither raises nor ends an alarm about power | ADR-0043 | Test |
| `ALARM-3` | An alarm nobody acknowledged stays in the list, also when it is over | ADR-0043 | Test |

## Access and commands

| # | Always true | Source | Held by |
| --- | --- | --- | --- |
| `ACCESS-1` | Every endpoint and hub asks for a permission, except the session | ADR-0044 | Server: closed by default; test over all endpoints |
| `ACCESS-2` | A refused action is not carried out, and is written down | ADR-0044 | Server; test |
| `ACCESS-3` | "The session is not known" is not "nobody": a failure throws no operator out | ADR-0044 | Test |
| `ACCESS-4` | When a session ends, its links close and its values leave the screen | ADR-0044 | Test |
| `CMD-1` | A command is never repeated by itself | [Data flow](frontend/data-flow.md#when-something-fails) | Tests for acknowledgement and Lab commands |
| `CMD-2` | One click sends one command, until its result is known | [Buttons](../frontend/.agents/skills/hmi-angular/SKILL.md#buttons) | Test, for the acknowledgement and the Lab |
| `CMD-3` | Acknowledgement requires the same occurrence still awaiting acknowledgement in the current alarm list. Lab commands require a reachable simulator in the current Lab list | [Data flow](frontend/data-flow.md#alarms) | Screen and store tests. Decide equipment command requirements before stage 2 |
