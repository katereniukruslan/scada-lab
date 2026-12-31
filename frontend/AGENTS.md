# Frontend instructions for Codex and Claude Code

Follow ../AGENTS.md for repository rules. Run commands from frontend/. Read the relevant files below before editing, even when starting from the repository root. Documentation paths are relative to the repository root.

The owners of these rules are ADR-0041 and `docs/frontend-architecture.md` (structure, dependencies, state, library wrappers); code style — `docs/frontend-code-style.md`; forms — `docs/frontend-forms.md`; API contract — ADR-0015, generated client — ADR-0019; accessibility — ADR-0016. Only what must not be forgotten in any file:

- [hmi-architecture](.agents/skills/hmi-architecture/SKILL.md) — Choose where frontend code belongs and check eager and lazy imports before adding or moving files.
- [hmi-angular](.agents/skills/hmi-angular/SKILL.md) — Angular components, templates, CSS and HMI accessibility.
- [hmi-data-flow](.agents/skills/hmi-data-flow/SKILL.md) — Screen routes, domain boundaries, data flow and API changes.
- [hmi-unit-tests](.agents/skills/hmi-unit-tests/SKILL.md) — Vitest unit tests, component harnesses and test doubles.
- [hmi-styles](.agents/skills/hmi-styles/SKILL.md) — Component CSS and HMI tokens.
- [hmi-routing](.agents/skills/hmi-routing/SKILL.md) — Routes and lazy layouts.
- [hmi-adding-screen](.agents/skills/hmi-adding-screen/SKILL.md) — New routed HMI screens.

## Verification

Run `pnpm check:agents` to validate the shared skill files, dependency cycles, lint and unit tests. ESLint checks dependency direction. Use `pnpm check:agents --build` for dependencies, lazy routes or startup imports. Inspect the initial bundle and lazy chunks. See COMMANDS.md for dev server troubleshooting.

Keep component CSS in separate files. Diagram symbols are the exception: `styles` in the component, one file per symbol. Run `pnpm format` after TS or template edits and `pnpm format:styles` for CSS alone. Fix lint findings without eslint-disable. Start HMI with `pnpm start`.

## Agent hooks

The repository entry points in .codex/hooks.json and .claude/settings.json call scripts/agents/hook.mjs. Review project hooks before trusting them. All commands below run from frontend/.

- Read the skills selected by scripts/agents/governed-paths.json before direct edits. Use a standalone command such as `cat .agents/skills/hmi-styles/SKILL.md` or Claude Read. Repeat after compaction. A denied edit lists the required files.
- Direct edits to generated client folders and pnpm-lock.yaml are blocked. Use pnpm api:generate or pnpm dependency commands under the repository consent rules.
- Prettier formats directly edited TS, HTML and CSS files. Shell edits are detected by comparing file contents afterwards. Review the warnings and format changed files explicitly. Background commands and concurrent edits may escape attribution.
- Stop reminds once per unchecked set of frontend inputs. Checks and skill reads use local, ignored .agent-state/ files. Run pnpm check:agents even when hooks are unavailable.
