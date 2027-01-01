# Agent hooks

The repository hooks in `.codex/hooks.json` and `.claude/settings.json` call [hook.mjs](hook.mjs). Review hooks before trusting them. Run commands from `frontend/`.

- A denied edit lists required skills from [path rules](governed-paths.json). Follow [the read procedure](../../AGENTS.md).
- Direct edits to generated client folders and pnpm-lock.yaml are blocked. Use `pnpm api:generate` or pnpm dependency commands under the repository consent rules.
- Prettier formats directly edited TS, HTML and CSS files. Shell edits are detected by comparing file contents afterwards. Review the warnings and format changed files explicitly. Background commands and concurrent edits may escape attribution.
- Stop reminds once per unchecked set of frontend inputs. Checks and skill reads use local, ignored .agent-state/ files. Follow [verification](../../AGENTS.md#verification) even without hooks.
