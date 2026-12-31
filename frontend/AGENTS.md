# Frontend instructions for Codex and Claude Code

Follow ../AGENTS.md for repository rules. Run commands from frontend/. Read the relevant files below before editing, even when starting from the repository root. Documentation paths are relative to the repository root.

## Skills

A rule has one owner, and other places link to it:

| Kind | Owner |
| --- | --- |
| What a tool can check | Lint. Not repeated in words |
| How to write the code | A skill below |
| How it all fits together | `docs/frontend-architecture.md`, `docs/frontend-data-flow.md` |
| Why it was decided | An ADR: 0041 structure, 0033 look, 0016 accessibility, 0015 and 0019 API |

Before the first edit read the skills of the files you touch; `scripts/agents/governed-paths.json` says which.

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

**Changing a rule:** can lint hold it? Then it goes there. Otherwise into the skill that owns it, at most 900 words a skill, with an example from the code. An approach we tried or discussed and refused goes into its table "Rejected", with the reason. `pnpm check:agents` checks the links, the size and that every path rule matches a file.

## Verification

Run `pnpm check:agents` to validate the shared skill files, dependency cycles, lint and unit tests. ESLint checks dependency direction. Use `pnpm check:agents --build` for dependencies, lazy routes or startup imports. Inspect the initial bundle and lazy chunks. See COMMANDS.md for dev server troubleshooting.

Run `pnpm format` after TS or template edits and `pnpm format:styles` for CSS alone. Fix lint findings without eslint-disable. Start HMI with `pnpm start`.

## Agent hooks

The repository entry points in .codex/hooks.json and .claude/settings.json call scripts/agents/hook.mjs. Review project hooks before trusting them. All commands below run from frontend/.

- Read the skills selected by scripts/agents/governed-paths.json before direct edits. Use a standalone command such as `cat .agents/skills/hmi-styles/SKILL.md` or Claude Read. Repeat after compaction. A denied edit lists the required files.
- Direct edits to generated client folders and pnpm-lock.yaml are blocked. Use pnpm api:generate or pnpm dependency commands under the repository consent rules.
- Prettier formats directly edited TS, HTML and CSS files. Shell edits are detected by comparing file contents afterwards. Review the warnings and format changed files explicitly. Background commands and concurrent edits may escape attribution.
- Stop reminds once per unchecked set of frontend inputs. Checks and skill reads use local, ignored .agent-state/ files. Run pnpm check:agents even when hooks are unavailable.
