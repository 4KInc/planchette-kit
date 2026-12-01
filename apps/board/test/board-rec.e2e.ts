/**
 * Polish task 5: the ?rec=1 recording panel on the Board. No panel without the flag; with it, the counts
 * update for mouse clicks and for Space switch scanning; it is never a target, never in the scan order,
 * never focused by Tab; axe stays clean; it sends nothing and stores nothing. No camera is used.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
interface HighlightDetail { kind: string; targetId: string; targetIds: string[] }
type Win = { __hl?: HighlightDetail; __hlIds: string[]; __selects: number; planchetteBoard: { planchette: import('@planchette/skeleton').Planchette } };
async function open(page: Page, query: string): Promise<string[]> {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto(`/board/${query}`);
  await page.waitForFunction(() => (window as unknown as Partial<Win>).planchetteBoard !== undefined);
  await page.waitForLoadState('networkidle');
  return requests;
}
const panel = (page: Page) => page.locator('[data-planchette="recording-panel"]');
async function tap(page: Page, id: string): Promise<void> {
  const box = (await page.locator(`[data-planchette-target="${id}"]`).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
async function axe(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
test('no panel without ?rec=1', async ({ page }) => {
  await open(page, '');
  await expect(panel(page)).toHaveCount(0);
  await open(page, '?rec=0');
  await expect(panel(page)).toHaveCount(0);
});
test('mouse clicks: selections and Undo or Delete are counted; the panel covers no target; axe is clean; nothing sent or stored', async ({ page }) => {
  const requests = await open(page, '?rec=1');
  await expect(panel(page)).toContainText('Since first selection: not started');
  await page.locator('#mode').selectOption('mouse');
  const storedBefore = await page.evaluate(() => Object.keys(localStorage).sort().join());
  await tap(page, 'core-i');
  await tap(page, 'core-want');
  await tap(page, 'backspace-action');
  await tap(page, 'undo');
  await expect(page.locator('#message-bar')).toHaveText('I want');
  await expect(panel(page).locator('.pk-rec-counts')).toHaveText('Selections 4. Undo or delete 2. Mouse.');
  await expect(panel(page).locator('.pk-rec-time')).toHaveText(/^Since first selection: 0:0\d$/);
  // Covers no target.
  const p = (await panel(page).boundingBox())!;
  const rects = await page.evaluate(() => (window as unknown as Win).planchetteBoard.planchette.getTargets().filter((t) => t.role !== 'rest-area').map((t) => t.rect));
  for (const r of rects) expect(p.x + p.width <= r.x || p.x >= r.x + r.width || p.y + p.height <= r.y || p.y >= r.y + r.height).toBe(true);
  await axe(page);
  // The page stored only what it stores without the panel (the mode), and asked the network for nothing new.
  expect(await page.evaluate(() => Object.keys(localStorage).sort().join())).toBe(storedBefore);
  const origin = new URL(page.url()).origin;
  expect(requests.filter((u) => !u.startsWith(origin))).toEqual([]);
});
test('Space switch scanning: counts update; the panel is never a target, never highlighted, never focused', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?rec=1');
  await page.evaluate(() => {
    const w = window as unknown as Win;
    w.__hlIds = [];
    w.__selects = 0;
    const pl = w.planchetteBoard.planchette;
    pl.addEventListener('highlight', (e) => {
      const d = e.detail as HighlightDetail;
      w.__hl = d;
      w.__hlIds.push(d.targetId, ...d.targetIds);
    });
    pl.addEventListener('select', () => w.__selects++);
    pl.setProfile({ scanInterval: 900, scanLoopsBeforePause: 10 });
  });
  await page.locator('#mode').selectOption('scan');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const id = 'core-want';
  for (let guard = 0; guard < 300 && (await page.evaluate(() => (window as unknown as Win).__selects)) === 0; guard++) {
    const h = await page.evaluate(() => (window as unknown as Win).__hl);
    if ((h?.kind === 'row' && h.targetIds.includes(id)) || (h?.kind === 'item' && h.targetId === id)) {
      await page.keyboard.down(' ');
      await page.waitForTimeout(80);
      await page.keyboard.up(' ');
      await page.waitForTimeout(600);
    }
    await page.waitForTimeout(40);
  }
  await expect(page.locator('#message-bar')).toHaveText('want');
  await expect(panel(page).locator('.pk-rec-counts')).toHaveText('Selections 1. Undo or delete 0. Switch scanning.');
  const ids = await page.evaluate(() => (window as unknown as Win).planchetteBoard.planchette.getTargets().map((t) => t.id));
  expect(ids.some((i) => i.includes('rec'))).toBe(false);
  const highlighted = await page.evaluate(() => (window as unknown as Win).__hlIds);
  expect(highlighted.length).toBeGreaterThan(0);
  expect(highlighted.every((i) => ids.includes(i) || i === '' || i.startsWith('scan-'))).toBe(true);
  expect(await page.evaluate(() => document.querySelector('[data-planchette="recording-panel"]')!.closest('[data-planchette-target]'))).toBeNull();
  // Tab through the whole page: focus never lands in the panel.
  await page.locator('#mode').selectOption('mouse');
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('[data-planchette="recording-panel"]') !== null && document.activeElement !== null)).toBe(false);
  }
  await axe(page);
});
