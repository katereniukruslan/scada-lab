# Documentation map

Most of these files are looked up, not read. Four are enough to understand the project:

1. [Concept](concept/01-concept.md): what is built, in which stages, how a stage is accepted.
2. [System overview](system-overview.md): processes, protocols, what each part sees when another fails.
3. [Decisions](decisions/README.md): the five to read first are marked there.
4. [Scenarios](lab/scenarios.md): cause a fault, predict, watch.

## Kept current

These describe the system as it is. If one disagrees with the code, it is a bug: fix it in the same change.

| Question | File |
| --- | --- |
| How do I run or check something | [COMMANDS.md](../COMMANDS.md), [dev-environment.md](dev-environment.md) |
| What is it called | [Ubiquitous language](concept/02-ubiquitous-language.md) |
| Where does frontend code go | [frontend-architecture.md](frontend-architecture.md) |
| What is in the registers | [modbus-map.md](modbus-map.md) |
| What changed in an API | [REST telemetry](api/telemetry-changelog.md), [telemetry hub](api/telemetry-hub-changelog.md), [station layout](api/station-layout-changelog.md), [Lab](api/lab-changelog.md) |
| What is done, what is next | [plan/stage-0.md](plan/stage-0.md), [plan/process.md](plan/process.md) |
| What is not decided | [open-questions.md](open-questions.md), [questions-for-expert.md](questions-for-expert.md) |
| Which defects are known | [lab/ai-review-findings.md](lab/ai-review-findings.md) |

## Written once

True on their date and not rewritten later; an older name or number in them is not a mistake.

- [Decisions](decisions/README.md): changes go under "Deviations".
- [API contract predictions](lab/api-contract-predictions.md): predicted before the first endpoint, then compared.

## Drafts and plans for later

[Screens and routes](frontend-screens.md), [architecture notes](architecture-notes.md), [hosting](deployment.md), [HMI references](concept/04-hmi-references.md).

## Learning

[Domain learning plan](concept/03-domain-learning-plan.md), [what to collect](concept/05-research-collection.md), [research by topic](research/README.md), [journal format](journal/README.md).

## Keeping it small

- **One fact, one place.** Other files link to it. Which place: the tables above.
- **Not every choice is an ADR.** The rule is in [decisions/README.md](decisions/README.md).
- **Do not describe what the code says.** Folder lists, signatures and defaults go stale first.
- A new document needs a row here. If no row fits, it probably belongs in an existing file.
