#!/usr/bin/env node
// Every rule of docs/invariants.md has a test that names it, and every rule named in the code is in the document.
// No packages: node scripts/check-invariants.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DOCUMENT = 'docs/invariants.md';
/** Nothing but attention holds these, and the document says so. */
const WITHOUT_TEST = /\*\*(review|not held)\*\*/i;
const isTest = (file) => file.startsWith('tests/') || file.endsWith('.spec.ts');

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const problems = [];
const rules = new Map();

for (const [, id, rest] of readFileSync(DOCUMENT, 'utf8').matchAll(/^\| `([A-Z]+-\d+)` \|(.*)$/gm)) {
    if (rules.has(id)) problems.push(`${id} is in ${DOCUMENT} twice`);
    rules.set(id, { needsTest: !WITHOUT_TEST.test(rest), tests: 0 });
}
if (rules.size === 0) problems.push(`${DOCUMENT} has no rules`);

const prefixes = [...new Set([...rules.keys()].map((id) => id.split('-')[0]))].join('|');
const reference = new RegExp(`(?<![A-Za-z0-9])(${prefixes})[-_](\\d+)(?!\\d)`, 'g');

// New files count too, ignored ones do not.
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\0')
    .filter((file) => /\.(cs|ts|html|md)$/.test(file) && file !== DOCUMENT && existsSync(file));

for (const file of new Set(files)) {
    readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
            for (const [, prefix, number] of line.matchAll(reference)) {
                const rule = rules.get(`${prefix}-${number}`);

                if (rule === undefined) problems.push(`${file}:${index + 1} names ${prefix}-${number}, which is not in ${DOCUMENT}`);
                else if (isTest(file)) rule.tests++;
            }
        });
}

for (const [id, { needsTest, tests }] of rules) {
    if (needsTest && tests === 0) problems.push(`${id} has no test that names it`);
}

if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
}
const weak = [...rules].filter(([, { needsTest }]) => !needsTest).map(([id]) => id);
console.log(`${rules.size} invariants, each with a test, except for review or not held: ${weak.join(', ') || 'none'}`);
