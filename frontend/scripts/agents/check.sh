#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."

case "$*" in
    ''|--build) ;;
    *) echo 'Usage: pnpm check:agents [--build]' >&2; exit 2 ;;
esac

for file in .agents/skills/*/SKILL.md .claude/skills/*/SKILL.md; do
    name=$(basename "$(dirname "$file")")
    source=".agents/skills/$name/SKILL.md"
    if ! test "$source" -ef ".claude/skills/$name/SKILL.md" ||
       ! grep -Fxq "name: $name" "$source" ||
       ! grep -Fq "($source)" AGENTS.md; then
        echo "Check skill metadata, Claude link and AGENTS.md entry for $name" >&2
        exit 1
    fi
done

# Every slice has a public API: other code imports it through its index.ts (docs/frontend-architecture.md).
for dir in apps/hmi/src/app/core/*/ apps/hmi/src/app/domain/*/ apps/hmi/src/app/pattern/*/ apps/hmi/src/app/feature/*/; do
    if test -d "$dir" && ! test -f "${dir}index.ts"; then
        echo "Add ${dir}index.ts: every slice of core, domain, pattern and feature has a public API" >&2
        exit 1
    fi
done

node ../scripts/check-invariants.mjs

inputs=$(node scripts/agents/hook.mjs fingerprint)
pnpm check:cycles
pnpm lint
pnpm test
if [ "$#" -gt 0 ]; then
    pnpm build --output-style=static
fi
node scripts/agents/hook.mjs verified "$inputs"
