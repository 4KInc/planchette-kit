/**
 * The head-tracking download under the header CSP from deploy/nginx.conf: pressing "Start camera"
 * loads MediaPipe's loader, WASM and model, with no CSP violation. This is the check that
 * 'wasm-unsafe-eval' is enough and blob: workers are not needed.
 * Chromium's own fake camera (a test pattern, no real device) is used, in the `fake-camera`
 * project of deploy/smoke/playwright.config.ts.
 */
import { expect, test } from '@playwright/test';

test('Start camera loads MediaPipe from this origin with no CSP violation', async ({ page, baseURL }) => {
  const violations: string[] = [];
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { // TensorFlow Lite writes an INFO line ("Created ... XNNPACK delegate") through console.error.
    if (m.type() === 'error' && !m.text().startsWith('INFO:')) errors.push(m.text()); });
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto('/demo/'); // the skeleton demo (the landing page at / has the same header button)
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect.poll(() => requests.some((u) => u.endsWith('/mediapipe/face_landmarker.task')), { timeout: 30_000 }).toBe(true);
  await page.waitForTimeout(3000);
  const wasm = requests.filter((u) => /\/mediapipe\/vision_wasm.*\.wasm$/.test(u));
  expect(wasm.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
  expect(requests.filter((u) => !u.startsWith(baseURL ?? ''))).toEqual([]);
  expect(errors).toEqual([]);
});
