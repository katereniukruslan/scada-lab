import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { matchesGlob, relative, resolve } from 'node:path';
import rules from './governed-paths.json' with { type: 'json' };

const root = resolve(import.meta.dirname, '../..');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const read = (file) => readFileSync(file, 'utf8');
const generated = (file) => /^libs\/api-client\/[^/]+\//.test(file);
const source = (file) => /^(apps|libs)\/[^/]+\/src\/.*\.(ts|html|css)$/.test(file);
const skills = (files) =>
  Object.entries(rules)
    .filter(([, patterns]) => files.some((file) => patterns.some((pattern) => matchesGlob(file, pattern))))
    .map(([name]) => name);
const save = (file, data) => {
  mkdirSync('.agent-state', { recursive: true, mode: 0o700 });
  const tmp = file + '.' + process.pid;
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, file);
};
const load = (file) => (existsSync(file) ? JSON.parse(read(file)) : {});

// Compare content, including untracked sources, so pre-existing edits stay outside the hook.
function snapshot() {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', '.'], {
    encoding: 'utf8',
  }).split('\0');
  return Object.fromEntries(
    [...new Set(files)]
      .sort()
      .filter(
        (f) =>
          f &&
          /^(apps\/|libs\/|scripts\/agents\/|\.agents\/|[^/]+\.(json|mjs|yaml)$|\.prettier|\.stylelint)/.test(f) &&
          lstatSync(f, { throwIfNoEntry: false })?.isFile(),
      )
      .map((f) => [f, digest(readFileSync(f))]),
  );
}
const fingerprint = () => digest(JSON.stringify(snapshot()));

function paths(input, cwd) {
  const files = input.file_path
    ? [input.file_path]
    : Array.from(
        (input.command ?? input.patch ?? '').matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm),
        (m) => m[1],
      );
  return files.map((f) => relative(root, resolve(cwd, f))).filter((f) => !f.startsWith('../'));
}

async function run(p) {
  const { hook_event_name: event, tool_name: tool, tool_input: input = {}, cwd = root } = p;
  const session = '.agent-state/' + digest(JSON.stringify([p.session_id, p.agent_id]));
  const state = load(session);
  const context = (additionalContext) => ({ hookSpecificOutput: { hookEventName: event, additionalContext } });
  const deny = (permissionDecisionReason) => ({
    hookSpecificOutput: { hookEventName: event, permissionDecision: 'deny', permissionDecisionReason },
  });
  if (event === 'SessionStart') {
    save(session, { dirty: state.dirty });
    return context(
      'For frontend work read frontend/AGENTS.md and the matching skills before editing. Run pnpm check:agents from frontend/ after changes.',
    );
  }
  if (event === 'Stop') {
    if (!state.dirty || p.stop_hook_active) return;
    const hash = fingerprint();
    if (hash === load('.agent-state/verified').hash || state.reminded === hash) return;
    save(session, { ...state, reminded: hash });
    return {
      decision: 'block',
      reason: 'Frontend changes need verification. Run pnpm check:agents in frontend/ and report any failures.',
    };
  }
  const shell = tool === 'Bash';
  const files = shell ? [] : paths(input, cwd);
  const before = session + '-' + digest(p.tool_use_id ?? tool);
  if (event === 'PreToolUse') {
    if (files.some(generated))
      return deny('Generated API client. Change the contract and run pnpm api:generate from frontend/.');
    if (files.includes('pnpm-lock.yaml')) return deny('Use pnpm to update the lockfile.');
    if (shell) {
      save(before, snapshot());
      return;
    }
    const missing = skills(files).filter(
      (name) => state.loaded?.[name] !== digest(read('.agents/skills/' + name + '/SKILL.md')),
    );
    if (missing.length) {
      return deny(
        'Read the required skills before editing. From frontend/ run: cat ' +
          missing.map((name) => '.agents/skills/' + name + '/SKILL.md').join(' '),
      );
    }
    return;
  }
  if (event !== 'PostToolUse') return;
  const raw = (input.command ?? '').trim();
  const command = raw.replace(/^cd frontend\s*(?:&&|;)\s*/, '');
  const commandCwd = command === raw ? cwd : resolve(cwd, 'frontend');
  const cat = shell && !p.tool_response?.is_error && !p.tool_response?.exit_code && /^cat\s+[\w./ -]+$/.test(command);
  const seen = tool === 'Read' ? [input.file_path] : cat ? command.split(/\s+/).slice(1) : [];
  const loaded = { ...state.loaded };
  for (const name of Object.keys(rules)) {
    const path = '.agents/skills/' + name + '/SKILL.md';
    if (
      (tool === 'Skill' && input.skill === name) ||
      seen.some((f) => f && relative(root, resolve(commandCwd, f)).replace(/^\.claude\//, '.agents/') === path)
    ) {
      loaded[name] = digest(read(path));
    }
  }
  if (seen.length || tool === 'Skill') save(session, { ...state, loaded });
  if (tool === 'Read' || tool === 'Skill') return;
  let changed = files;
  if (shell) {
    if (!existsSync(before)) return;
    const old = load(before),
      current = snapshot();
    changed = [...new Set([...Object.keys(old), ...Object.keys(current)])].filter((f) => old[f] !== current[f]);
    const { unlinkSync } = await import('node:fs');
    unlinkSync(before);
  }
  if (!changed.length) return;
  save(session, { ...state, loaded, dirty: true });
  const notes = [];
  if (shell) {
    const missing = skills(changed).filter((name) => !loaded[name]);
    if (missing.length) notes.push('Review shell edits against ' + missing.join(', '));
    if (changed.some(generated)) notes.push('Check that API changes came from pnpm api:generate.');
  }
  for (const f of changed.filter(source)) {
    if (!lstatSync(f, { throwIfNoEntry: false })?.isFile()) continue;
    try {
      const prettier = await import('prettier');
      const code = read(f);
      const formatted = await prettier.format(code, {
        ...(await prettier.resolveConfig(f, { editorconfig: true })),
        filepath: f,
      });
      if (code !== formatted && read(f) === code) {
        if (shell) notes.push('Format changed file with pnpm exec prettier --write ' + f);
        else writeFileSync(f, formatted);
      }
    } catch (error) {
      notes.push('Prettier ' + f + ' ' + error.message);
    }
  }
  if (notes.length) return context(notes.join('\n'));
}

process.chdir(root);
if (process.argv[2] === 'fingerprint') console.log(fingerprint());
else if (process.argv[2] === 'verified') {
  const hash = fingerprint();
  if (hash !== process.argv[3]) throw Error('Frontend inputs changed during verification. Run the checks again.');
  save('.agent-state/verified', { hash });
} else {
  const result = await run(JSON.parse(read(0)));
  if (result) console.log(JSON.stringify(result));
}
