/**
 * Polish task 2: a judge without a webcam. The camera is refused (permission denied, the same error a
 * blocked camera gives). The page must say, without scrolling, how to go on without it; the failure
 * message must name the problem and offer switch scanning and the mouse; and a phrase and a keyboard
 * selection must be possible. The mouse mode is click-to-select (there is no mouse dwell); head dwell
 * needs the camera. No camera is ever opened.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
interface HighlightDetail { kind: string; targetId: string; targetIds: string[] }
type Win = {
  __gum: number;
  __hl?: HighlightDetail;
  __selects: number;
  planchetteBoard: { planchette: import('@planchette/skeleton').Planchette };
};
async function open(page: Page, size = { width: 1366, height: 768 }): Promise<void> {
  await page.setViewportSize(size);
  await page.addInitScript(() => {
    const w = window as unknown as Win;
    w.__gum = 0;
    w.__selects = 0;
    navigator.mediaDevices.getUserMedia = () => {
      w.__gum++;
      return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    };
  });
  await page.goto('/board/');
  await page.waitForFunction(() => (window as unknown as Partial<Win>).planchetteBoard !== undefined);
  await page.waitForLoadState('networkidle');
}
async function axe(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
async function tap(page: Page, id: string): Promise<void> {
  const el = page.locator(`[data-planchette-target="${id}"]`);
  await el.scrollIntoViewIfNeeded();
  const box = (await el.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
/** Presses Space when the highlight is on the row that holds `id`, then on `id` itself, until it is selected. */
async function scanSelect(page: Page, id: string): Promise<void> {
  const hl = () => page.evaluate(() => (window as unknown as Win).__hl);
  const selects = () => page.evaluate(() => (window as unknown as Win).__selects);
  for (let guard = 0; guard < 300 && (await selects()) === 0; guard++) {
    const h = await hl();
    if ((h?.kind === 'row' && h.targetIds.includes(id)) || (h?.kind === 'item' && h.targetId === id)) {
      await page.keyboard.down(' ');
      await page.waitForTimeout(80);
      await page.keyboard.up(' ');
      await page.waitForTimeout(600); // the pause after a selection
    }
    await page.waitForTimeout(40);
  }
  expect(await selects()).toBe(1);
}
const indicator = (page: Page) => page.locator('[data-planchette="tracking-indicator"]');
/** Presses the camera button and waits for the refusal message. */
async function refuseCamera(page: Page): Promise<void> {
  await page.locator('[data-planchette-target="camera-toggle"]').click();
  await expect(indicator(page)).toContainText('The camera is blocked for this page');
  expect(await page.evaluate(() => (window as unknown as Win).__gum)).toBe(1);
}
test.describe('Board, camera refused', () => {
  test('a first-time visitor sees the no-camera line without scrolling, at 1366x768', async ({ page }) => {
    await open(page);
    const line = page.locator('#controls-message');
    await expect(line).toContainText('No camera? Mouse, or scanning with Space.');
    const box = (await line.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(768);
    expect(box.x + box.width).toBeLessThanOrEqual(1366);
    // The line is not clipped by its box.
    expect(await line.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  });
  test('and at 390 px wide, in the sticky line above the page', async ({ page }) => {
    await open(page, { width: 390, height: 844 });
    const line = page.locator('.no-camera-line');
    await expect(line).toBeVisible();
    await expect(line).toHaveText('No camera? Choose Mouse and click a button, or choose Switch scanning and press Space.');
    const box = (await line.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
  });
  test('the wide layout does not show the narrow line', async ({ page }) => {
    await open(page);
    await expect(page.locator('.no-camera-line')).toBeHidden();
  });
  test('the failure message names the problem and offers scanning and the mouse; axe is clean', async ({ page }) => {
    await open(page);
    await refuseCamera(page);
    await expect(indicator(page)).toContainText('You can keep going now with switch scanning or the mouse.');
    await expect(indicator(page).getByRole('button', { name: 'Use switch scanning' })).toBeVisible();
    await expect(indicator(page).getByRole('button', { name: 'Use the mouse' })).toBeVisible();
    await expect(indicator(page).getByRole('button', { name: 'Try the camera again' })).toBeVisible();
    await axe(page);
  });
  test('from the failure message, the mouse completes a quick phrase', async ({ page }) => {
    await open(page);
    await refuseCamera(page);
    await indicator(page).getByRole('button', { name: 'Use the mouse' }).click();
    await expect(page.locator('#mode')).toHaveValue('mouse');
    await tap(page, 'phrases-toggle');
    await expect(page.locator('#phrases-grid')).toBeVisible();
    await page.locator('#phrases-grid .phrase', { hasText: 'Thank you' }).click();
    await expect(page.locator('#message-bar')).toHaveText('Thank you');
    await axe(page);
    expect(await page.evaluate(() => (window as unknown as Win).__gum)).toBe(1);
  });
  test('from the failure message, the keyboard (Space) selects with switch scanning', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const w = window as unknown as Win;
      const p = w.planchetteBoard.planchette;
      p.addEventListener('highlight', (e) => (w.__hl = e.detail as HighlightDetail));
      p.addEventListener('select', () => w.__selects++);
      p.setProfile({ scanInterval: 900, scanLoopsBeforePause: 10 });
    });
    await refuseCamera(page);
    await indicator(page).getByRole('button', { name: 'Use switch scanning' }).click();
    await expect(page.locator('#mode')).toHaveValue('scan');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    test.setTimeout(90_000);
    await scanSelect(page, 'core-want');
    await expect(page.locator('#message-bar')).toHaveText('want');
    expect(await page.evaluate(() => (window as unknown as Win).__gum)).toBe(1);
    await axe(page);
  });
});
