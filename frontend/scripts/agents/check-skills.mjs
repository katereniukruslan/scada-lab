// The skills are found, short and true to the files: metadata, size, links with their headings, and path rules.
import { existsSync, globSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import rules from './governed-paths.json' with { type: 'json' };

const MAX_WORDS = 900;
process.chdir(resolve(import.meta.dirname, '../..'));

const problems = [];
const read = (file) => readFileSync(file, 'utf8');
const agents = read('AGENTS.md');
const skills = readdirSync('.agents/skills');

function anchors(file) {
  return [...read(file).matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replaceAll(' ', '-'),
  );
}

function checkLinks(file) {
  for (const [, link] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https?:/.test(link)) continue;
    const [path, anchor] = link.split('#');
    const target = path === '' ? file : resolve(dirname(file), path);
    if (!existsSync(target)) problems.push(`${file}: no file ${link}`);
    else if (anchor !== undefined && !anchors(target).includes(anchor)) problems.push(`${file}: no heading ${link}`);
  }
}

for (const name of skills) {
  const file = `.agents/skills/${name}/SKILL.md`;
  const link = `.claude/skills/${name}`;
  const text = read(file);
  const words = text.split(/\s+/).length;
  if (!existsSync(link) || realpathSync(link) !== realpathSync(dirname(file))) problems.push(`${link} is not a link to ${dirname(file)}`);
  if (!text.includes(`\nname: ${name}\n`)) problems.push(`${file}: the name is not that of its folder`);
  if (!/^description: .+\bUse (before|when)\b/m.test(text)) problems.push(`${file}: the description does not say when to use it`);
  if (!agents.includes(`(${file})`)) problems.push(`AGENTS.md does not list ${name}`);
  if (rules[name] === undefined) problems.push(`governed-paths.json has no rule for ${name}`);
  if (words > MAX_WORDS) problems.push(`${file}: ${words} words, at most ${MAX_WORDS}`);
  checkLinks(file);
}

for (const [name, patterns] of Object.entries(rules)) {
  if (!skills.includes(name)) problems.push(`governed-paths.json names ${name}, which is no skill`);
  for (const pattern of patterns) {
    if (globSync(pattern).length === 0) problems.push(`governed-paths.json, ${name}: nothing matches ${pattern}`);
  }
}

for (const file of [
  'AGENTS.md',
  'scripts/agents/README.md',
  '../docs/README.md',
  '../docs/invariants.md',
  '../docs/open-questions.md',
  '../docs/frontend/architecture.md',
  '../docs/frontend/data-flow.md',
  '../docs/decisions/0041-frontend-architecture.md',
  '../docs/decisions/0045-frontend-behaviour.md',
]) {
  if (existsSync(file)) checkLinks(file);
  else problems.push(`Missing guide: ${file}`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${skills.length} skills: metadata, size, links and path rules are in order`);
