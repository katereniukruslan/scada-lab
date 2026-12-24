# 0024. Scenario engine: faults in the field, a runner outside the SCADA, checks through the public API

- Status: Proposed, to accept at the start of stage 1; network faults moved to ADR-0031
- Date: 2026-12-15

## Context

Scenarios are cards run by a script and checked by eye. That cannot chain steps on a time line, nor check a run automatically. A fault must happen in the field and never inside the SCADA (LAB-05).

## Proposal

A runner outside the SCADA, a .NET console program whose code also runs from xUnit, so one scenario is a manual lab and an integration test.

- **It acts on the field:** controller faults and wind through the simulator's service port (ADR-0032), network and power in Containerlab (ADR-0031).
- **It checks from outside:** `GET /api/v1/tags`, later the screen through Playwright. Never the internals of the SCADA.
- **A scenario is a JSON file:** steps with times, and expectations.

  ```json
  { "id": "S-03", "seed": 42,
    "steps":  [{ "at": "10s", "sim": { "freeze": true } }],
    "expect": [{ "after": "10s", "within": "5s", "tag": "WTG01.ActivePower", "quality": "Uncertain" }] }
  ```

- **Real time,** 30–60 s a scenario, so real timeouts are tested. Accelerated time stays in unit tests.
- **Every scenario sets a seed;** without it a failure cannot be repeated.

## Rejected

- **A test switch inside Acquisition:** it tests a SCADA that knows it is tested, and puts lab code in the product.
- **Shell scripts with start flags,** as today: no steps while the system runs, no automatic checks.

## Consequences

- Order: S-02 and S-03 as files, then the runner in CI, then invariants checked on every run ("Bad never looks like a normal value"), then the screen.
- Playwright needs consent at its step.
- Open: network faults in CI, where Containerlab does not run (`docs/open-questions.md`).
