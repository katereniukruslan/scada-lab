#!/usr/bin/env node
// Prints the log of alarms (ADR-0043), the newest line last. Read only, no packages.
//   node scripts/alarms.mjs [--file=path/to/alarms.db] [--last=50]
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const file = option('file') ?? fileURLToPath(new URL('../scada/ScadaLab.Scada/data/alarms.db', import.meta.url));
const last = Number(option('last') ?? 50);

if (!existsSync(file)) {
    console.error(`No file ${file}. Has the SCADA run with alarms?`);
    process.exit(1);
}

const lines = new DatabaseSync(file, { readOnly: true })
    .prepare('SELECT * FROM (SELECT * FROM Transitions ORDER BY Id DESC LIMIT ?) ORDER BY Id')
    .all(last);

if (lines.length === 0) console.log('No alarm yet.');
for (const { At, Alarm, Condition, Transition, Priority, State, Number: number, UserName } of lines) {
    const time = new Date(At).toISOString().slice(0, 19) + 'Z'; // UTC: the container does not know the zone of the screens
    console.log(`${time}  ${Alarm.padEnd(24)} ${Condition.padEnd(13)} ${Transition.padEnd(13)} ${Priority.padEnd(7)} ${State.padEnd(23)} #${number}${UserName ? `  ${UserName}` : ''}`);
}
