/**
 * The landing page (/), the skeleton demo (/demo/) and the simulator page (/simulator/) in a real browser:
 * no scrolling at 1366x768 and 1920x1080, no clipped label, text at 4.5:1, axe finds nothing, the camera
 * starts only on a press, and a dwell on a landing card (or on the shared header's home link) opens it.
 * Runs against the dev server (`chromium`) and the built output (`built`). Synthetic samples only:
 * `getUserMedia` is wrapped to count and refuse calls.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
const SIZES = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
] as const;
type Win = { __gum: number; [k: string]: unknown };
async function open(page: Page, path: string, size: { width: number; height: number } = SIZES[0]): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(String(e)));
  await page.setViewportSize(size);
  await page.addInitScript(() => {
    const w = window as unknown as Win;
    w.__gum = 0;
    if (navigator.mediaDevices !== undefined) {
      navigator.mediaDevices.getUserMedia = () => {
        w.__gum++;
        return Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
      };
    }
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  return problems;
}
async function noScroll(page: Page): Promise<void> {
  const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
  expect(m.sh, 'scrollHeight <= innerHeight').toBeLessThanOrEqual(m.ih);
  expect(m.sw, 'scrollWidth <= innerWidth').toBeLessThanOrEqual(m.iw);
}
async function noClippedText(page: Page): Promise<void> {
  const clipped = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('.target, .card, .pk-home, .pk-camera-button, button, th, td, section, summary'))
      .filter((e) => e.offsetParent !== null)
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
      .map((e) => `${e.tagName} "${(e.textContent ?? '').trim().slice(0, 30)}" ${e.scrollWidth}x${e.scrollHeight} > ${e.clientWidth}x${e.clientHeight}`),
  );
  expect(clipped).toEqual([]);
}
/** Every rendered target is at least the Profile's target size (96 x 96 at the defaults) and inside the viewport. */
async function targetsFit(page: Page): Promise<void> {
  const bad = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-planchette-target]'))
      .map((e) => ({ id: e.dataset.planchetteTarget, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 96 || r.height < 96 || r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight)
      .map(({ id, r }) => `${id} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
  expect(bad).toEqual([]);
}
// WCAG contrast from the real computed colours (backgrounds are solid or gradients of the surface tokens).
async function textContrast(page: Page): Promise<void> {
  const pairs = await page.evaluate(() => {
    const solid = (el: Element): string => {
      for (let e: Element | null = el; e !== null; e = e.parentElement) {
        const cs = getComputedStyle(e);
        const img = cs.backgroundImage;
        if (img !== 'none') {
          // The lightest stop of a gradient is the worst case for light text.
          const stops = img.match(/rgba?\([^)]*\)/g) ?? [];
          if (stops.length > 0) return stops.sort().reverse()[0]!;
        }
        if (!/rgba\(.*, 0\)|transparent/.test(cs.backgroundColor)) return cs.backgroundColor;
      }
      return 'rgb(255, 255, 255)';
    };
    return Array.from(document.querySelectorAll('h1, h2, p, span, a, button, label, select, summary, th, td, li, caption, code'))
      .filter((e) => Array.from(e.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''))
      .filter((e) => (e as HTMLElement).offsetParent !== null || getComputedStyle(e).position === 'fixed')
      .map((e) => ({ what: `${e.tagName} ${(e.textContent ?? '').trim().slice(0, 24)}`, fg: getComputedStyle(e).color, bg: solid(e) }));
  });
  const rgb = (c: string): number[] => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
  const lum = (c: number[]): number => {
    const ch = (v: number) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * ch(c[0]!) + 0.7152 * ch(c[1]!) + 0.0722 * ch(c[2]!);
  };
  expect(pairs.length).toBeGreaterThan(5);
  for (const p of pairs) {
    const [a, b] = [lum(rgb(p.fg)), lum(rgb(p.bg))].sort((x, y) => y - x);
    expect((a! + 0.05) / (b! + 0.05), `${p.what}: ${p.fg} on ${p.bg}`).toBeGreaterThanOrEqual(4.5);
  }
}
async function axe(page: Page): Promise<void> {
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
/** Synthetic head samples at a target's centre, 33 ms apart (the inverse of the default head mapping). */
async function lookAt(page: Page, hook: string, targetId: string | 'centre', n: number, t0: number): Promise<number> {
  return page.evaluate(
    ([h, id, count, start]) => {
      const planchette = (window as unknown as Record<string, { planchette: { feedSamples(s: unknown[]): void } }>)[h as string]!.planchette;
      let x = (innerWidth - 1) / 2;
      let y = (innerHeight - 1) / 2;
      if (id !== 'centre') {
        const r = document.querySelector(`[data-planchette-target="${id}"]`)!.getBoundingClientRect();
        x = r.x + r.width / 2;
        y = r.y + r.height / 2;
      }
      const inv = (u: number): number => {
        const dz = (u - 0.5) * 2 * 14.5;
        return dz === 0 ? 0 : Math.sign(dz) * (Math.abs(dz) + 0.5);
      };
      const rotation = { yaw: inv(x / (innerWidth - 1)), pitch: inv(1 - y / (innerHeight - 1)) };
      const samples = [];
      let t = start as number;
      for (let i = 0; i < (count as number); i++) {
        samples.push({ now: (t += 33), source: 'camera' as const, faces: [{ bbox: { cx: 0.5, cy: 0.5, w: 0.3, h: 0.3 }, rotation, confidence: 1, gestureScores: { jawOpen: 0, browRaise: 0 } }] });
      }
      planchette.feedSamples(samples);
      return t;
    },
    [hook, targetId, n, t0] as const,
  );
}
for (const size of SIZES) {
  test.describe(`${size.width}x${size.height}`, () => {
    test('landing: fits with no scrolling, every target full size, no clipped label', async ({ page }) => {
      const problems = await open(page, '/', size);
      await noScroll(page);
      await targetsFit(page);
      await noClippedText(page);
      expect(problems).toEqual([]);
    });
    test('demo: fits with no scrolling (Advanced closed and open), every target full size, no clipped label', async ({ page }) => {
      const problems = await open(page, '/demo/', size);
      await noScroll(page);
      await targetsFit(page);
      await noClippedText(page);
      await page.getByText('Advanced', { exact: true }).click();
      await expect(page.locator('#profile-json')).toBeVisible();
      await noScroll(page);
      expect(problems).toEqual([]);
    });
    test('simulator: fits with no scrolling and no table overflows its panel', async ({ page }) => {
      const problems = await open(page, '/simulator/', size);
      await noScroll(page);
      await noClippedText(page);
      expect(problems).toEqual([]);
    });
  });
}
test.describe('landing page', () => {
  test('one sentence and four cards that link to the four pages', async ({ page }) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Planchette Kit');
    await expect(page.locator('.intro').first()).toContainText('hands-free web template');
    await expect(page.locator('.intro').first()).toContainText('not a medical device');
    const cards = page.locator('a.card');
    await expect(cards).toHaveCount(4);
    expect(await cards.evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname))).toEqual(['/board/', '/seance/', '/demo/', '/simulator/']);
    // The two sentences live here and in the README, not in a footer (privacy-once.e2e.ts checks every page).
    await expect(page.locator('.intro').nth(1)).toHaveText('Everything stays on this device. No camera picture is stored or sent.');
    await expect(page.locator('footer')).toHaveCount(0);
  });
  test('the no-camera line is in view without scrolling, at 1366x768 and 390 px wide', async ({ page }) => {
    await open(page, '/');
    const hint = page.locator('#controls-message');
    await expect(hint).toContainText('No camera? Mouse, or scanning with Space.');
    const b = (await hint.boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(768);
    await page.setViewportSize({ width: 390, height: 844 });
    const line = page.locator('.no-camera-line');
    await expect(line).toBeVisible();
    await expect(line).toHaveText('No camera? Choose Mouse and click a button, or choose Switch scanning and press Space.');
    const n = (await line.boundingBox())!;
    expect(n.x).toBeGreaterThanOrEqual(0);
    expect(n.x + n.width).toBeLessThanOrEqual(390);
    expect(n.y + n.height).toBeLessThanOrEqual(844);
  });
  test('no camera until a press; the header shows "Camera off" in words', async ({ page }) => {
    await open(page, '/');
    expect(await page.evaluate(() => (window as unknown as Win).__gum)).toBe(0);
    await expect(page.locator('#camera-state')).toHaveText('Camera off');
    await page.getByRole('button', { name: 'Start camera' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as Win).__gum)).toBe(1);
  });
  test('a dwell on a card opens it; the rest area selects nothing', async ({ page }) => {
    await open(page, '/');
    let t = await lookAt(page, 'planchetteLanding', 'centre', 60, 0);
    t = await lookAt(page, 'planchetteLanding', 'rest-area', 90, t); // 3 s on the rest area: nothing happens
    expect(new URL(page.url()).pathname).toBe('/');
    t = await lookAt(page, 'planchetteLanding', 'card-simulator', 30, t); // 1 s: under the 2100 ms dwell time
    expect(new URL(page.url()).pathname).toBe('/');
    await Promise.all([page.waitForURL('**/simulator/'), lookAt(page, 'planchetteLanding', 'card-simulator', 60, t)]);
  });
  test('text 4.5:1 and axe finds nothing', async ({ page }) => {
    await open(page, '/');
    await textContrast(page);
    await axe(page);
  });
});
test.describe('demo and simulator pages', () => {
  test('demo: the home link in the shared header is a dwell target that goes home', async ({ page }) => {
    await open(page, '/demo/');
    const t = await lookAt(page, 'planchetteDemo', 'centre', 60, 0);
    await Promise.all([page.waitForURL((u) => u.pathname === '/'), lookAt(page, 'planchetteDemo', 'home', 45, t)]);
  });
  test('demo: no emoji, the spirit icons are SVG, text 4.5:1, axe finds nothing', async ({ page }) => {
    await open(page, '/demo/');
    expect(await page.locator('#grid .target svg').count()).toBe(9);
    expect(await page.locator('body').innerText()).not.toMatch(/\p{Extended_Pictographic}/u);
    await textContrast(page);
    await axe(page);
  });
  test('simulator: the tiles and the Séance line match docs/board-gate.md and docs/seance-gate.md', async ({ page }) => {
    const root = resolve(import.meta.dirname, '../..');
    const boardGate = readFileSync(resolve(root, 'docs/board-gate.md'), 'utf8');
    const seanceGate = readFileSync(resolve(root, 'docs/seance-gate.md'), 'utf8');
    // 1.4 s: the largest of the four layouts at 1400 ms in the seed-1 sweep.
    const row1400 = /^\| 1400 \| (.+) \|$/m.exec(boardGate)![1]!.split(' | ').map(Number);
    // 2.1 s: the worst seed of the 28 Nov rerun, over the four layouts.
    const rerun = boardGate.slice(boardGate.indexOf('## Rerun after the shared chrome'));
    const worst = Math.max(...[...rerun.matchAll(/^\| [a-z]+-\d+ \| [^|]+ \| ([\d.]+) \(seed \d+\) \|$/gm)].map((m) => Number(m[1])));
    // Cost: the time added per selection, 1400 to 2100 ms (compare, reads-while-pointing).
    const cost = /\| reads-while-pointing, 1400 → 2100 ms \|.*\| \+(\d+) \/ \+\d+ ms/.exec(boardGate)![1]!;
    // Séance: the worst over the last run's six layouts.
    const seanceWorstRows = [...seanceGate.matchAll(/^\| \*\*Worst(?: of seeds 1 to 10)?\*\* \| (.+) \|$/gm)];
    const lastRow = seanceWorstRows[seanceWorstRows.length - 1]![1]!.split(' | ').map((c) => Number(/\*\*([\d.]+)\*\*/.exec(c)![1]));
    expect(lastRow).toHaveLength(6);
    await open(page, '/simulator/');
    await expect(page.locator('#tile-old')).toHaveText(`1.4 s: up to ${Math.max(...row1400)} wrong per 100`);
    await expect(page.locator('#tile-chosen')).toHaveText(`2.1 s: worst ${worst} per 100 (limit 10)`);
    await expect(page.locator('#tile-cost')).toHaveText(`Cost: +${Number(cost) / 1000} s per selection`);
    await expect(page.locator('#seance-line')).toContainText(`worst ${Math.max(...lastRow)}, six layouts`);
    expect(Math.max(...row1400)).toBe(58.6);
    expect(worst).toBe(9.2);
  });
  for (const size of SIZES) {
    test(`simulator ${size.width}x${size.height}: the headline, the chart and the tiles are in view; the chart text is at least 15 px`, async ({ page }) => {
      await open(page, '/simulator/', size);
      for (const sel of ['.sim-title', '.sim-chart', '.tiles', '#all-numbers summary']) {
        const b = (await page.locator(sel).boundingBox())!;
        expect(b.y + b.height, sel).toBeLessThanOrEqual(size.height);
      }
      const sizes = await page.locator('svg.chart text').evaluateAll((ts) => ts.map((t) => { const svg = (t as SVGTextElement).ownerSVGElement!; return parseFloat(getComputedStyle(t).fontSize) * (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width); }));
      expect(sizes.length).toBeGreaterThan(10);
      for (const px of sizes) expect(px).toBeGreaterThanOrEqual(15);
      // Four lines (one per layout), the limit, and the two marked dwell times.
      await expect(page.locator('svg.chart .chart-line')).toHaveCount(4);
      await expect(page.locator('svg.chart .chart-limit-label')).toHaveText('the limit');
      await expect(page.locator('svg.chart .chart-mark-label')).toHaveText(['old default', 'chosen']);
    });
  }
  test('simulator: the chart has a text alternative with the sweep numbers, and "Show all the numbers" opens with Enter and with Space', async ({ page }) => {
    await open(page, '/simulator/');
    const chart = page.locator('svg.chart');
    await expect(chart).toHaveAttribute('role', 'img');
    await expect(chart).toHaveAttribute('aria-describedby', 'chart-desc');
    await expect(page.locator('#chart-desc')).toContainText('spell-1920: 81.6 at 1000 ms, 58.6 at 1400 ms');
    const details = page.locator('#all-numbers');
    const summary = details.locator('summary');
    await expect(details).not.toHaveAttribute('open', '');
    await expect(page.locator('#board-sweep')).toBeHidden();
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(details).toHaveAttribute('open', '');
    await expect(page.locator('#board-sweep')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(details).not.toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(details).toHaveAttribute('open', '');
    await noClippedText(page);
    await textContrast(page);
    await axe(page);
  });
  test('simulator: the tables, the install line, text 4.5:1, axe finds nothing', async ({ page }) => {
    await open(page, '/simulator/');
    await expect(page.locator('#board-seeds tr.chosen th')).toHaveText('2100');
    await expect(page.locator('.install')).toHaveText('https://github.com/4KInc/planchette-kit/tree/main/power-planchette');
    await expect(page.locator('a.pk-home')).toHaveAttribute('href', '/');
    await textContrast(page);
    await axe(page);
  });
});
