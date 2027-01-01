# Frontend instructions for Codex and Claude Code

Follow [repository rules](../AGENTS.md). Run commands from `frontend/`. Before editing, read the skills selected by [file paths](scripts/agents/governed-paths.json) and the task below, including when starting at the repository root. Read each selected file with a standalone command such as `cat .agents/skills/hmi-angular/SKILL.md` or Claude Read. Repeat after compaction. See [hook behaviour](scripts/agents/README.md).

## Design

- [Architecture](../docs/frontend/architecture.md) covers placement, pure rules, types, composition and DI. Explain which scenario requires a new abstraction and what can stay in place.
- [Data flow](../docs/frontend/data-flow.md) covers ownership, identity, Signals, RxJS and recovery. Trace the value and the action. Which event ends the wait?
- [Invariants](../docs/invariants.md) identify required behaviour and known gaps. Name the relevant ID in code and tests. Decisions live in [ADR-0041](../docs/decisions/0041-frontend-architecture.md) and [ADR-0045](../docs/decisions/0045-frontend-behaviour.md).

## Skills

| Task | Skill |
| --- | --- |
| Names, types, functions, texts, comments | [hmi-code-style](.agents/skills/hmi-code-style/SKILL.md) |
| Where a file goes, what may import what | [hmi-architecture](.agents/skills/hmi-architecture/SKILL.md) |
| Components, composition, buttons, forms, accessibility | [hmi-angular](.agents/skills/hmi-angular/SKILL.md) |
| Server data, stores, commands, API changes | [hmi-data-flow](.agents/skills/hmi-data-flow/SKILL.md) |
| Routes, links, the address, lazy loading | [hmi-routing](.agents/skills/hmi-routing/SKILL.md) |
| CSS, tokens, kit classes | [hmi-styles](.agents/skills/hmi-styles/SKILL.md) |
| Specs, harnesses, fakes | [hmi-unit-tests](.agents/skills/hmi-unit-tests/SKILL.md) |
| A new screen, step by step | [hmi-adding-screen](.agents/skills/hmi-adding-screen/SKILL.md) |

Give a rule one owner. Prefer lint where enforceable. Otherwise update the relevant skill (900 words maximum) with a project example. Record rejected approaches and reasons there. Link to shared explanations.

## Verification

Run `pnpm format` after TS or template edits, `pnpm format:styles` for CSS alone. Fix lint without `eslint-disable`. Run `pnpm check:agents` even without hooks. For dependencies, lazy routes or startup imports use `pnpm check:agents --build` and inspect initial and lazy chunks. Compare guide excerpts with source manually. Start with `pnpm start`. See [COMMANDS.md](../COMMANDS.md).
