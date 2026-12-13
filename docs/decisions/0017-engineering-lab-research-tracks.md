# 0017. Project as an engineering lab: four research tracks

- Status: Accepted
- Date: 2026-12-13

## Context

The concept describes a "learning lab": a SCADA product plus a Lab layer that explains what happens inside. That framing says "someone is learning". The project can show more than that: how decisions are made and how they are checked.

Three things in this project are not settled facts but bets:

- the architecture chosen before any code (ADR-0004..0016);
- the way the code is produced: an AI assistant writes it, the developer explains every line (`docs/plan/process.md`);
- the way an unfamiliar domain (power systems, industrial protocols) is learned.

A fourth question follows from the second: code written with an AI assistant needs a reason to be trusted. An AI review by the same model that wrote the code shares its blind spots, so verification needs its own design.

Some of this already happens without a name: ADR-0005 was amended after an experiment showed that an internal Docker network silently ignores published ports; ADR-0007 was narrowed when one wrapper per component proved wrong; Modbus facts were checked against the specification and a mismatch was found (Unit ID).

## Options considered

1. **Keep the learning-lab framing** — simple, but the evidence behind decisions stays invisible.
2. **System experiments only** (fault injection, measurements of the running system) — strong, but covers only the product, not the process.
3. **An engineering lab with research tracks** — the architecture, the AI-assisted process, AI-assisted verification and domain learning are all treated as hypotheses, checked by experiment and recorded.

## Decision

Option 3. The project is an engineering lab with four research tracks. Every track follows one cycle: **hypothesis → how we verify → result → decision (keep / amend / supersede)**.

### Track 1. Architecture as a hypothesis

- Every ADR states its **hypothesis** and **how we verify it**, and keeps a **verification log**: date, what was checked, result, decision. Existing ADRs get these sections when they are next touched; ADR-0013 first.
- Checks are executable where possible: a compiler error, a lint rule, a test, a measurement (fitness functions).
- First hypotheses:

  | ADR | Hypothesis | Verified by | When |
  | --- | --- | --- | --- |
  | 0013 | The Modbus library does not leak into the host (`PrivateAssets`) | Compiler error when the host uses it, with the real NuGet package | Stage 0, week 1 |
  | 0013 | A new protocol changes nothing above Acquisition | The diff outside Acquisition when the IEC 104 adapter is added is empty | Stage 3 |
  | 0006 | A reconnecting client loses no changes | Test: drop the connection under load, compare with the server | Stage 1 |
  | 0014 | A feature can be removed without touching the rest | Delete a feature: lint and tests stay green | Stages 1–2 |
  | 0007 | Replacing the chart library touches only `ui/charts` | A trial swap ECharts ↔ uPlot | Stage 1 |
  | NFR-04 | 1,000 tags/s with < 2 s latency | Load measurement | Stage 1 |

- At the end of each stage: an **architecture review** in `docs/lab/architecture-reviews.md` — what held, what hurt, what changes.

### Track 2. AI-assisted development

- Hypothesis: with explicit rules (`CLAUDE.md`, hard rules, permission denials, the step cycle with review questions) an AI assistant produces working code **and** the developer keeps a real understanding of it.
- Observations are logged in `docs/lab/ai-assisted-development.md`: what happened, which rule caught it or should have, what changed.
- Measures: share of review questions answered without help; the weekly session of coding without the assistant; rules that prevented a mistake versus rules that never fired.
- Later comparisons on tasks of similar size: assistant writes and developer explains, developer writes and assistant reviews; skills, hooks, sub-agents.

### Track 3. AI-assisted code verification

- Hypothesis: AI review finds real defects that the deterministic layers miss, when it is one layer among several and its findings are confirmed.
- **Verification in layers**, in this order of trust:

  | Layer | Tools | Catches |
  | --- | --- | --- |
  | 1. Deterministic | Compiler (nullable as errors), analyzers, ESLint with boundaries, tests | Types, module boundaries, regressions |
  | 2. Independent oracle | `mbpoll`, Wireshark, FUXA — third-party protocol implementations | Protocol errors that we and the AI could misread the same way |
  | 3. AI review | A reviewer with a clean context: a sub-agent or `/code-review`, given the diff, `CLAUDE.md` and the relevant ADRs, not the conversation | Logic, edge cases, broken rules |
  | 4. Developer | Review questions, manual checks | Understanding |
  | 5. Expert | A power-industry practitioner (`docs/questions-for-expert.md`) | Domain plausibility |

- Rules for AI review:
  - **the author is not the reviewer**: the review runs in a separate context;
  - **specification-based checks**: a finding about a protocol or domain fact cites the source section, otherwise it is not accepted;
  - **tests are verified too**: the AI proposes edge cases, and mutation testing measures whether tests catch injected bugs (tool chosen and approved when we get there);
  - **adversarial prompts**: "find an input where the quality rule shows Good on a broken link"; a counterexample becomes a test;
  - security review (`/security-review`) from stage 3, when commands, roles and cookies appear.
- Every AI finding is logged in `docs/lab/ai-review-findings.md`: finding, which layer would also have caught it, real or false alarm, action. Measures: share of real findings, findings caught only by AI, where AI is wrong most often.

### Track 4. Domain learning

- Hypothesis: the cycle **question → primary source → check on the bench (mbpoll, Wireshark) → note in your own words → explain (review questions) → repeat after 1–2 weeks** builds knowledge that holds in an interview with a practitioner.
- A **misconceptions log**: what I thought → what is true → how it was checked (e.g. "4xxxx is part of Modbus" → a manufacturers' convention, not in the specification, [APP 4.4]).
- Methods are compared across protocols: Modbus was learned specification-first; IEC 104 can be learned capture-first, then the two compared.
- Raw data (journal, misconceptions, review answers) stays private; conclusions about the method go to `docs/lab/learning-method.md`.

### What is public

| Material | Where |
| --- | --- |
| The method, hypotheses, verification logs, architecture reviews | Repository (`docs/lab/`, ADRs) |
| AI development observations and AI review findings | Repository, without personal details |
| Journal, misconceptions log, review question results | `private/` |

## Consequences

- The step cycle gains a verification step between "Code" and "Check" (`docs/plan/process.md`).
- ADRs grow two sections and a log; an ADR that is never verified is visible as such.
- `docs/lab/` is created with its first entries in stage 0, week 1, together with the first code; empty files are not created ahead of time.
- The concept's goals shift from "an open learning resource" to "an engineering lab"; the learning value stays as a side effect. The concept is updated in the same change.
- More writing per step. Mitigation: one line per observation or finding; summaries only at the end of a stage.
- Risk: the logs turn into ritual. A stage review drops any log that changed no decision.
- The Lab layer of the product (inspectors, fault injection, scenarios) is the bench for tracks 1 and 3: the same scenarios run manually in the UI and automatically in CI.
