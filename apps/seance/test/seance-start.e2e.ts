/**
 * The Start view (Requirement 20) in a real browser: it is the first screen, the choice is remembered, and Follow
 * is disabled with its reason in the scanning modes. Runs under the `seance` and `seance-built` projects. No camera, no sound.
 */
import { expect, test } from '@playwright/test';
import { KEY_SEANCE, SIZES, begin, chooseMode, gum, open, openStart, registeredIds, stored, tap, target } from './seance-e2e-helpers';
test.describe('the Start view', () => {
  test('is the first screen: no Round, no letters registered, Spell and slow chosen', async ({ page }) => {
    await openStart(page);
    await expect(page.locator('#start-section')).toBeVisible();
    await expect(page.locator('#board-section')).toBeHidden();
    await expect(page.locator('#spelled-letters')).toHaveText('Choose how to play');
    const ids = await registeredIds(page);
    expect(ids.filter((id) => id.startsWith('letter-') || ['yes', 'no', 'goodbye'].includes(id))).toEqual([]);
    for (const id of ['type-spell', 'type-follow', 'speed-slow', 'speed-medium', 'speed-fast', 'begin', 'stop', 'undo', 'cancel', 'rest-area']) expect(ids, id).toContain(id);
    await expect(target(page, 'type-spell')).toHaveAttribute('aria-pressed', 'true');
    await expect(target(page, 'speed-slow')).toHaveAttribute('aria-pressed', 'true');
    expect(await gum(page)).toBe(0);
  });
  test('a choice is saved with the Profile, starts nothing, and is remembered after a reload', async ({ page }) => {
    await openStart(page);
    await chooseMode(page, 'mouse');
    await tap(page, 'type-follow');
    await expect(target(page, 'type-follow')).toHaveAttribute('aria-pressed', 'true'); // a click is delivered a frame later
    await tap(page, 'speed-fast');
    await expect(target(page, 'speed-fast')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#start-section')).toBeVisible();
    const record = JSON.parse((await stored(page, KEY_SEANCE))!);
    expect(record.seance).toEqual({ roundType: 'follow', followSpeed: 'fast' });
    expect(Object.keys(record).sort()).toEqual(['profile', 'seance', 'version']);
    await page.reload();
    await page.waitForFunction(() => (window as unknown as { planchetteSeance?: unknown }).planchetteSeance !== undefined);
    await expect(page.locator('#start-section')).toBeVisible();
    await expect(target(page, 'type-follow')).toHaveAttribute('aria-pressed', 'true');
    await expect(target(page, 'speed-fast')).toHaveAttribute('aria-pressed', 'true');
    await expect(target(page, 'type-spell')).toHaveAttribute('aria-pressed', 'false');
  });
  test('Begin starts a Spell Round when Spell is chosen, and the 29 letters are targets again', async ({ page }) => {
    await openStart(page);
    await begin(page);
    await expect(page.locator('#board-section')).toBeVisible();
    expect((await registeredIds(page)).filter((id) => id.startsWith('letter-'))).toHaveLength(26);
    await expect(page.locator('#glide')).toBeVisible();
    await expect(page.locator('#spirit')).toBeHidden();
  });
  for (const mode of ['scan', 'gesture scan']) {
    test(`in ${mode} mode Follow is disabled with its reason, and the saved choice is kept`, async ({ page }) => {
      await openStart(page);
      await chooseMode(page, 'mouse');
      await tap(page, 'type-follow');
      await expect(target(page, 'type-follow')).toHaveAttribute('aria-pressed', 'true');
      await chooseMode(page, mode);
      await expect(target(page, 'type-follow')).toHaveAttribute('aria-disabled', 'true');
      await expect(page.locator('#start-hint')).toContainText('Follow needs a pointer: use head or mouse');
      expect(await registeredIds(page)).not.toContain('type-follow');
      expect(JSON.parse((await stored(page, KEY_SEANCE))!).seance.roundType).toBe('follow');
      await chooseMode(page, 'mouse');
      await expect(target(page, 'type-follow')).not.toHaveAttribute('aria-disabled', 'true');
      // The pointer is resting on the card, so the arrival guard holds it (dashed) until the pointer moves away.
      const rest = (await target(page, 'rest-area').boundingBox())!;
      await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2);
      await expect.poll(async () => (await registeredIds(page)).includes('type-follow')).toBe(true);
    });
  }
});
for (const size of SIZES) {
  test(`${size.width}x${size.height}: the Start view fits with no scroll, every target inside the viewport, at least the cell high, in its panel`, async ({ page }) => {
    await open(page, size, undefined, { begin: false });
    const doc = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }));
    expect(doc.sh).toBeLessThanOrEqual(size.height);
    expect(doc.sw).toBeLessThanOrEqual(size.width);
    const all = await page.evaluate(() => (window as unknown as { planchetteSeance: { planchette: { getTargets(): Array<{ id: string; rect: { x: number; y: number; width: number; height: number } }> } } }).planchetteSeance.planchette.getTargets());
    for (const { id, rect } of all) {
      expect(rect.x, id).toBeGreaterThanOrEqual(0);
      expect(rect.y, id).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width, id).toBeLessThanOrEqual(size.width);
      expect(rect.y + rect.height, id).toBeLessThanOrEqual(size.height);
      if (id !== 'rest-area' && id !== 'home') expect(rect.height, id).toBeGreaterThanOrEqual(size.cell - 0.5);
    }
    // everything of the Start view is inside its panel and nothing overflows it
    const inside = await page.evaluate(() => {
      const panel = document.getElementById('start')!;
      const p = panel.getBoundingClientRect();
      const bad: string[] = [];
      for (const el of panel.querySelectorAll<HTMLElement>('button, p, .type-title, .type-line')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.x < p.x || r.y < p.y || r.x + r.width > p.x + p.width + 0.5 || r.y + r.height > p.y + p.height + 0.5) bad.push(el.id || el.className);
      }
      return { bad, overflow: panel.scrollHeight > panel.clientHeight + 1, panelHeight: p.height };
    });
    expect(inside.bad).toEqual([]);
    expect(inside.overflow).toBe(false);
    expect(inside.panelHeight).toBeCloseTo(6 * size.cell + 5 * 16, 0);
    // the six choices are three gaps apart in each group and the groups too
    const box = async (id: string) => (await target(page, id).boundingBox())!;
    const [spell, follow, slow, medium, fast, begin] = await Promise.all(['type-spell', 'type-follow', 'speed-slow', 'speed-medium', 'speed-fast', 'begin'].map(box));
    expect(follow!.x - (spell!.x + spell!.width)).toBeGreaterThanOrEqual(3 * 16 - 0.5);
    expect(medium!.x - (slow!.x + slow!.width)).toBeGreaterThanOrEqual(3 * 16 - 0.5);
    expect(fast!.x - (medium!.x + medium!.width)).toBeGreaterThanOrEqual(3 * 16 - 0.5);
    expect(slow!.y - (spell!.y + spell!.height)).toBeGreaterThanOrEqual(3 * 16 - 0.5);
    expect(begin!.y - (slow!.y + slow!.height)).toBeGreaterThanOrEqual(3 * 16 - 0.5);
  });
}
