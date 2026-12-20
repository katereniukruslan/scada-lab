// Part of experiments/kelmarsh-stats (run.sh). Input: Greenbyte Status_*.csv of the Kelmarsh dataset.
// Summary of Greenbyte status files: by Status, by IEC category, top Stop codes with total duration.
import { readFileSync } from 'node:fs';
const splitCsv = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const hours = d => { const [h, m, s] = d.split(':').map(Number); return h + m / 60 + s / 3600; };
const byStatus = {}, byIec = {}, byStatusIec = {}, stops = {};
for (const file of process.argv.slice(2)) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
  const h = splitCsv(lines[0]); const ix = n => h.indexOf(n);
  for (const l of lines.slice(1)) {
    const v = splitCsv(l); const st = v[ix('Status')], iec = v[ix('IEC category')] || '(empty)', hr = hours(v[ix('Duration')]);
    byStatus[st] = (byStatus[st] ?? 0) + 1; byIec[iec] = (byIec[iec] ?? 0) + 1;
    const k = `${st} / ${iec}`; byStatusIec[k] = (byStatusIec[k] ?? 0) + 1;
    if (st === 'Stop') { const c = `${v[ix('Code')]} ${v[ix('Message')]} [${iec}]`; stops[c] ??= { n: 0, h: 0 }; stops[c].n++; stops[c].h += hr; }
  }
}
const show = (t, o) => { console.log(`\n## ${t}`); Object.entries(o).sort((a, b) => b[1] - a[1]).forEach(([k, n]) => console.log(`${n}\t${k}`)); };
show('Status', byStatus); show('IEC category', byIec); show('Status / IEC category', byStatusIec);
console.log('\n## Stop codes (count, hours)'); Object.entries(stops).sort((a, b) => b[1].n - a[1].n).slice(0, 40).forEach(([k, s]) => console.log(`${s.n}\t${s.h.toFixed(1)} h\t${k}`));
