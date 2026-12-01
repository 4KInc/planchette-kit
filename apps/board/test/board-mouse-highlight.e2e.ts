/**
 * A scan highlight must not outlive scanning. In Mouse mode, with and without ?rec=1, three clicks on core words leave no
 * element in the scan-highlight state (the `data-planchette-highlight` mark, or the yellow tint and thick outline the
 * highlight sets inline). The live screenshot of the Board with ?rec=1 showed three header buttons lit after clicks: the
 * cause was neither ?rec=1 nor the clicks but leaving Switch scanning for Mouse, which left the last scan group lit. That
 * path is tested too.
 */
import { expect, test, type Page } from '@playwright/test';
async function open(page: Page, query: string): Promise<void> {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto(`/board/${query}`);
  await page.waitForLoadState('networkidle');
}
/** Everything in the scan-highlight state: the mark, or the highlight's inline outline or tint. */
function lit(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('*'))
      .filter((e) => e.hasAttribute('data-planchette-highlight') || /9999px/.test(e.style.boxShadow) || /6px solid/.test(e.style.outline))
      .map((e) => `${e.getAttribute('data-planchette-target') ?? e.tagName}`),
  );
}
for (const query of ['', '?rec=1']) {
  test(`Mouse mode${query === '' ? '' : ' with ?rec=1'}: three clicks on core words leave nothing in the scan-highlight state`, async ({ page }) => {
    await open(page, query);
    await page.locator('#mode').selectOption('mouse');
    expect(await lit(page)).toEqual([]);
    for (const id of ['core-i', 'core-want', 'core-help']) {
      await page.locator(`[data-planchette-target="${id}"]`).click();
      expect(await lit(page), `after ${id}`).toEqual([]);
    }
    await expect(page.locator('#message-bar')).toHaveText('I want help');
    expect(await lit(page)).toEqual([]);
  });
  test(`Switch scanning, then Mouse${query === '' ? '' : ' with ?rec=1'}: the last scan highlight is cleared`, async ({ page }) => {
    await open(page, query);
    await page.locator('#mode').selectOption('scan');
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Space');
    await expect.poll(() => lit(page), { message: 'scanning lights something' }).not.toEqual([]);
    await page.locator('#mode').selectOption('mouse');
    expect(await lit(page)).toEqual([]);
    for (const id of ['core-i', 'core-want', 'core-help']) await page.locator(`[data-planchette-target="${id}"]`).click();
    expect(await lit(page)).toEqual([]);
  });
}
