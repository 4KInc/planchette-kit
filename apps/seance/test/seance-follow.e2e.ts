/**
 * A Follow Round in a real browser (Requirements 21 and 22), in mouse mode with the fast speed so it is quick, and under
 * `prefers-reduced-motion`. Runs under the `seance` and `seance-built` projects. No camera, no sound.
 */
import { expect, test } from '@playwright/test';
import { audioContexts, beginFollow, gum, open, openStart, pointAway, registeredIds, spellHop, spirit, tap, target, waitPhase } from './seance-e2e-helpers';
test.describe('a Follow Round in mouse mode', () => {
  test.setTimeout(90_000);
  test('is spelled hop by hop with the pointer on the planchette; no letter is ever a target; Another round keeps the type', async ({ page }) => {
    await openStart(page);
    await beginFollow(page, 'fast');
    const seen = new Set<string>();
    const watch = setInterval(() => void registeredIds(page).then((ids) => ids.forEach((id) => seen.add(id))).catch(() => undefined), 100);
    try {
      await expect(page.locator('#follow-status')).toHaveText('The spirit is moving quickly.');
      // a click while the planchette is on its way (pause or travel) spells nothing
      await waitPhase(page, 'travel');
      const s = (await spirit(page))!;
      expect(s.role).toBe('rest-area');
      await page.mouse.move(s.rect.x + s.rect.width / 2, s.rect.y + s.rect.height / 2);
      await page.mouse.click(s.rect.x + s.rect.width / 2, s.rect.y + s.rect.height / 2);
      await page.waitForTimeout(150);
      await expect(page.locator('#spelled-letters .todo')).toHaveCount(3);
      // the hold: the target is a default target now, and a click on it spells the letter
      await waitPhase(page, 'hold');
      expect((await spirit(page))!.role).toBe('default');
      const first = await page.locator('[data-under-window="true"]').getAttribute('data-planchette-target'); // the letter in the window glows
      expect(first).toMatch(/^letter-/);
      await spellHop(page);
      await expect(page.locator('#spelled-letters .todo')).toHaveCount(2);
      await spellHop(page);
      await spellHop(page);
      await expect(page.locator('#summary-section')).toBeVisible();
    } finally {
      clearInterval(watch);
    }
    expect([...seen].filter((id) => id.startsWith('letter-') || ['yes', 'no', 'goodbye'].includes(id))).toEqual([]);
    expect([...seen].filter((id) => id.startsWith('spirit-')).length).toBeGreaterThanOrEqual(3);
    await expect(page.locator('#spelled-letters')).toHaveText(/^Round complete: [A-Z]{3}$/);
    await expect(page.locator('#summary-letters')).toHaveText('3 of 3');
    await expect(page.locator('#summary-accidental-label')).toHaveText('Times the spirit was lost');
    await expect(page.locator('#summary-accidental')).toHaveText('0'); // the pointer was on it at every arrival
    await expect(target(page, 'carry-dwell')).toBeHidden();
    expect(await registeredIds(page)).not.toContain('carry-dwell');
    await pointAway(page);
    await tap(page, 'next-round');
    await expect(page.locator('#spirit')).toBeVisible();
    await expect(page.locator('#follow-status')).toBeVisible();
    expect(await gum(page)).toBe(0);
    expect(await audioContexts(page)).toBe(0);
  });
  test('Stop ends the Round, and the Summary leads back to the Start view', async ({ page }) => {
    await openStart(page);
    await beginFollow(page, 'fast');
    await pointAway(page);
    await tap(page, 'stop');
    await expect(page.locator('#summary-section')).toBeVisible();
    await expect(page.locator('#spirit')).toBeHidden();
    expect((await registeredIds(page)).filter((id) => id.startsWith('spirit-'))).toEqual([]);
    await pointAway(page);
    await tap(page, 'change-round');
    await expect(page.locator('#start-section')).toBeVisible();
    await expect(target(page, 'type-follow')).toHaveAttribute('aria-pressed', 'true');
  });
  test('a Lost is counted when the pointer is not on the planchette at its letter, the planchette waits, and the figure shows it', async ({ page }) => {
    await openStart(page);
    await beginFollow(page, 'fast');
    await waitPhase(page, 'hold');
    await pointAway(page);
    await expect(page.locator('#spelled-letters .todo')).toHaveCount(3);
    await page.waitForTimeout(1800); // catch-up wait is 1500 ms
    await expect(page.locator('#spirit')).toHaveAttribute('data-phase', 'hold'); // it keeps waiting
    await spellHop(page);
    await spellHop(page);
    await spellHop(page);
    await expect(page.locator('#summary-section')).toBeVisible();
    await expect(page.locator('#summary-accidental')).toHaveText('1');
  });
});
test.describe('Follow with reduced motion: step moves', () => {
  test.setTimeout(90_000);
  test('the planchette jumps between two cell centres after a pause, nothing animates, and the one line explains it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStart(page);
    await expect(page.locator('#start-hint')).toContainText('Reduced motion is on: the spirit jumps from letter to letter and waits for you');
    await beginFollow(page, 'fast');
    await expect(page.locator('#follow-status')).toContainText('Reduced motion is on: the spirit jumps from letter to letter and waits for you');
    const positions = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const b = (await page.locator('#spirit').boundingBox())!;
      positions.add(`${Math.round(b.x)},${Math.round(b.y)}`);
      if ((await spirit(page))?.phase === 'hold') break;
      await page.waitForTimeout(50);
    }
    await waitPhase(page, 'hold');
    const b = (await page.locator('#spirit').boundingBox())!;
    positions.add(`${Math.round(b.x)},${Math.round(b.y)}`);
    expect(positions.size, `positions seen: ${[...positions].join(' | ')}`).toBe(2);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await spellHop(page);
    await expect(page.locator('#spelled-letters .todo')).toHaveCount(2);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
  test('the Spell Round planchette jumps too: one position per target, the letter glows at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expect(page.locator('[data-under-window="true"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const before = (await page.locator('#glide').boundingBox())!;
    await tap(page, (await page.locator('[data-next="true"]').getAttribute('data-planchette-target'))!);
    await expect(page.locator('#spelled-letters .todo')).toHaveCount(2);
    const after = (await page.locator('#glide').boundingBox())!;
    expect([before.x, before.y]).not.toEqual([after.x, after.y]);
    await expect(page.locator('[data-under-window="true"]')).toHaveCount(1);
  });
});
