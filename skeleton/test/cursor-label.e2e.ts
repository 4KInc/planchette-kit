/**
 * The word being dwelt on stays readable. The head pointer is placed at the centre of a label (the Board's longest words,
 * and a Séance letter) and held through a whole dwell, from arrival to just before the select. At every step, no stroke
 * or fill of the cursor (the planchette, or the frame) that is drawn may cross the label's text box. The check reads the
 * text box from the DOM (a Range over the label) and samples it every 2 px against the drawn SVG geometry
 * (`isPointInStroke` and `isPointInFill` on each visible cursor shape), so a shape that is hidden or only has an empty
 * bounding box over the label does not count as a hit, and one that crosses it does. A control puts the planchette over a
 * label on purpose and requires the check to find it, so the check cannot pass by looking at nothing.
 */
import { expect, test, type Page } from '@playwright/test';
async function open(page: Page, path: string): Promise<void> {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => {
    if (navigator.mediaDevices !== undefined) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}
function lookAt(page: Page, hook: string, targetId: string, n: number, t0: number): Promise<number> {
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
/** How many 2 px samples of the label's text box are covered by a drawn stroke or a fill (above 5 % opacity) of the cursor. */
function coveredSamples(page: Page, targetId: string): Promise<{ hits: number; samples: number; box: { w: number; h: number }; shapes: number }> {
  return page.evaluate((id) => {
    const label = document.querySelector(`[data-planchette-target="${id}"]`)!;
    const range = document.createRange();
    range.selectNodeContents(label);
    const box = range.getBoundingClientRect();
    const shapes: SVGGeometryElement[] = [];
    for (const svg of Array.from(document.querySelectorAll('svg[data-planchette="pointer-cursor"], svg[data-planchette="pointer-frame"]'))) {
      if (getComputedStyle(svg).display === 'none') continue;
      for (const el of Array.from(svg.querySelectorAll<SVGGeometryElement>('path, circle, rect'))) shapes.push(el);
    }
    let hits = 0;
    let samples = 0;
    for (let y = box.top; y <= box.bottom; y += 2) {
      for (let x = box.left; x <= box.right; x += 2) {
        samples++;
        const covered = shapes.some((el) => {
          const cs = getComputedStyle(el);
          const m = el.getScreenCTM();
          if (m === null) return false;
          const pt = new DOMPoint(x, y).matrixTransform(m.inverse());
          const stroked = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0 && parseFloat(cs.strokeOpacity) > 0;
          const filled = cs.fill !== 'none' && parseFloat(cs.fillOpacity) > 0.05;
          return (stroked && el.isPointInStroke(pt)) || (filled && el.isPointInFill(pt));
        });
        if (covered) hits++;
      }
    }
    return { hits, samples, box: { w: box.width, h: box.height }, shapes: shapes.length };
  }, targetId);
}
const CASES = [
  { name: 'Board "different"', path: '/board/', hook: 'planchetteBoard', id: 'core-different', begin: false },
  { name: 'Board "finished"', path: '/board/', hook: 'planchetteBoard', id: 'core-finished', begin: false },
  { name: 'Séance letter W', path: '/seance/', hook: 'planchetteSeance', id: 'letter-w', begin: true },
  { name: 'Séance letter H', path: '/seance/', hook: 'planchetteSeance', id: 'letter-h', begin: true },
] as const;
for (const c of CASES) {
  test(`${c.name}: no cursor stroke crosses the label at any point of the dwell`, async ({ page }) => {
    await open(page, c.path);
    await page.locator('#mode').selectOption('head + dwell');
    let t = (await page.evaluate(() => performance.now())) + 300;
    t = await lookAt(page, c.hook, 'centre', 60, t);
    if (c.begin) {
      t = await lookAt(page, c.hook, 'begin', 100, t);
      await page.locator('#board-section').waitFor({ state: 'visible' });
      t = await lookAt(page, c.hook, 'rest-area', 60, t);
    }
    await page.evaluate((h) => {
      const hooks = window as unknown as Record<string, { planchette: EventTarget }>;
      const store = window as unknown as { __max: number };
      store.__max = 0;
      hooks[h]!.planchette.addEventListener('dwell-progress', (e) => (store.__max = Math.max(store.__max, (e as CustomEvent<{ progress: number }>).detail.progress)));
    }, c.hook);
    // From the pointer's arrival, through the dwell, to just before the select (2100 ms is about 64 samples at 33 ms).
    const seen: number[] = [];
    let readable = 0;
    for (const n of [12, 12, 12, 12, 8]) {
      t = await lookAt(page, c.hook, c.id, n, t);
      const r = await coveredSamples(page, c.id);
      expect(r.samples, 'the label has a text box to sample').toBeGreaterThan(50);
      expect(r.hits, `${c.name}: cursor strokes over the label at progress ${await page.evaluate(() => (window as unknown as { __max: number }).__max)}`).toBe(0);
      seen.push(await page.evaluate(() => Number(document.querySelector('svg[data-planchette="pointer-frame"]')?.getAttribute('data-progress') ?? 0)));
      readable++;
    }
    expect(readable).toBe(5);
    expect(Math.max(...seen), 'the dwell was in progress during the check').toBeGreaterThan(0.3);
    await expect(page.locator('svg[data-planchette="pointer-frame"]')).toBeVisible();
    // The pointer is on the label: the planchette is hidden and the frame is what shows.
    await expect(page.locator('svg[data-planchette="pointer-cursor"]')).toBeHidden();
    // Control: the planchette drawn over this label on purpose is found by the same check.
    await page.evaluate((id) => {
      const label = document.querySelector(`[data-planchette-target="${id}"]`)!.getBoundingClientRect();
      const svg = document.querySelector<SVGSVGElement>('svg[data-planchette="pointer-cursor"]')!;
      svg.setAttribute('data-visible', 'true');
      svg.style.transform = `translate(${label.x + label.width / 2 - 36}px, ${label.y + label.height / 2 - 33}px)`;
    }, c.id);
    const control = await coveredSamples(page, c.id);
    expect(control.hits, 'the check finds a planchette drawn over the label').toBeGreaterThan(0);
  });
}
test('the longest Board labels are "different" and "finished" among the core words', async ({ page }) => {
  await open(page, '/board/');
  const widths = await page.evaluate(() =>
    Array.from(document.querySelectorAll('#core-grid [data-planchette-target]')).map((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return { id: el.getAttribute('data-planchette-target')!, w: r.getBoundingClientRect().width };
    }),
  );
  const top2 = widths.sort((a, b) => b.w - a.w).slice(0, 2).map((x) => x.id).sort();
  expect(top2).toEqual(['core-different', 'core-finished']);
});
