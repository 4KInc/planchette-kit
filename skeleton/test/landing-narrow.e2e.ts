/**
 * The landing page at phone width (390 px): the header wraps instead of overlapping, nothing scrolls sideways, and the dwell
 * targets keep the Profile's 96 px. (The known-issues shot mobile-landing.png showed "Input mode" and the camera control
 * running into the title.) At 1366 px the header is still the single row it was: the narrow rules stop at 700 px.
 */
import { expect, test, type Page } from '@playwright/test';
async function open(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => {
    if (navigator.mediaDevices !== undefined) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera in the tests', 'NotFoundError'));
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}
test('390 px: no header item overlaps another, nothing scrolls sideways, targets keep 96 px', async ({ page }) => {
  await open(page, 390, 844);
  const m = await page.evaluate(() => {
    const header = document.querySelector('header.pk-header')!;
    const parts = [
      '.pk-home',
      '.pk-app-name',
      '.pk-mode label',
      '.pk-mode select',
      '.pk-camera-state',
      '.pk-camera-button',
    ].map((sel) => {
      const r = header.querySelector(sel)!.getBoundingClientRect();
      return { sel, x: r.x, y: r.y, w: r.width, h: r.height };
    });
    const cards = Array.from(document.querySelectorAll('a.card')).map((c) => {
      const r = c.getBoundingClientRect();
      return { x: r.x, w: r.width, h: r.height };
    });
    return { parts, cards, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  expect(m.sw, 'no sideways scroll').toBeLessThanOrEqual(m.iw);
  for (let i = 0; i < m.parts.length; i++) {
    const a = m.parts[i]!;
    expect(a.x, `${a.sel} inside the viewport`).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w, `${a.sel} inside the viewport`).toBeLessThanOrEqual(m.iw);
    for (const b of m.parts.slice(i + 1)) {
      const apart = a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;
      expect(apart, `${a.sel} and ${b.sel} do not overlap`).toBe(true);
    }
  }
  for (const sel of ['.pk-home', '.pk-camera-button']) {
    const p = m.parts.find((q) => q.sel === sel)!;
    expect(p.w, sel).toBeGreaterThanOrEqual(96);
    expect(p.h, sel).toBeGreaterThanOrEqual(96);
  }
  for (const c of m.cards) {
    expect(c.h).toBeGreaterThanOrEqual(96);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.x + c.w).toBeLessThanOrEqual(m.iw);
  }
});
test('1366 px: the header is one row, as before', async ({ page }) => {
  await open(page, 1366, 768);
  const h = await page.evaluate(() => document.querySelector('header.pk-header')!.getBoundingClientRect().height);
  expect(h).toBeLessThan(120);
  const sh = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(sh).toBeLessThanOrEqual(768);
});
