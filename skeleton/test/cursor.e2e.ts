/**
 * The shared planchette cursor (src/ui/pointer-cursor.ts) on the landing page, the Board, Séance and the demo, from
 * synthetic head samples (no camera): it shows in head mode and not with the mouse, it is the planchette drawing with
 * its window centred on the pointer, it ignores the pointer, it moves no target, dwell progress fills the ring inside its
 * window, and the dwell outline on the target is still drawn (the cursor adds to it).
 */
import { expect, test, type Page } from '@playwright/test';
type Win = { [k: string]: unknown };
const PAGES = [
  { name: 'landing', path: '/', hook: 'planchetteLanding', target: 'card-board' },
  { name: 'board', path: '/board/', hook: 'planchetteBoard', target: 'core-want' },
  { name: 'seance', path: '/seance/', hook: 'planchetteSeance', target: 'begin' },
  { name: 'demo', path: '/demo/', hook: 'planchetteDemo', target: '' },
] as const;
async function open(page: Page, path: string): Promise<void> {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => {
    if (navigator.mediaDevices !== undefined) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}
/** Synthetic head samples looking at a target's centre (or the screen centre), 33 ms apart; returns the last time. */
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
for (const p of PAGES) {
  test.describe(p.name, () => {
    test('mouse mode: no cursor; head mode: the planchette follows the head, moves no target, and its ring fills with the dwell', async ({ page }) => {
      await open(page, p.path);
      const targetId = p.target !== '' ? p.target : await page.locator('.grid .target').first().getAttribute('data-planchette-target');
      const hook = p.hook;
      const cursor = page.locator('svg[data-planchette="pointer-cursor"]');
      await page.locator('#mode').selectOption('mouse');
      await expect(cursor).toBeHidden();
      await page.evaluate((h) => {
        const w = window as unknown as Win & Record<string, { planchette: EventTarget }>;
        w.__last = null;
        w[h]!.planchette.addEventListener('pointer-move', (e) => (w.__last = (e as CustomEvent).detail));
        w.__max = 0;
        w.__sel = 0;
        w[h]!.planchette.addEventListener('dwell-progress', (e) => (w.__max = Math.max(w.__max as number, (e as CustomEvent).detail.progress)));
        w[h]!.planchette.addEventListener('select', () => (w.__sel as number)++);
      }, hook);
      await page.locator('#mode').selectOption('head + dwell');
      // The layout in head mode before any pointer exists (the mode change itself may relabel a control; the cursor must not).
      const before = await page.evaluate((h) => JSON.stringify((window as unknown as Record<string, { planchette: { getTargets(): Array<{ id: string }> } }>)[h]!.planchette.getTargets().filter((t) => !(h === 'planchetteDemo' && (t.id === 'home' || t.id === 'camera-toggle')))), hook);
      let t = (await page.evaluate(() => performance.now())) + 300;
      t = await lookAt(page, hook, 'centre', 60, t);
      t = await lookAt(page, hook, targetId!, p.name === 'demo' ? 35 : 50, t);
      await expect(cursor).toBeVisible();
      // The drawing: the planchette's body and window, with the ring inside the window; nothing in it takes the pointer.
      await expect(cursor.locator('.pk-cursor-body')).toHaveCount(1);
      await expect(cursor.locator('.pk-cursor-window')).toHaveCount(1);
      expect(await cursor.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
      expect(await cursor.getAttribute('aria-hidden')).toBe('true');
      // The window's centre is the pointer.
      const where = await page.evaluate(() => {
        const svg = document.querySelector('svg[data-planchette="pointer-cursor"]')!;
        const w = svg.querySelector('.pk-cursor-window')!.getBoundingClientRect();
        const last = (window as unknown as { __last: { x: number; y: number } }).__last;
        return { cx: w.x + w.width / 2, cy: w.y + w.height / 2, px: last.x, py: last.y };
      });
      expect(Math.abs(where.cx - where.px)).toBeLessThan(1.5);
      expect(Math.abs(where.cy - where.py)).toBeLessThan(1.5);
      // The ring inside the window fills as the dwell builds, and sits inside the window.
      const ring = await page.evaluate(() => {
        const svg = document.querySelector('svg[data-planchette="pointer-cursor"]')!;
        const win = svg.querySelector('.pk-cursor-window')!.getBoundingClientRect();
        const arc = svg.querySelector('.pk-cursor-arc')!;
        const a = arc.getBoundingClientRect();
        return { progress: Number(svg.getAttribute('data-progress')), inside: a.left >= win.left && a.right <= win.right && a.top >= win.top && a.bottom <= win.bottom, stroke: getComputedStyle(arc).stroke };
      });
      expect(ring.progress, 'dwell progress shown in the ring').toBeGreaterThan(0);
      expect(ring.inside, 'ring inside the window').toBe(true);
      // The dwell outline on the target is still drawn.
      await expect(page.locator('svg[data-planchette="dwell-ring"]').first()).toBeAttached();
      // No target moved or changed size (the demo's header buttons are as wide as their text, which changes with the camera state).
      expect(await page.evaluate((h) => JSON.stringify((window as unknown as Record<string, { planchette: { getTargets(): Array<{ id: string }> } }>)[h]!.planchette.getTargets().filter((t) => !(h === 'planchetteDemo' && (t.id === 'home' || t.id === 'camera-toggle')))), hook)).toBe(before);
    });
  });
}
