#!/usr/bin/env node
import fs from 'node:fs';
const args = process.argv.slice(2);
const fx = JSON.parse(process.env.GH_FIXTURE);
const rota = args.find((a) => a.startsWith('repos/'));
const out = (v) => process.stdout.write(typeof v === 'string' ? v + '\n' : JSON.stringify(v) + '\n');
if (args.includes('-f')) {
  const campos = Object.fromEntries(args.flatMap((a, i) => (args[i - 1] === '-f' ? [a.split(/=(.*)/s).slice(0, 2)] : [])));
  fs.appendFileSync(process.env.GH_LOG, JSON.stringify({ rota, campos }) + '\n');
} else if (/\/workflows\/7\/runs/.test(rota)) fx.runs.forEach(out);
else if (/check-runs\//.test(rota)) (fx.notas[/check-runs\/(\d+)/.exec(rota)[1]] ?? []).forEach(out);
else if (/\/jobs/.test(rota)) fx.jobs[/runs\/(\d+)/.exec(rota)[1]].forEach(out);
else if (/\/actions\/runs\//.test(rota)) out(fx.evento);
else if (/issues\?labels=/.test(rota)) out(fx.issues);
else process.exit(1);
