// Proof that a styling change moved nothing. Run before every design commit: `node scripts/check-design-unchanged.mjs`.
//  1. builds the site and exports the demo, Board and Séance layouts again from it; the committed JSON files in
//     tools/dwell-sim-mcp/ must come out byte-identical (git reports no difference);
//  2. reruns the six presets (seed 1, 2100 ms, task { eachTarget: 2 }) on the Board's four layouts and Séance's six,
//     and compares every accidental-per-100 figure with the tables in docs/board-gate.md and docs/seance-gate.md.
import { execFileSync } from 'node:child_process';

const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const W = '--workspace=tools/dwell-sim-mcp';
const fail = (msg) => { console.error(`FAIL: ${msg}`); process.exit(1); };

run('npm', ['run', 'build']);
for (const t of ['demo:export', 'demo:export:board', 'demo:export:seance']) run('npm', ['run', t, W]);
const diff = run('git', ['diff', '--stat', '--', 'tools/dwell-sim-mcp/*.json']);
if (diff.trim() !== '') fail(`exported layouts changed:\n${diff}`);
console.log('layouts: demo (2), Board (4) and Séance (6) are byte-identical to the committed JSON');

// docs/board-gate.md "Rerun after the shared chrome", seed 1: core-1920, core-1366, spell-1920, spell-1366
const board = {
  steady: [0.6, 0.3, 0.6, 0.6], slow: [0.4, 0.2, 0.5, 0.1], 'head-tremor': [0.3, 0.2, 0.1, 0],
  'strong-head-tremor': [0.3, 0.1, 0.3, 0], 'small-range': [6.5, 6.6, 5.7, 5.9], 'reads-while-pointing': [4, 2.1, 7.6, 4.7],
};
// docs/seance-gate.md "Rerun for the planchette, the Start view and Follow rounds": play-1920, play-1366, summary-1920, summary-1366, start-1920, start-1366
const seance = {
  steady: [0.7, 0.1, 0.6, 0, 0.4, 0], slow: [0.3, 0.4, 0.6, 0, 0.4, 0], 'head-tremor': [0.4, 0.1, 0.6, 0, 0.4, 0],
  'strong-head-tremor': [0.4, 0.1, 0.6, 0, 0.4, 0], 'small-range': [7.8, 5.5, 0, 0, 0.5, 0.5], 'reads-while-pointing': [4.1, 4.4, 0.6, 0, 5.1, 2.5],
};
function compare(name, script, expected) {
  const out = run('npm', ['run', script, W]);
  const entries = out.split('\n').filter((l) => / run: [a-z-]+\./.test(l));
  if (entries.length !== Object.keys(expected).length) fail(`${name}: ${entries.length} preset entries`);
  for (const line of entries) {
    const preset = /run: ([a-z-]+)\./.exec(line)[1];
    const got = [...line.matchAll(/per 100 intended: ([0-9.]+)/g)].map((m) => Number(m[1]));
    if (JSON.stringify(got) !== JSON.stringify(expected[preset])) fail(`${name} ${preset}: got ${got} expected ${expected[preset]}`);
  }
  console.log(`${name}: all ${entries.length} presets equal the documented numbers`);
}
compare('Board gate', 'board:run', board);
compare('Séance gate', 'seance:run', seance);
console.log('OK: no layout moved, no gate number changed');
