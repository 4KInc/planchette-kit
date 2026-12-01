/**
 * Polish task 2: a judge without a webcam, on Séance. The camera is refused (permission denied). At 700 px
 * and below the page says how to go on in one line; the failure message offers switch scanning and the mouse; a Spell
 * round is completed with the mouse (click to select: the mouse mode has no dwell); and one selection is
 * made with the keyboard (Space) under switch scanning. No camera is ever opened.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, nextId, playToSummary, summaryVisible, type HighlightDetail, type Win } from './seance-e2e-helpers';
type W = Win & { __selects: number; __lastSelect?: string };
async function open(page: Page, size = { width: 1366, height: 768 }): Promise<void> {
  await page.setViewportSize(size);
  await page.addInitScript(() => {
    const w = window as unknown as W;
    w.__gum = 0;
    w.__selects = 0;
    navigator.mediaDevices.getUserMedia = () => {
      w.__gum++;
      return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    };
  });
  await page.goto('/seance/');
  await page.waitForFunction(() => (window as unknown as Partial<Win>).planchetteSeance !== undefined);
  await page.waitForLoadState('networkidle');
}
async function axe(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
const indicator = (page: Page) => page.locator('[data-planchette="tracking-indicator"]');
async function refuseCamera(page: Page): Promise<void> {
  await page.locator('[data-planchette-target="camera-toggle"]').click();
  await expect(indicator(page)).toContainText('The camera is blocked for this page');
  expect(await page.evaluate(() => (window as unknown as W).__gum)).toBe(1);
}
test.describe('Séance, camera refused', () => {
  test('at 1366x768 the first-run hint keeps its original text and fits; the narrow no-camera line is hidden', async ({ page }) => {
    // No place in the wide layout moves no dwell target, so the no-camera line shows only at 700 px and below
    // (polish pass, .kiro/specs/polish-2026-11, task 2 follow-up). The camera-failure message carries the advice.
    await open(page);
    const line = page.locator('#controls-message');
    await expect(line).toHaveText('Choose an input mode, or press Start camera');
    expect(await line.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await expect(page.locator('.no-camera-line')).toBeHidden();
  });
  for (const width of [1100, 1180, 1280]) {
    test(`axe finds nothing at ${width} px wide, and the first-run hint is not clipped`, async ({ page }) => {
      await open(page, { width, height: 768 });
      const line = page.locator('#controls-message');
      expect(await line.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
      await axe(page);
    });
  }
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
  test('the failure message offers scanning and the mouse; axe is clean', async ({ page }) => {
    await open(page);
    await refuseCamera(page);
    await expect(indicator(page)).toContainText('You can keep going now with switch scanning or the mouse.');
    await expect(indicator(page).getByRole('button', { name: 'Use switch scanning' })).toBeVisible();
    await expect(indicator(page).getByRole('button', { name: 'Use the mouse' })).toBeVisible();
    await axe(page);
  });
  test('from the failure message, the mouse completes a Spell round', async ({ page }) => {
    await open(page);
    await refuseCamera(page);
    await indicator(page).getByRole('button', { name: 'Use the mouse' }).click();
    await expect(page.locator('#mode')).toHaveValue('mouse');
    await begin(page); // chooses mouse again (already set) and presses Begin; Spell is the default Round type
    expect(await nextId(page)).not.toBeNull();
    await playToSummary(page);
    expect(await summaryVisible(page)).toBe(true);
    await axe(page);
  });
  test('from the failure message, the keyboard (Space) makes one selection with switch scanning', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    await page.evaluate(() => {
      const w = window as unknown as W;
      const p = w.planchetteSeance.planchette;
      p.addEventListener('highlight', (e) => (w.__hl = e.detail as HighlightDetail));
      p.addEventListener('select', (e) => {
        w.__selects++;
        w.__lastSelect = (e.detail as { targetId: string }).targetId;
      });
      p.setProfile({ scanInterval: 900, scanLoopsBeforePause: 10 });
    });
    await refuseCamera(page);
    await indicator(page).getByRole('button', { name: 'Use switch scanning' }).click();
    await expect(page.locator('#mode')).toHaveValue('scan');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const hl = () => page.evaluate(() => (window as unknown as W).__hl);
    const selects = () => page.evaluate(() => (window as unknown as W).__selects);
    // The Start view: aim at Begin (a selection that stays on this page; the header's home link is the first
    // scan row and would leave it). Follow is not offered under scanning: it needs a pointer.
    const id = 'begin';
    for (let guard = 0; guard < 300 && (await selects()) === 0; guard++) {
      const h = await hl();
      if ((h?.kind === 'row' && h.targetIds.includes(id)) || (h?.kind === 'item' && h.targetId === id)) {
        await page.keyboard.down(' ');
        await page.waitForTimeout(80);
        await page.keyboard.up(' ');
        await page.waitForTimeout(600);
      }
      await page.waitForTimeout(40);
    }
    expect(await page.evaluate(() => (window as unknown as W).__lastSelect)).toBe('begin');
    await expect(page.locator('#start-section')).toBeHidden();
    expect(await selects()).toBe(1);
    await axe(page);
  });
});
