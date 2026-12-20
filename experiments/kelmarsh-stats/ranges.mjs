// Part of experiments/kelmarsh-stats (run.sh). Input: Greenbyte 10-min Turbine_Data_*.csv of the Kelmarsh dataset.
// Ranges of the mean columns of Greenbyte 10-min turbine files: count, min, p1, p50, p99, max.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
const splitCsv = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const cols = new Map(); let header = null;
for (const file of process.argv.slice(2)) {
  let h = null;
  for await (const line of createInterface({ input: createReadStream(file) })) {
    if (line.startsWith('# Date and time')) { h = splitCsv(line.slice(2)); header ??= h; continue; }
    if (line.startsWith('#') || !h || !line) continue;
    const v = splitCsv(line);
    for (let i = 1; i < h.length; i++) {
      const name = h[i]; if (/Standard deviation|Minimum|Maximum/.test(name)) continue;
      const x = Number(v[i]); if (v[i] === 'NaN' || v[i] === '' || !Number.isFinite(x)) continue;
      if (!cols.has(name)) cols.set(name, []); cols.get(name).push(x);
    }
  }
}
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
const f = x => Math.abs(x) >= 1000 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2);
console.log('| Column | n | min | p1 | p50 | p99 | max |\n| --- | --- | --- | --- | --- | --- | --- |');
for (const [name, a] of cols) { a.sort((x, y) => x - y); console.log(`| ${name} | ${a.length} | ${f(a[0])} | ${f(q(a, .01))} | ${f(q(a, .5))} | ${f(q(a, .99))} | ${f(a[a.length - 1])} |`); }
