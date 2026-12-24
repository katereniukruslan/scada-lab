# 0017. Project as an engineering lab: four research tracks

- Status: Accepted
- Date: 2026-12-13, shortened 2026-12-24

## Context

Four things here are bets, not facts: the architecture chosen before the code, code written by an AI assistant, AI review of that code, and the way an unfamiliar domain is learned.

## Decision

Treat them as hypotheses: **hypothesis → check → result → keep, amend or supersede.**

1. **Architecture.** A decision says how it can be proved wrong, if possible with something executable: a compiler error, a lint rule, a test, a measurement. Still to be checked: a new protocol changes nothing above Acquisition (stage 3); a reconnecting client loses no changes; 1,000 tags a second with latency under 2 s (NFR-04).
2. **AI-assisted development.** With explicit rules and small steps the assistant writes working code and the developer keeps a real understanding of it: predict → run → explain (`docs/lab/scenarios.md`).
3. **AI-assisted verification.** AI review finds defects the other layers miss, if it is one layer among several:

   | Layer, in order of trust | Catches |
   | --- | --- |
   | Compiler, linters, tests | Types, boundaries, regressions |
   | Independent tools: `mbpoll`, Wireshark | Protocol errors we and the AI misread the same way |
   | AI review in a clean context | Logic, edge cases, broken rules |
   | The developer, by scenario | Understanding |
   | A practitioner (`docs/questions-for-expert.md`) | Plausibility |

   The author is not the reviewer. A finding about a protocol cites its source. Findings are logged in `docs/lab/ai-review-findings.md`.
4. **Domain learning.** Question → primary source → check on the bench → note in one's own words.

## Consequences

- A log that changes no decision is dropped. The first version also asked for a verification log in every ADR and three more log files; none of them came to life, and they are gone.
- Raw personal data (journal, mistakes) stays outside the repository.
