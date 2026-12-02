/**
 * The ?rec=1 recording panel never covers text in the side column. After the first selection the Board's status line in
 * #rest-area becomes the two-line privacy sentence, and the panel, which had no free band in the column and fell back to
 * lying over the bottom of the rest area, covered its second line. Now it finds real free space (a band in the column, or
 * the band under the rest area's text), shows its one-line form when only a short band is free, and otherwise takes its own
 * space below the column. Checked at 1366x768, 1280x720 and 1920x1080, in Mouse, Head + dwell and Switch scanning, before
 * and after a selection. The panel's box must meet no line of text in the column (each line measured with a Range, clipped
 * to the scrolling box that holds it), no control and no target.
 */
import { expect, test, type Page } from '@playwright/test';
interface Hit { what: string }
type Win = { planchetteBoard: { planchette: import('@planchette/skeleton').Planchette }; __hl?: { kind: string; targetId: string; targetIds: string[] }; __selects: number };
const SIZES = [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
] as const;
async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto('/board/?rec=1');
  await page.waitForFunction(() => (window as unknown as Partial<Win>).planchetteBoard !== undefined);
  await page.waitForLoadState('networkidle');
}
/** What the panel meets: text lines, controls and targets in the side column (page coordinates). */
function meets(page: Page): Promise<{ hits: Hit[]; placed: string | null; compact: boolean; rect: { x: number; y: number; w: number; h: number }; viewportH: number; text: string }> {
  return page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('[data-planchette="recording-panel"]')!;
    const p = panel.getBoundingClientRect();
    const side = document.querySelector('.side')!;
    const clipped = (node: Node, r: DOMRect): DOMRect | null => {
      let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
      for (let e = node.parentElement; e !== null && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
          const b = e.getBoundingClientRect();
          x1 = Math.max(x1, b.left); y1 = Math.max(y1, b.top); x2 = Math.min(x2, b.right); y2 = Math.min(y2, b.bottom);
        }
      }
      return x2 > x1 && y2 > y1 ? new DOMRect(x1, y1, x2 - x1, y2 - y1) : null;
    };
    const hits: Array<{ what: string }> = [];
    const meetsBox = (r: DOMRect): boolean => !(r.right <= p.left || p.right <= r.left || r.bottom <= p.top || p.bottom <= r.top);
    const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
      if ((n.textContent ?? '').trim() === '') continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const q of Array.from(range.getClientRects())) {
        const c = clipped(n, q);
        if (c !== null && meetsBox(c)) hits.push({ what: `text "${(n.textContent ?? '').trim().slice(0, 30)}" at ${Math.round(c.x)},${Math.round(c.y)}` });
      }
    }
    for (const el of Array.from(side.querySelectorAll<HTMLElement>('button, select, input, [data-planchette-target]:not(#rest-area)'))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && meetsBox(r)) hits.push({ what: `control ${el.getAttribute('data-planchette-target') ?? el.id ?? el.tagName}` });
    }
    return {
      hits,
      placed: panel.getAttribute('data-placed'),
      compact: panel.getAttribute('data-compact') === 'true',
      rect: { x: p.x, y: p.y, w: p.width, h: p.height },
      viewportH: innerHeight,
      text: panel.textContent ?? '',
    };
  });
}
async function lookAt(page: Page, targetId: string, n: number, t0: number): Promise<number> {
  return page.evaluate(
    ([id, count, start]) => {
      const planchette = (window as unknown as Win).planchetteBoard.planchette;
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
    [targetId, n, t0] as const,
  );
}
async function select(page: Page, mode: 'mouse' | 'head + dwell' | 'scan'): Promise<void> {
  if (mode === 'mouse') {
    await page.locator('[data-planchette-target="core-i"]').click();
  } else if (mode === 'head + dwell') {
    let t = (await page.evaluate(() => performance.now())) + 300;
    t = await lookAt(page, 'centre', 60, t);
    await lookAt(page, 'core-i', 100, t);
  } else {
    await page.evaluate(() => {
      const w = window as unknown as Win;
      w.__selects = 0;
      w.planchetteBoard.planchette.addEventListener('highlight', (e) => (w.__hl = e.detail));
      w.planchetteBoard.planchette.addEventListener('select', () => w.__selects++);
      w.planchetteBoard.planchette.setProfile({ scanInterval: 900, scanLoopsBeforePause: 10 });
    });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (let guard = 0; guard < 300 && (await page.evaluate(() => (window as unknown as Win).__selects)) === 0; guard++) {
      const h = await page.evaluate(() => (window as unknown as Win).__hl);
      if ((h?.kind === 'row' && h.targetIds.includes('core-i')) || (h?.kind === 'item' && h.targetId === 'core-i')) {
        await page.keyboard.down(' ');
        await page.waitForTimeout(80);
        await page.keyboard.up(' ');
        await page.waitForTimeout(600);
      }
      await page.waitForTimeout(40);
    }
  }
  await expect(page.locator('[data-planchette="recording-panel"] .pk-rec-counts')).toContainText(/Selections 1|Selections 1\./);
  await page.waitForTimeout(120); // the panel is placed again on the next frame
}
for (const size of SIZES) {
  for (const mode of ['mouse', 'head + dwell', 'scan'] as const) {
    test(`${size.width}x${size.height}, ${mode}: the panel covers no text, before and after a selection`, async ({ page }) => {
      test.setTimeout(120_000);
      await open(page, size);
      await page.locator('#mode').selectOption(mode);
      await page.waitForTimeout(120);
      const before = await meets(page);
      expect(before.hits, `before: ${JSON.stringify(before.rect)} ${before.placed}`).toEqual([]);
      await select(page, mode);
      const after = await meets(page);
      expect(after.hits, `after: ${JSON.stringify(after.rect)} ${after.placed} ${after.compact ? 'compact' : ''}`).toEqual([]);
      // With the two-line status line (Mouse, scanning, or the first-run hint) the panel is in view, not pushed below the page.
      expect(after.placed, 'placed in free space, not below the column').not.toBe('below');
      expect(after.rect.y + after.rect.h, 'inside the viewport').toBeLessThanOrEqual(after.viewportH);
      expect(after.text).toContain('Selections 1');
    });
  }
  test(`${size.width}x${size.height}: the long needs-the-camera hint (Head + dwell after a Mouse selection) is covered by nothing either`, async ({ page }) => {
    await open(page, size);
    await page.locator('#mode').selectOption('mouse');
    await select(page, 'mouse');
    await page.locator('#mode').selectOption('head + dwell'); // camera off: the long hint fills the status line
    await page.waitForTimeout(250);
    const r = await meets(page);
    expect(r.hits, `${JSON.stringify(r.rect)} ${r.placed}`).toEqual([]);
  });
}
