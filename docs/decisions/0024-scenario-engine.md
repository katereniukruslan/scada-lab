# 0024. Scenario engine: faults in the field, a runner outside the SCADA, checks through the public API

- Status: Proposed (to accept at the start of stage 1, when the code begins)
- Date: 2026-12-15

## Context

Lab scenarios (LAB-04, LAB-05) are cards in `docs/lab/scenarios.md` run by `scripts/scenarios.sh`. A fault is set by a simulator flag at start (`--Simulator:Faults:FreezeAfter`) or by stopping the process; the expectation is checked by eye, and the quality rules by unit tests. This cannot change the world while the system runs (freeze at 20 s, recover at 50 s), cannot chain steps (a link lost during a cascade), cannot check a whole run automatically, and cannot touch the network between the SCADA and the device (delay, a half-open connection).

Constraints already decided: a fault happens in the field, never inside the SCADA, through the simulator's own control interface (concept, LAB-05); the SCADA does not know its source is a simulator (CLAUDE.md); one scenario runs by hand and as a test (ADR-0017); the field network is internal and debug ports are published only in the dev override on `127.0.0.1` (ADR-0005).

## Options considered

1. **Faults injected inside the SCADA** (a test switch in Acquisition) — simple; but it tests a SCADA that knows it is tested, and puts lab code in the product. Rejected by LAB-05.
2. **Shell scripts that restart processes with flags** (today) — no new code; but no runtime faults, no timeline, no automatic checks.
3. **A runner outside the SCADA that acts on the field and checks the public API** — runtime faults, steps on a timeline, the same file as a manual lab and an integration test; costs a control interface in the simulator and a runner program.

## Decision

Option 3.

```
scenario file ──► Lab runner (.NET console, dev only)
                    │ acts                              │ checks
                    ├─► simulator control API            └─► GET /api/v1/tags (public SCADA API)
                    │   (runtime faults, wind, seed)          later: the screen, through Playwright
                    ├─► Toxiproxy (network faults)
                    └─► nothing inside the SCADA
```

- **Points of action:** the simulator through a small HTTP control interface on its own port (freeze and unfreeze, stop answering, set the wind, override a value, set the random seed); the network through Toxiproxy between the SCADA and the simulator; the browser through Playwright (CPU throttling, a slow or broken WebSocket). The SCADA itself only in unit tests, through `FakeTimeProvider`.
- **Runner:** a .NET console program; the same code runs from xUnit, so a scenario is an integration test in CI.
- **Checks:** black box, through `GET /api/v1/tags` and later the screen; never internals, so module boundaries hold (ADR-0013).
- **Scenario file:** steps on a time line and expectations (`after`, `within`, tag, quality, reason, value rule). JSON with a JSON Schema at first: `System.Text.Json` is built in, the schema checks the file; YAML only if the files grow long.
- **Time:** real time in scenarios (30–60 s each), so real timeouts are tested; accelerated time stays in unit tests.
- **Repeatability:** every scenario sets a seed; without it a run cannot be repeated and a test is flaky.
- **Safety:** the control port exists only in the dev override, on `127.0.0.1` and the `debug` network, like Modbus 5020; never in the production compose or a public demo.
- **Numbering:** new scenarios continue our catalogue from S-07; existing ones (S-02 lost link, S-03 device hangs, S-05 word order) become the first scenario files.

Example:

```json
{
  "id": "S-03",
  "title": "The device hangs",
  "seed": 42,
  "steps": [
    { "at": "0s",  "sim": { "wind": 9 } },
    { "at": "10s", "sim": { "freeze": true } },
    { "at": "30s", "sim": { "freeze": false } }
  ],
  "expect": [
    { "after": "10s", "within": "5s", "tag": "WTG01.ActivePower", "quality": "Uncertain", "reason": "DeviceStale" },
    { "after": "30s", "within": "5s", "tag": "WTG01.ActivePower", "quality": "Good" }
  ]
}
```

## Consequences

- Order within stage 1: (1) simulator control API, S-02 and S-03 as files run with `curl`; (2) runner and expectations, the same code in xUnit, S-02/S-03/S-05 in CI; (3) Toxiproxy, new network scenarios; (4) invariants checked on every run ("Bad never looks like a normal value", "a tag without updates past the timeout is never Good"); (5) Playwright, expectations on the screen and CPU throttling. Later: alarm scenarios (chatter, flood, the alarm-word race; stage 4) and an AI agent that searches for invariant violations, each finding fixed as a deterministic scenario (after the invariants).
- New tools, each with consent at its step: Toxiproxy (MIT), Playwright, later possibly YamlDotNet (MIT).
- Running scenarios from the UI (LAB-04 in the UI) is not covered: the SCADA must not call the simulator's control port. It needs a Lab service outside the SCADA, decided when scenarios appear in the UI.
- A scenario run takes real time, so CI runs the scenario tests as a separate, slower job.

## Deviations

- 2026-12-20 — Network faults move from Toxiproxy to the Containerlab field (ADR-0031): a proxy accepts the connection itself, so it cannot show power loss or a lost carrier as the network sees them. The simulator's service port stays as planned here, reached with `docker exec` in the lab; it moves forward into stage 0 with the simulator work. Toxiproxy for CI scenarios is an open question (`docs/open-questions.md`).
