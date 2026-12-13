# Working and learning process

How work on the project runs: the step cycle, the weekly rhythm, where things are kept. Decided 2026-12-12. Open questions — `docs/open-questions.md`.

## The cycle of one step (1–3 hours)

1. **Understand.** A new C#/.NET or domain concept — briefly, through an analogy with TypeScript/Angular.
2. **Plan.** Claude proposes one step: what we do, why, what it teaches, how to check it. Code comes after "ok".
3. **Code.** Claude writes a small piece and explains every line.
4. **Check.** The developer runs it: a test, `mbpoll`, Wireshark, the browser.
5. **Review questions.** 2–3 "what and why" questions about the step's code and the backend and frontend architecture. Answered in your own words; if that does not work, the step is not closed and we go through it again.
6. **Journal.** 2–3 lines in your own words in `private/ru/docs/journal/YYYY-MM-DD.md` (gitignored): what was unclear and how it became clear.
7. **Commit.** One step — one Conventional Commit; a tick in the stage plan.
8. **Questions.** Everything unresolved goes to `docs/open-questions.md`, questions for a practitioner to `docs/questions-for-expert.md`.

Why: the assistant writes the code, so the bottleneck is understanding, not speed. Steps 5 and 6 check that the code is really understood.

## Weekly rhythm (8–10 hours)

- ~6 h — steps of the current stage (2–3 sessions).
- ~3 h — domain: a module from `docs/concept/03-domain-learning-plan.md`, answers to "Check yourself".
- ~30 min at the end of the week — review: ticks in the stage plan, open questions and (recommended) 20 minutes of live coding without the assistant — repeat a key piece of the week from memory.

## Where things are kept

| What | Where |
| --- | --- |
| Stage progress | `docs/plan/stage-0.md` (checkboxes) |
| Learning journal | `private/ru/docs/journal/` (gitignored; format in `docs/journal/README.md`) |
| Open questions and deadlines | `docs/open-questions.md` |
| Questions for a power-industry practitioner | `docs/questions-for-expert.md` |
| Decisions | `docs/decisions/` (ADR) |
| Domain material | `docs/research/<topic>/` |
| Russian mirror of all documents | `private/ru/` (gitignored, same paths) |

## What is learned in stage 0

Every code step is also a lesson. A guideline; refined in `/next-step`.

| Week | Step | C#/.NET (≈ TS/Angular analogue) | Domain |
| --- | --- | --- | --- |
| 1 | Simulator Worker Service | Generic Host, DI ≈ Angular DI, `BackgroundService` | — |
| 1 | Turbine model + test | `class`/`record`, xUnit ≈ Jest | Module 2: power curve |
| 1 | Modbus server | `byte[]`, `Span<T>`, `BinaryPrimitives`, NuGet ≈ npm | Module 3: registers, frame, float in two registers |
| 2 | `TagValue`, tag configuration | `record`, `enum`, nullable, Options ≈ InjectionToken with config | Data quality |
| 2 | Decoder, quality rules | Pure functions, `[Theory]` ≈ `test.each`, pattern matching | Word order; Bad / Uncertain / Good |
| 2 | Polling and reconnect | `async/await`, `CancellationToken` ≈ `AbortSignal`, `PeriodicTimer`, `TimeProvider` ≈ fake timers | Behaviour on disconnect |
| 3 | REST + SignalR | Minimal API ≈ Express, strongly typed hub | — |
| 3 | Angular | signals, `TelemetryStream` behind an `InjectionToken` | ISA-101: quality not by colour alone |
| 4 | Docker, compose, CI | Multi-stage Dockerfile | Network isolation (ADR-0005) |

## C# material

- [Roadmap for JavaScript and TypeScript developers learning C#](https://learn.microsoft.com/dotnet/csharp/tour-of-csharp/tips-for-javascript-developers) — Microsoft Learn: what is familiar from TS and what is new.
- [A tour of C#](https://learn.microsoft.com/dotnet/csharp/tour-of-csharp) — language overview.
