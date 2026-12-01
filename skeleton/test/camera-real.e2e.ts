/**
 * Input-core task 14.9: with Chromium's fake camera playing one of the owner's own face clips (test-media/,
 * converted to .cache/test-media/*.y4m by `pretest:e2e`), the demo page emits `tracking-status: found`
 * within 5 s of startCamera(). Runs only in the `camera-real` project, and skips when there is no clip:
 * without a face in the picture, Chromium's built-in test pattern can never be "found".
 * No real camera is opened.
 */
import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
const CLIP_DIR = '.cache/test-media';
const hasClip = existsSync(CLIP_DIR) && readdirSync(CLIP_DIR).some((f) => f.endsWith('.y4m'));
type Win = { __status: string[]; __startedAt?: number; __foundAt?: number; planchetteDemo: { planchette: import('@planchette/skeleton').Planchette } };
test('head tracking finds the face in the recorded clip within 5 s of startCamera()', async ({ page }) => {
  test.skip(test.info().project.name !== 'camera-real', 'runs only in the camera-real project (fake camera flags)');
  test.skip(!hasClip, 'no face clip in test-media/: add an own recording (about 320x240, under 10 s) to run this test');
  test.setTimeout(60_000);
  await page.goto('/demo/');
  await page.waitForFunction(() => (window as unknown as Partial<Win>).planchetteDemo !== undefined);
  // Timed from the startCamera() call, as the task says (MediaPipe's download and start-up are inside the 5 s).
  await page.evaluate(async () => {
    const w = window as unknown as Win;
    w.__status = [];
    const p = w.planchetteDemo.planchette;
    p.addEventListener('tracking-status', (e) => {
      const s = (e.detail as { status: string }).status;
      w.__status.push(s);
      if (s === 'found' && w.__foundAt === undefined) w.__foundAt = performance.now();
    });
    w.__startedAt = performance.now();
    await p.startCamera();
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as Win).__foundAt), { timeout: 30_000 }).toBeDefined();
  const elapsed = await page.evaluate(() => (window as unknown as Win).__foundAt! - (window as unknown as Win).__startedAt!);
  expect(elapsed).toBeLessThanOrEqual(5000);
});
