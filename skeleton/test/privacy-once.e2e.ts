/**
 * The privacy sentence is shown once. Séance showed it twice (the status line and the footer line under the notice); the
 * demo and the landing page could too. On every page, in the state at load, after each input mode is chosen, after the camera
 * button is pressed (the camera is refused here) and after the first selection, the visible text holds the sentence
 * exactly once. The Board has no footer line: its status line carries the sentence once there is nothing else to say, so
 * there it is shown at most once always, and once after the first selection in Mouse mode.
 */
import { expect, test, type Page } from '@playwright/test';
const SENTENCE = 'Everything stays on this device. No camera picture is stored or sent.';
const MODES = ['mouse', 'scan', 'head + dwell', 'head + gesture', 'gesture scan'];
const PAGES = [
  { name: 'landing', path: '/', exactly: true, first: 'cancel' },
  { name: 'demo', path: '/demo/', exactly: true, first: 'ghost' },
  { name: 'simulator', path: '/simulator/', exactly: true, first: null },
  { name: 'seance', path: '/seance/', exactly: true, first: 'begin' },
  { name: 'board', path: '/board/', exactly: false, first: 'core-all' },
] as const;
async function count(page: Page): Promise<number> {
  return page.evaluate((s) => document.body.innerText.split(s).length - 1, SENTENCE);
}
for (const p of PAGES) {
  test(`${p.name}: the privacy sentence is shown ${p.exactly ? 'exactly once' : 'at most once'} in every state`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(() => {
      if (navigator.mediaDevices !== undefined) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
    });
    await page.goto(p.path);
    await page.waitForLoadState('networkidle');
    const seen: Array<[string, number]> = [['load', await count(page)]];
    const hasMode = (await page.locator('#mode').count()) > 0;
    if (p.first !== null) {
      await page.locator('#mode').selectOption('mouse');
      await page.locator(`[data-planchette-target="${p.first}"]`).click();
      await page.waitForTimeout(300);
      seen.push(['first selection', await count(page)]);
    }
    if (hasMode) {
      for (const m of MODES) {
        await page.locator('#mode').selectOption(m);
        seen.push([m, await count(page)]);
      }
      await page.locator('#mode').selectOption('mouse');
      await page.locator('[data-planchette-target="camera-toggle"]').click();
      await page.waitForTimeout(300);
      seen.push(['camera pressed', await count(page)]);
      await page.locator('[data-planchette-target="camera-toggle"]').click();
      await page.waitForTimeout(100);
      seen.push(['camera stopped', await count(page)]);
    }
    for (const [state, n] of seen) {
      if (p.exactly) expect(n, `${p.name} ${state}`).toBe(1);
      else expect(n, `${p.name} ${state}`).toBeLessThanOrEqual(1);
    }
    if (!p.exactly) expect(seen.find(([state]) => state === 'first selection')![1], 'board after the first selection').toBe(1);
  });
}
