/**
 * The two footer sentences are gone from every page; the landing page and the README are the only places that say them.
 *   "Planchette Kit is not a medical device and not a replacement for an AAC system assessed by a speech-language therapist."
 *   "Everything stays on this device. No camera picture is stored or sent."
 * On every page, in the state at load, after each input mode is chosen, after the camera button is pressed (the camera is
 * refused here) and after the first selection: there is no #notice and no #privacy element, no <footer> holds either
 * sentence (Séance's footer holds only its name), and the visible text holds neither the notice sentence nor Séance's practice-game notice. The privacy sentence is on the landing page
 * exactly once, and nowhere on the demo, simulator and Séance pages. The Board's status line may still show it once as
 * its first-run hint, so there it is shown at most once, and once after the first selection in Mouse mode.
 */
import { expect, test, type Page } from '@playwright/test';
const SENTENCE = 'Everything stays on this device. No camera picture is stored or sent.';
const NOTICES = [
  'Planchette Kit is not a medical device and not a replacement for an AAC system assessed by a speech-language therapist.',
  'Séance is a practice game. It is not a medical device, not therapy, and not a replacement for an assessment by a speech-language therapist.',
];
const MODES = ['mouse', 'scan', 'head + dwell', 'head + gesture', 'gesture scan'];
const PAGES = [
  { name: 'landing', path: '/', privacy: 'exactly once', first: 'cancel' },
  { name: 'demo', path: '/demo/', privacy: 'never', first: 'ghost' },
  { name: 'simulator', path: '/simulator/', privacy: 'never', first: null },
  { name: 'seance', path: '/seance/', privacy: 'never', first: 'begin' },
  { name: 'board', path: '/board/', privacy: 'at most once', first: 'core-all' },
] as const;
interface Seen {
  privacy: number;
  notices: number;
  footers: number;
}
async function look(page: Page): Promise<Seen> {
  return page.evaluate(
    ([sentence, notices]) => ({
      privacy: document.body.innerText.split(sentence!).length - 1,
      notices: (notices as string[]).filter((n) => document.body.innerText.includes(n)).length,
      footers: document.querySelectorAll('#notice, #privacy').length + Array.from(document.querySelectorAll('footer')).filter((f) => /medical device|stays on this device|camera picture/i.test(f.textContent ?? '')).length,
    }),
    [SENTENCE, NOTICES] as const,
  );
}
for (const p of PAGES) {
  test(`${p.name}: no footer text in any state, the privacy sentence ${p.privacy}`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(() => {
      if (navigator.mediaDevices !== undefined) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
    });
    await page.goto(p.path);
    await page.waitForLoadState('networkidle');
    const seen: Array<[string, Seen]> = [['load', await look(page)]];
    const hasMode = (await page.locator('#mode').count()) > 0;
    if (p.first !== null) {
      await page.locator('#mode').selectOption('mouse');
      await page.locator(`[data-planchette-target="${p.first}"]`).click();
      await page.waitForTimeout(300);
      seen.push(['first selection', await look(page)]);
    }
    if (hasMode) {
      for (const m of MODES) {
        await page.locator('#mode').selectOption(m);
        seen.push([m, await look(page)]);
      }
      await page.locator('#mode').selectOption('mouse');
      await page.locator('[data-planchette-target="camera-toggle"]').click();
      await page.waitForTimeout(300);
      seen.push(['camera pressed', await look(page)]);
      await page.locator('[data-planchette-target="camera-toggle"]').click();
      await page.waitForTimeout(100);
      seen.push(['camera stopped', await look(page)]);
    }
    for (const [state, s] of seen) {
      expect(s.footers, `${p.name} ${state}: #notice, #privacy, or a footer that holds either sentence`).toBe(0);
      expect(s.notices, `${p.name} ${state}: a footer notice sentence`).toBe(0);
      if (p.privacy === 'exactly once') expect(s.privacy, `${p.name} ${state}`).toBe(1);
      else if (p.privacy === 'never') expect(s.privacy, `${p.name} ${state}`).toBe(0);
      else expect(s.privacy, `${p.name} ${state}`).toBeLessThanOrEqual(1);
    }
    if (p.name === 'board') expect(seen.find(([state]) => state === 'first selection')![1].privacy, 'board after the first selection').toBe(1);
    if (p.name === 'landing') expect(await page.locator('body').innerText()).toContain('not a medical device');
  });
}
