// @vitest-environment jsdom
/**
 * The landing page (/), the simulator page (/simulator/) and the skeleton demo (/demo/), checked from their
 * files: the simulator's numbers come from the gate documents, the landing cards are links and targets
 * with a rest area and a Cancel target, the demo keeps the profile box behind "Advanced", and the new
 * colour pairs meet WCAG AA. Layout, scrolling and contrast in a browser are in site.e2e.ts.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const parse = (p: string): Document => new DOMParser().parseFromString(read(p), 'text/html');
const boardGate = read('docs/board-gate.md');
const seanceGate = read('docs/seance-gate.md');
function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
/** The page's custom properties, with var() resolved through the shared tokens (app-chrome.css); hex values only. */
function vars(css: string): Map<string, string> {
  const chrome = read('skeleton/assets/app-chrome.css').replace(/@media[^{]*\{[\s\S]*?\n\}/g, '');
  const raw = new Map<string, string>();
  for (const m of (chrome + css).matchAll(/(--[\w-]+):\s*([^;]+);/g)) raw.set(m[1]!, m[2]!.trim());
  const out = new Map<string, string>();
  for (const [k] of raw) {
    let v = raw.get(k)!;
    for (let i = 0; i < 6 && v.startsWith('var('); i++) v = raw.get(v.slice(4, -1)) ?? '';
    if (/^#[0-9a-fA-F]{6}$/.test(v)) out.set(k, v);
  }
  return out;
}
const cells = (doc: Document, id: string): string[][] =>
  Array.from(doc.querySelectorAll(`#${id} tbody tr`)).map((tr) => Array.from(tr.children).map((c) => (c.textContent ?? '').trim()));
describe('the simulator page', () => {
  const doc = parse('simulator/index.html');
  it('copies the seed-1 sweep from docs/board-gate.md, row by row', () => {
    for (const [dwell, ...v] of cells(doc, 'board-sweep')) expect(boardGate, `sweep ${dwell}`).toContain(`| ${dwell} | ${v.join(' | ')} |`);
  });
  it('copies the worst seeds per layout (2000, 2100, 2200 and the rerun) from docs/board-gate.md', () => {
    const rows = cells(doc, 'board-seeds');
    const layouts = ['core-1920', 'core-1366', 'spell-1920', 'spell-1366'];
    for (const [dwell, ...rest] of rows.slice(0, 3)) {
      rest.slice(0, 4).forEach((worst, i) => {
        const line = boardGate.split('\n').find((l) => l.startsWith(`| ${dwell!} | ${layouts[i]!} |`));
        expect(line, `${dwell} ${layouts[i]}`).toBeDefined();
        expect(line!.split('|')[4]!.trim(), `${dwell} ${layouts[i]}`).toBe(worst);
      });
    }
    const rerun = rows[3]!;
    const rerunDoc = boardGate.slice(boardGate.indexOf('## Rerun after the shared chrome'));
    rerun.slice(1, 5).forEach((worst, i) => expect(rerunDoc, `rerun ${layouts[i]}`).toMatch(new RegExp(`\\| ${layouts[i]} \\| [^|]+ \\| ${worst.replace('.', '\\.')} \\(seed`)));
    // The gate column follows from the rule (at most 10 on every layout).
    for (const r of rows) expect(r[5]).toBe(r.slice(1, 5).every((v) => Number(v) <= 10) ? 'pass' : 'miss');
  });
  it('copies the Séance worst seeds (the first run, and the rerun with the Start view) from docs/seance-gate.md', () => {
    const [before, start] = cells(doc, 'seance-seeds');
    const worstRows = [...seanceGate.matchAll(/^\| \*\*Worst(?: of seeds 1 to 10)?\*\* \| (.+) \|$/gm)].map((m) => m[1]!.split(' | ').map((c) => /\*\*([\d.]+)\*\*/.exec(c)![1]));
    expect(worstRows).toHaveLength(3);
    expect(before!.slice(1, 5)).toEqual(worstRows[0]);
    expect(worstRows[1]).toEqual(['5.1', '5.2', '1.3', '0']); // the 28 Nov rerun, in the document only (the page has no room for a third row)
    expect(start!.slice(1)).toEqual(worstRows[2]!.slice(0, 4)); // the table shows play and Summary; the Start view's worst is in the note
    expect(worstRows[2]!.slice(4)).toEqual(['8', '5.4']);
    expect(doc.body.textContent).toContain('(8, 5.4)');
    expect(seanceGate).toContain("The simulator models still targets only. Séance's Follow rounds have a moving target and are outside this gate");
    expect(doc.body.textContent).toContain('Follow is outside the gate: the simulator models still targets only');
  });
  it('copies the compare rows and the time cost from docs/board-gate.md', () => {
    expect(boardGate).toContain('| reads-while-pointing, 1400 → 2100 ms | b did better (10 of 10) | 50.6 → 2.4 (−48.2) |');
    expect(boardGate).toContain('| slow, 1400 → 2100 ms | tie (10 of 10) | 0.1 → 0.1 |');
    expect(boardGate).toContain('+700 / +700 ms');
    expect(boardGate).toContain('`steady`: median 2533 → 3233 ms');
    const rows = cells(doc, 'compare');
    expect(rows).toEqual([
      ['reads-while-pointing', '50.6 → 2.4', '+700 ms'],
      ['slow', '0.1 → 0.1', '+700 ms'],
    ]);
  });
  it('gives the power install line from the README and says the simulated users are models, not people', () => {
    const url = 'https://github.com/4KInc/planchette-kit/tree/main/power-planchette';
    expect(read('README.md')).toContain(url);
    expect(doc.querySelector('.install')!.textContent!.trim()).toBe(url);
    expect(doc.body.textContent).toContain('Simulated users, not real people: each is a model built from published group averages.');
  });
  it('opens on the headline, the chart and three tiles, with every table in one closed "Show all the numbers"', () => {
    expect(doc.querySelector('.sim-title')!.textContent).toBe('Why the dwell time is 2.1 seconds');
    expect(doc.querySelector('#sweep-chart')).not.toBeNull();
    expect(doc.querySelectorAll('.tiles .tile')).toHaveLength(3);
    const details = doc.querySelector<HTMLDetailsElement>('details#all-numbers')!;
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('summary')!.textContent).toBe('Show all the numbers');
    for (const id of ['board-sweep', 'board-seeds', 'compare', 'seance-seeds', 'limits-title']) expect(details.querySelector(`#${id}`), id).not.toBeNull();
    expect(doc.querySelectorAll('details')).toHaveLength(1);
    expect(doc.querySelectorAll('[style]')).toHaveLength(0);
  });
});
describe('the landing page', () => {
  const doc = parse('index.html');
  it('has four cards, each a link and a target, in the order Board, Séance, demo, simulator', () => {
    const cards = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a.card'));
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['board/', 'seance/', 'demo/', 'simulator/']);
    expect(cards.map((c) => c.dataset.planchetteTarget)).toEqual(['card-board', 'card-seance', 'card-demo', 'card-simulator']);
  });
  it('has a rest area with no target inside it, and a Cancel target', () => {
    const rest = doc.querySelector<HTMLElement>('[data-role="rest-area"]')!;
    expect(rest).not.toBeNull();
    expect(rest.querySelector('[data-planchette-target]')).toBeNull();
    expect(doc.querySelector('[data-role="cancel"]')).not.toBeNull();
  });
  it('has the sentence the review asked for (template, three inputs, not a medical device)', () => {
    // site/ is outside this package's rootDir, so its messages are read as text, not imported.
    const intro = /intro:\s*'([^']+)'/.exec(read('site/messages.ts'))![1]!;
    expect(intro).toMatch(/hands-free web template.*head pointer.*dwell.*switch scanning.*not a medical device/);
    expect(intro.split(/[.!?](\s|$)/).filter((s) => s.trim() !== '').length).toBe(1);
  });
});
describe('the skeleton demo', () => {
  const doc = parse('demo/index.html');
  it('keeps the profile box and export / import behind an "Advanced" disclosure', () => {
    const details = doc.querySelector('details.advanced')!;
    expect(details.querySelector('summary')!.textContent).toBe('Advanced');
    for (const id of ['profile-json', 'profile-export', 'profile-import']) expect(details.querySelector(`#${id}`), id).not.toBeNull();
    expect(details.hasAttribute('open')).toBe(false);
  });
  it('is titled "Skeleton demo: summon a spirit" and draws its icons as SVG, not emoji', async () => {
    const { messages } = await import('../demo/messages.js');
    expect(messages.chrome.appName).toBe('Skeleton demo: summon a spirit');
    const sources = read('skeleton/demo/main.ts') + read('skeleton/demo/icons.ts') + read('demo/index.html');
    expect(sources).not.toMatch(/\p{Extended_Pictographic}/u);
    const { SPIRIT_ICONS } = await import('../demo/icons.js');
    expect(Object.keys(SPIRIT_ICONS).sort()).toEqual(Object.keys(messages.spirits).sort());
  });
});
describe('colours (WCAG AA)', () => {
  it('site.css: text 4.5:1 on every surface, edges and focus 3:1 on the ground', () => {
    const v = vars(read('site/site.css'));
    for (const fg of ['--bone', '--muted', '--lantern']) {
      for (const bg of ['--ground', '--surface', '--surface-2']) expect(ratio(v.get(fg)!, v.get(bg)!), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const line of ['--edge', '--lantern', '--muted']) expect(ratio(v.get(line)!, v.get('--ground')!), `${line} on --ground`).toBeGreaterThanOrEqual(3);
    expect(ratio(v.get('--edge')!, v.get('--surface')!), '--edge on --surface').toBeGreaterThanOrEqual(3);
  });
  it('demo.css: the muted text is 4.5:1 on the ground and on the panels', () => {
    const v = vars(read('skeleton/demo/demo.css'));
    for (const bg of ['--bg', '--panel']) expect(ratio(v.get('--muted')!, v.get(bg)!), `--muted on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});
