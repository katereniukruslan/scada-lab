#!/usr/bin/env node
// Prints what the history knows about one tag: how its quality changed, and where nobody was collecting (ADR-0042).
// Node 22.13+, no packages: the built-in SQLite, for which Node 22 prints an ExperimentalWarning. It only reads, so the
// SCADA may be running.
//
//   node scripts/history.mjs WTG01.ActivePower              # the last 15 minutes
//   node scripts/history.mjs WTG01.ActivePower --last=60    # the last 60 minutes
//   node scripts/history.mjs WTG01.ActivePower --all        # every change instead of a summary
//   node scripts/history.mjs WTG01.ActivePower --file=…     # another file; the default is the one `dotnet run` writes
//
// A change holds until the next one of the tag, but not beyond the end of its collection period. Times are UTC.

import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const tag = args.find((a) => !a.startsWith('--'));
const file = option('file') ?? fileURLToPath(new URL('../scada/ScadaLab.Scada/data/history.db', import.meta.url));
const minutes = Number(option('last') ?? 15);

const fail = (message) => {
    console.error(message);
    process.exit(1);
};
if (!tag || !(minutes > 0)) fail('Usage: node scripts/history.mjs <tag> [--last=minutes] [--all] [--file=path]');
if (!existsSync(file)) fail(`No history at ${file}. Has the SCADA run?`);

const db = new DatabaseSync(file, { readOnly: true });
const from = Date.now() - minutes * 60_000;
// Every row that holds at some moment of the range: the last one before its left edge too.
const rows = db
    .prepare(
        `SELECT * FROM (
            SELECT c.*, p.LastSeenAt,
                MIN(p.LastSeenAt, COALESCE(LEAD(c.ChangedAt) OVER (PARTITION BY c.PeriodId ORDER BY c.Id), p.LastSeenAt)) AS Until
            FROM Changes c JOIN Periods p ON p.Id = c.PeriodId WHERE c.Tag = ?)
        WHERE Until >= ? ORDER BY Id`,
    )
    .all(tag, from);
if (rows.length === 0) fail(`Nothing about ${tag} in the last ${minutes} minutes.`);

const time = (ms) => new Date(ms).toISOString().slice(11, 19);
const value = (v) => (v === null ? 'no value' : v.toFixed(1));
const line = (start, end, text) => console.log(`${time(start)}–${time(end)}  ${text}`);

let group = [];
const print = () => {
    if (group.length === 0) return;
    const [first, last] = [group[0], group.at(-1)];
    const values = group.map((r) => r.Value).filter((v) => v !== null);
    const range = group.length > 1 && values.length > 0 ? `${value(Math.min(...values))} … ${value(Math.max(...values))}` : value(last.Value);
    const reason = first.Reason === 'None' ? '' : ` (${first.Reason})`;
    line(first.ChangedAt, last.Until, `${first.Quality}${reason}  ${range}${group.length > 1 ? `, ${group.length} changes` : ''}`);
    group = [];
};

let previous;
for (const row of rows) {
    const isNewPeriod = previous && previous.PeriodId !== row.PeriodId;
    if (args.includes('--all') || isNewPeriod || (group[0] && (group[0].Quality !== row.Quality || group[0].Reason !== row.Reason))) print();
    if (isNewPeriod) line(previous.LastSeenAt, row.ChangedAt, '--- gap: nobody was collecting ---');
    group.push(row);
    previous = row;
}
print();
