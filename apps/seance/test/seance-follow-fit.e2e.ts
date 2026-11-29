/**
 * Follow rounds and the Start view: the page fits at 1366x768 and 1920x1080 in every phase of a hop (no scroll, every
 * target inside the viewport, the planchette 16 px clear of every other target), and axe-core finds no violation on the
 * Start view, a Follow Round (level 0 and level 2 with the Suggestion open), the Follow Summary and a Follow Round under
 * reduced motion. Runs under the `seance` and `seance-built` projects. No camera, no sound.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { SIZES, beginFollow, chooseMode, dwellOn, lookAt, open, openStart, pointAway, spellHop, spirit, startHeadDwell, tap, target, waitPhase, type Win } from './seance-e2e-helpers';
async function axe(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
const gap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }): number => {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)));
  return Math.hypot(dx, dy);
};
const allTargets = (page: Page) =>
  page.evaluate(() => (window as unknown as Win).planchetteSeance.planchette.getTargets().map((t) => ({ id: t.id, rect: t.rect })));
async function fits(page: Page, size: { width: number; height: number }): Promise<void> {
  const doc = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }));
  expect(doc.sh, 'no vertical scroll').toBeLessThanOrEqual(size.height);
  expect(doc.sw, 'no horizontal scroll').toBeLessThanOrEqual(size.width);
  const all = await allTargets(page);
  for (const { id, rect } of all) {
    expect(rect.x, id).toBeGreaterThanOrEqual(0);
    expect(rect.y, id).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width, id).toBeLessThanOrEqual(size.width);
    expect(rect.y + rect.height, id).toBeLessThanOrEqual(size.height);
  }
  const s = all.find((t) => t.id.startsWith('spirit-'));
  if (s !== undefined) {
    expect(s.rect.width).toBeGreaterThanOrEqual(96);
    expect(s.rect.height).toBeGreaterThanOrEqual(96);
    for (const o of all) if (o.id !== s.id) expect(gap(s.rect, o.rect), `${s.id} vs ${o.id}`).toBeGreaterThanOrEqual(16);
  }
}
for (const size of SIZES) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.setTimeout(90_000);
    test('a Follow Round fits in the pause, along the travel and in the hold, and the Follow Summary fits', async ({ page }) => {
      await open(page, size, undefined, { begin: false });
      await beginFollow(page, 'fast');
      await fits(page, size); // the pause
      let travelSamples = 0;
      for (let i = 0; i < 60 && (await spirit(page))?.phase !== 'hold'; i++) {
        if ((await spirit(page))?.phase === 'travel') travelSamples++;
        await fits(page, size);
        await page.waitForTimeout(60);
      }
      expect(travelSamples).toBeGreaterThan(5);
      await fits(page, size); // the hold
      await spellHop(page);
      await spellHop(page);
      await spellHop(page);
      await expect(page.locator('#summary-section')).toBeVisible();
      await fits(page, size);
      expect((await allTargets(page)).map((t) => t.id).sort()).toEqual(['camera-toggle', 'cancel', 'change-round', 'home', 'next-round', 'rest-area', 'sound-toggle', 'stop', 'undo']);
      const [change, next] = await Promise.all(['change-round', 'next-round'].map(async (id) => (await target(page, id).boundingBox())!));
      expect(next!.x - (change!.x + change!.width)).toBeGreaterThanOrEqual(3 * 16 - 0.5);
    });
    test('the hold in the last row (GOODBYE) and the first row (YES) stays inside the viewport', async ({ page }) => {
      // The planchette's square is 4 % of its height below the cell's, so the bottom row is the case to check.
      await open(page, size, undefined, { begin: false });
      const bottom = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('#board [data-row="5"][data-col="1"]')!;
        const r = el.getBoundingClientRect();
        const s = r.height;
        return { bottom: r.y + r.height / 2 - 0.46 * s + s, vh: innerHeight };
      });
      expect(bottom.bottom).toBeLessThanOrEqual(bottom.vh);
    });
  });
}
test.describe('axe on the Start view and on Follow Rounds', () => {
  test.setTimeout(120_000);
  test('the Start view', async ({ page }) => {
    await openStart(page);
    await axe(page);
  });
  test('the Start view with Follow disabled (scanning) and with reduced motion on', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStart(page);
    await chooseMode(page, 'scan');
    await expect(page.locator('#start-hint')).toContainText('Follow needs a pointer');
    await expect(page.locator('#start-hint')).toContainText('Reduced motion is on');
    await axe(page);
  });
  test('a Follow Round at level 0, while it travels and in its hold', async ({ page }) => {
    await openStart(page);
    await beginFollow(page, 'slow');
    await waitPhase(page, 'travel');
    await axe(page);
    await waitPhase(page, 'hold', 30_000);
    await axe(page);
  });
  test('the Follow Summary, and a Follow Round under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStart(page);
    await beginFollow(page, 'fast');
    await axe(page);
    await spellHop(page);
    await spellHop(page);
    await spellHop(page);
    await expect(page.locator('#summary-section')).toBeVisible();
    await pointAway(page);
    await axe(page);
    await tap(page, 'change-round');
    await expect(page.locator('#start-section')).toBeVisible();
  });
  test('a Follow Round at level 2 with the Suggestion open (head + dwell, synthetic samples)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // step moves keep the test short
    await openStart(page);
    let t = await startHeadDwell(page);
    t = await dwellOn(page, 'type-follow', t);
    await expect(target(page, 'type-follow')).toHaveAttribute('aria-pressed', 'true');
    t = await dwellOn(page, 'speed-fast', t);
    await expect(target(page, 'speed-fast')).toHaveAttribute('aria-pressed', 'true');
    t = await dwellOn(page, 'begin', t);
    await expect(page.locator('#board-section')).toBeVisible();
    const lose = async (): Promise<void> => {
      await waitPhase(page, 'hold');
      t = await lookAt(page, 'rest-area', 8, t);
      await page.waitForTimeout(1700);
    };
    for (let hop = 0; hop < 2; hop++) {
      await lose();
      const id = (await spirit(page))!.id;
      t = await dwellOn(page, id, t); // spelled, but it was a lost hop
    }
    await lose(); // the third hop is lost as well (level 1 by now)
    expect(await page.locator('.page').getAttribute('data-support')).toBe('1');
    t = await dwellOn(page, 'undo', t); // a hop back, so there is a fourth hop to lose
    await lose();
    await expect(page.locator('.page')).toHaveAttribute('data-support', '2');
    await expect(target(page, 'suggest-apply')).toBeVisible();
    await axe(page);
  });
});
