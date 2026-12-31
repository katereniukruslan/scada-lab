# Documentation map

Most of these files are looked up, not read. Four are enough to understand the project:

1. [Concept](concept/01-concept.md): what is built, in which stages, how a stage is accepted.
2. [System overview](system-overview.md): processes, protocols, what each part sees when another fails.
3. [Decisions](decisions/README.md): the six to read first are marked there.
4. [Scenarios](lab/scenarios.md): cause a fault, predict, watch.

## Kept current

These describe the system as it is. If one disagrees with the code, it is a bug: fix it in the same change.

| Question | File |
| --- | --- |
| How do I run or check something | [COMMANDS.md](../COMMANDS.md), [dev-environment.md](dev-environment.md) |
| What is it called | [Ubiquitous language](concept/02-ubiquitous-language.md) |
| Where does frontend code go | [frontend-architecture.md](frontend-architecture.md) |
| How is frontend code written, how is a form made | [frontend-code-style.md](frontend-code-style.md), [frontend-forms.md](frontend-forms.md) |
| How do data reach a screen, by layer and domain | [frontend-data-flow.md](frontend-data-flow.md) |
| What is always true, and what holds it | [invariants.md](invariants.md) |
| What is in the registers | [modbus-map.md](modbus-map.md) |
| What changed in an API | [REST telemetry](api/telemetry-changelog.md), [telemetry hub](api/telemetry-hub-changelog.md), [plant structure](api/plant-structure-changelog.md), [history](api/history-changelog.md), [alarms](api/alarms-changelog.md), [alarms hub](api/alarms-hub-changelog.md), [Lab](api/lab-changelog.md) |
| What is done, what is next | [plan/stage-0.md](plan/stage-0.md), [plan/stage-1.md](plan/stage-1.md), [plan/process.md](plan/process.md) |
| How is stage 0 accepted | [lab/acceptance-stage-0.md](lab/acceptance-stage-0.md) |
| What is not decided | [open-questions.md](open-questions.md), [questions-for-expert.md](questions-for-expert.md) |
| Which defects are known | [lab/ai-review-findings.md](lab/ai-review-findings.md) |

## Decisions

The [decisions](decisions/README.md) and why they were made. When one changes in a detail, its text is corrected; when it is replaced, a new one supersedes it.

## References

[HMI references](concept/04-hmi-references.md).

## Learning

[Research by topic](research/README.md). The learning plan, the journal and the hosting notes are personal and not in the repository.

## Keeping it small

- **Length.** An ADR has at most about 400 words, another document about 2,000. Longer on purpose: the concept, the glossary, the scenarios, the open questions, research notes, and ADR-0002, whose examples specify the tests.
- **One fact, one place.** Other files link to it. Which place: the tables above.
- **Not every choice is an ADR.** The rule is in [decisions/README.md](decisions/README.md).
- **Do not describe what the code says.** Folder lists, signatures and defaults go stale first.
- A new document needs a row here. If no row fits, it probably belongs in an existing file.
