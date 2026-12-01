/**
 * Polish task 5: the ?rec=1 recording panel on Séance. No panel without the flag; with it, the counts
 * update for mouse clicks (Undo counted) and for Space switch scanning; it is never a target and never
 * focused; axe stays clean. No camera is used.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, nextId, tap, type HighlightDetail, type Win } from './seance-e2e-helpers';
type W = Win & { __selects: number };
async function open(page: Page, query: string, size = { width: 1366, height: 768 }): Promise<void> {
  await page.setViewportSize(size);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto(`/seance/${query}`);
  await page.waitForFunction(() => (window as unknown as Partial<Win>).planchetteSeance !== undefined);
  await page.waitForLoadState('networkidle');
}
const panel = (page: Page) => page.locator('[data-planchette="recording-panel"]');
async function axe(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
test('no panel without ?rec=1', async ({ page }) => {
  await open(page, '');
  await expect(panel(page)).toHaveCount(0);
});
for (const size of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
  test(`mouse clicks at ${size.width}x${size.height}: Begin, a letter and Undo are counted; the panel covers no target; axe is clean`, async ({ page }) => {
    await open(page, '?rec=1', size);
    await begin(page);
    await tap(page, (await nextId(page))!);
    await tap(page, 'undo');
    await expect(panel(page).locator('.pk-rec-counts')).toHaveText('Selections 3. Undo or delete 1. Mouse.');
    const p = (await panel(page).boundingBox())!;
    const rects = await page.evaluate(() => (window as unknown as Win).planchetteSeance.planchette.getTargets().filter((t) => t.role !== 'rest-area').map((t) => t.rect));
    for (const r of rects) expect(p.x + p.width <= r.x || p.x >= r.x + r.width || p.y + p.height <= r.y || p.y >= r.y + r.height).toBe(true);
    await axe(page);
  });
}
test('Space switch scanning: one selection is counted; the panel is never a target and never focused', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?rec=1');
  await page.evaluate(() => {
    const w = window as unknown as W;
    w.__selects = 0;
    const p = w.planchetteSeance.planchette;
    p.addEventListener('highlight', (e) => (w.__hl = e.detail as HighlightDetail));
    p.addEventListener('select', () => w.__selects++);
    p.setProfile({ scanInterval: 900, scanLoopsBeforePause: 10 });
  });
  await page.locator('#mode').selectOption('scan');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const id = 'begin';
  for (let guard = 0; guard < 300 && (await page.evaluate(() => (window as unknown as W).__selects)) === 0; guard++) {
    const h = await page.evaluate(() => (window as unknown as W).__hl);
    if ((h?.kind === 'row' && h.targetIds.includes(id)) || (h?.kind === 'item' && h.targetId === id)) {
      await page.keyboard.down(' ');
      await page.waitForTimeout(80);
      await page.keyboard.up(' ');
      await page.waitForTimeout(600);
    }
    await page.waitForTimeout(40);
  }
  await expect(panel(page).locator('.pk-rec-counts')).toHaveText('Selections 1. Undo or delete 0. Switch scanning.');
  const ids = await page.evaluate(() => (window as unknown as W).planchetteSeance.planchette.getTargets().map((t) => t.id));
  expect(ids.some((i) => i.includes('rec'))).toBe(false);
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('[data-planchette="recording-panel"]') != null)).toBe(false);
  }
  await axe(page);
});
