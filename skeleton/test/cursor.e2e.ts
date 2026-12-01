/**
 * The shared planchette cursor (src/ui/pointer-cursor.ts) on the landing page, the Board, Séance and the demo, from
 * synthetic head samples (no camera): it shows in head mode and not with the mouse; between targets it is the planchette
 * with its window centred on the pointer; over a target the planchette steps aside and a frame stands just outside the
 * target's border, and dwell progress fills that frame; it ignores the pointer, it moves no target, and the dwell outline
 * on the target is still drawn (the cursor adds to it). That nothing covers a label is in cursor-label.e2e.ts.
 */
import { expect, test, type Page } from '@playwright/test';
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
      if ((id as string).startsWith('xy:')) {
        [x, y] = (id as string).slice(3).split(',').map(Number) as [number, number];
      } else if (id !== 'centre') {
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
        const hooks = window as unknown as Record<string, { planchette: EventTarget }>;
        const store = window as unknown as { __last: { x: number; y: number } | null };
        store.__last = null;
        hooks[h]!.planchette.addEventListener('pointer-move', (e) => (store.__last = (e as CustomEvent<{ x: number; y: number }>).detail));
      }, hook);
      await page.locator('#mode').selectOption('head + dwell');
      // The layout in head mode before any pointer exists (the mode change itself may relabel a control; the cursor must not).
      const before = await page.evaluate((h) => JSON.stringify((window as unknown as Record<string, { planchette: { getTargets(): Array<{ id: string }> } }>)[h]!.planchette.getTargets().filter((t) => !(h === 'planchetteDemo' && (t.id === 'home' || t.id === 'camera-toggle')))), hook);
      let t = (await page.evaluate(() => performance.now())) + 300;
      t = await lookAt(page, hook, 'centre', 60, t);
      // Between targets: the planchette, with its window on the pointer; no frame.
      const gap = await page.evaluate((h) => {
        const targets = (window as unknown as Record<string, { planchette: { getTargets(): Array<{ rect: { x: number; y: number; width: number; height: number } }> } }>)[h]!.planchette.getTargets();
        for (let y = 120; y < innerHeight - 40; y += 8) {
          for (let x = 40; x < innerWidth - 40; x += 8) {
            if (!targets.some((q) => x >= q.rect.x - 12 && x < q.rect.x + q.rect.width + 12 && y >= q.rect.y - 12 && y < q.rect.y + q.rect.height + 12)) return { x, y };
          }
        }
        return null;
      }, hook);
      if (gap !== null) {
        t = await lookAt(page, hook, `xy:${gap.x},${gap.y}`, 60, t);
        await expect(cursor).toBeVisible();
        await expect(page.locator('svg[data-planchette="pointer-frame"]')).toBeHidden();
        await expect(cursor.locator('.pk-cursor-body')).toHaveCount(1);
        await expect(cursor.locator('.pk-cursor-window')).toHaveCount(1);
        expect(await cursor.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
        expect(await cursor.getAttribute('aria-hidden')).toBe('true');
        const where = await page.evaluate(() => {
          const w = document.querySelector('svg[data-planchette="pointer-cursor"] .pk-cursor-window')!.getBoundingClientRect();
          const last = (window as unknown as { __last: { x: number; y: number } }).__last;
          return { cx: w.x + w.width / 2, cy: w.y + w.height / 2, px: last.x, py: last.y };
        });
        expect(Math.abs(where.cx - where.px)).toBeLessThan(1.5);
        expect(Math.abs(where.cy - where.py)).toBeLessThan(1.5);
      }
      // Over a target: the planchette steps aside, a frame stands outside the border box, and its arc fills with the dwell.
      t = await lookAt(page, hook, targetId!, p.name === 'demo' ? 35 : 50, t);
      const frame = page.locator('svg[data-planchette="pointer-frame"]');
      await expect(frame).toBeVisible();
      await expect(cursor).toBeHidden();
      expect(await frame.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
      expect(await frame.getAttribute('aria-hidden')).toBe('true');
      const geometry = await page.evaluate((id) => {
        const cell = document.querySelector(`[data-planchette-target="${id}"]`)!.getBoundingClientRect();
        const line = document.querySelector('svg[data-planchette="pointer-frame"] .pk-frame-line')!.getBoundingClientRect();
        const frameEl = document.querySelector('svg[data-planchette="pointer-frame"]')!;
        return { outside: [cell.left - line.left, cell.top - line.top, line.right - cell.right, line.bottom - cell.bottom], progress: Number(frameEl.getAttribute('data-progress')) };
      }, targetId!);
      for (const gapPx of geometry.outside) expect(gapPx, 'frame is outside the border box').toBeGreaterThanOrEqual(3);
      expect(geometry.progress, 'dwell progress shown on the frame').toBeGreaterThan(0);
      // The dwell outline on the target is still drawn.
      await expect(page.locator('svg[data-planchette="dwell-ring"]').first()).toBeAttached();
      // No target moved or changed size (the demo's header buttons are as wide as their text, which changes with the camera state).
      expect(await page.evaluate((h) => JSON.stringify((window as unknown as Record<string, { planchette: { getTargets(): Array<{ id: string }> } }>)[h]!.planchette.getTargets().filter((q) => !(h === 'planchetteDemo' && (q.id === 'home' || q.id === 'camera-toggle')))), hook)).toBe(before);
    });
  });
}
