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

inputs=$(node scripts/agents/hook.mjs fingerprint)
node --test scripts/agents/*.test.mjs
pnpm lint
pnpm test
if [ "$#" -gt 0 ]; then
    pnpm build --output-style=static
fi
node scripts/agents/hook.mjs verified "$inputs"
