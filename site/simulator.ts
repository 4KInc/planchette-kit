/**
 * The simulator page (/simulator/): static text and tables (in simulator/index.html) under the shared header.
 * No Planchette instance and no camera: the header shows the home link (a plain link here), the page's name
 * and "Camera off".
 *
 * The chart: accidental selections per 100 intended against dwell time, one line per Board layout, read from
 * the page's own #board-sweep table (reads-while-pointing, seed 1), so the chart and the table can never
 * disagree. Inline SVG, no chart library, no style attributes (the CSP allows none): every colour, dash and
 * size comes from site.css classes. The text alternative is a list of the same numbers, linked by aria-describedby.
 */
/// <reference types="vite/client" />
import { mountAppChrome } from '@planchette/skeleton/ui';
import { messages } from './messages.js';
mountAppChrome({
  document,
  homeHref: import.meta.env.BASE_URL,
  controls: false,
  text: { ...messages.chrome, appName: messages.simulator.appName },
});
const SVG = 'http://www.w3.org/2000/svg';
const text = messages.simulator.chart;
/**
 * The chart is drawn at the width of its box, one viewBox unit per CSS pixel, so its 16 px text stays 16 px on a
 * phone and on a wide screen. Its height follows the width within a range, and it is drawn again on resize.
 */
const MIN_H = 240;
const MAX_H = 430;
const HEIGHT_PER_WIDTH = 0.4;
const MARGIN = { left: 64, right: 16, top: 34, bottom: 52 };
let W = 800;
let H = 330;
let PLOT = { left: 0, right: 0, top: 0, bottom: 0 };
function frame(width: number): void {
  W = Math.max(280, Math.round(width));
  H = Math.round(Math.min(MAX_H, Math.max(MIN_H, W * HEIGHT_PER_WIDTH)));
  PLOT = { left: MARGIN.left, right: W - MARGIN.right, top: MARGIN.top, bottom: H - MARGIN.bottom };
}
const X_MIN = 1000;
const X_MAX = 2200;
const Y_MAX = 90;
const Y_TICKS = [0, 20, 40, 60, 80];
const X_TICKS = [1000, 1200, 1400, 1600, 1800, 2000, 2200];
const LIMIT = 10;
const OLD_DEFAULT_MS = 1400;
const CHOSEN_MS = 2100;
const MARKERS = ['circle', 'square', 'triangle', 'diamond'] as const;
interface Series {
  readonly name: string;
  readonly points: ReadonlyArray<{ readonly ms: number; readonly value: number; readonly label: string }>;
}
/** The sweep table, column by column: one series per layout. */
function readSweep(table: HTMLTableElement): Series[] {
  const names = Array.from(table.tHead?.rows[0]?.cells ?? []).slice(1).map((c) => (c.textContent ?? '').trim());
  const rows = Array.from(table.tBodies[0]?.rows ?? []);
  return names.map((name, i) => ({
    name,
    points: rows.map((r) => {
      const ms = Number((r.cells[0]?.textContent ?? '').trim());
      const label = (r.cells[i + 1]?.textContent ?? '').trim();
      return { ms, value: Number(label), label };
    }),
  }));
}
const x = (ms: number): number => PLOT.left + ((ms - X_MIN) / (X_MAX - X_MIN)) * (PLOT.right - PLOT.left);
const y = (v: number): number => PLOT.bottom - (v / Y_MAX) * (PLOT.bottom - PLOT.top);
function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element, content?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (content !== undefined) el.textContent = content;
  parent?.appendChild(el);
  return el;
}
function marker(kind: (typeof MARKERS)[number], cx: number, cy: number, cls: string, parent: Element): void {
  const r = 5;
  if (kind === 'circle') node('circle', { cx, cy, r, class: cls }, parent);
  else if (kind === 'square') node('rect', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, class: cls }, parent);
  else if (kind === 'triangle') node('path', { d: `M${cx} ${cy - r - 1}L${cx + r + 1} ${cy + r}L${cx - r - 1} ${cy + r}Z`, class: cls }, parent);
  else node('path', { d: `M${cx} ${cy - r - 1}L${cx + r + 1} ${cy}L${cx} ${cy + r + 1}L${cx - r - 1} ${cy}Z`, class: cls }, parent);
}
const seconds = (ms: number): string => (ms / 1000).toFixed(1);
function drawChart(host: HTMLElement, legend: HTMLElement, series: Series[]): void {
  host.replaceChildren();
  legend.replaceChildren();
  frame(host.clientWidth);
  const svg = node('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-labelledby': 'chart-title', 'aria-describedby': 'chart-desc', class: 'chart' });
  // Grid and axes.
  const grid = node('g', { class: 'chart-grid', 'aria-hidden': 'true' }, svg);
  for (const t of Y_TICKS) {
    node('line', { x1: PLOT.left, x2: PLOT.right, y1: y(t), y2: y(t), class: 'chart-rule' }, grid);
    node('text', { x: PLOT.left - 10, y: y(t) + 5, class: 'chart-tick chart-tick-y' }, grid, String(t));
  }
  for (const t of X_TICKS) node('text', { x: x(t), y: PLOT.bottom + 22, class: 'chart-tick chart-tick-x' }, grid, seconds(t));
  node('line', { x1: PLOT.left, x2: PLOT.right, y1: PLOT.bottom, y2: PLOT.bottom, class: 'chart-axis' }, grid);
  node('text', { x: (PLOT.left + PLOT.right) / 2, y: H - 6, class: 'chart-label chart-label-x' }, grid, text.xAxis);
  const yMid = (PLOT.top + PLOT.bottom) / 2;
  node('text', { x: 16, y: yMid, transform: `rotate(-90 16 ${yMid})`, class: 'chart-label chart-label-y' }, grid, text.yAxis);
  // The two dwell times that matter, and the limit.
  const marks = node('g', { 'aria-hidden': 'true' }, svg);
  for (const [ms, label, cls] of [[OLD_DEFAULT_MS, text.oldDefault, 'chart-old'], [CHOSEN_MS, text.chosen, 'chart-chosen']] as const) {
    node('line', { x1: x(ms), x2: x(ms), y1: PLOT.top - 4, y2: PLOT.bottom, class: `chart-mark ${cls}` }, marks);
    node('text', { x: x(ms), y: PLOT.top - 10, class: `chart-mark-label ${cls}` }, marks, label);
  }
  node('line', { x1: PLOT.left, x2: PLOT.right, y1: y(LIMIT), y2: y(LIMIT), class: 'chart-limit' }, marks);
  node('text', { x: PLOT.left + 8, y: y(LIMIT) - 8, class: 'chart-limit-label' }, marks, text.limit);
  // One line per layout, each with its own dash and marker shape, so colour is never the only difference.
  const lines = node('g', { 'aria-hidden': 'true' }, svg);
  series.forEach((s, i) => {
    const d = s.points.map((p, j) => `${j === 0 ? 'M' : 'L'}${x(p.ms).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
    const g = node('g', { class: `chart-series chart-series-${i}` }, lines);
    node('path', { d, class: 'chart-line' }, g);
    for (const p of s.points) marker(MARKERS[i % MARKERS.length]!, x(p.ms), y(p.value), 'chart-dot', g);
  });
  host.appendChild(svg);
  // The legend, in HTML: a short sample of each line and its layout name.
  series.forEach((s, i) => {
    const li = document.createElement('li');
    const sample = node('svg', { viewBox: '0 0 40 14', width: 40, height: 14, 'aria-hidden': 'true', focusable: 'false', class: `chart-series chart-series-${i}` });
    node('path', { d: 'M2 7L38 7', class: 'chart-line' }, sample);
    marker(MARKERS[i % MARKERS.length]!, 20, 7, 'chart-dot', sample);
    const name = document.createElement('span');
    name.textContent = s.name;
    li.append(sample, name);
    legend.appendChild(li);
  });
  // The text alternative: the same numbers, as sentences.
  const desc = document.createElement('div');
  desc.id = 'chart-desc';
  desc.className = 'visually-hidden';
  const summary = document.createElement('p');
  summary.textContent = text.summary;
  desc.appendChild(summary);
  for (const s of series) {
    const p = document.createElement('p');
    p.textContent = text.describe(s.name, s.points.map((pt) => text.point(pt.label, String(pt.ms))).join(', '));
    desc.appendChild(p);
  }
  host.appendChild(desc);
}
const table = document.getElementById('board-sweep');
const host = document.getElementById('sweep-chart');
const legend = document.getElementById('chart-legend');
if (table instanceof HTMLTableElement && host !== null && legend !== null) {
  const series = readSweep(table);
  drawChart(host, legend, series);
  let drawnWidth = host.clientWidth;
  addEventListener('resize', () => {
    if (host.clientWidth === drawnWidth) return;
    drawnWidth = host.clientWidth;
    drawChart(host, legend, series);
  });
}
