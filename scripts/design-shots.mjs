// Screenshots at 1366x768 of the landing page, the Board and Séance, from the built site (`npm run build` first).
// Usage: node scripts/design-shots.mjs <before|after> [outDir]. No camera is used: getUserMedia is refused, mouse mode.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const label = process.argv[2];
if (label !== 'before' && label !== 'after') throw new Error('Usage: design-shots.mjs <before|after> [outDir]');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[3] ?? path.join(root, 'docs', 'design'));
mkdirSync(outDir, { recursive: true });
const server = await preview({ root, configFile: path.join(root, 'vite.config.ts'), preview: { host: '127.0.0.1', port: 0, open: false } });
const browser = await chromium.launch();
try {
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const open = async (url) => {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera', 'NotFoundError'));
    });
    await page.goto(base + url);
    await page.waitForLoadState('networkidle');
    return page;
  };
  const shot = async (page, name) => {
    await page.mouse.move(683, 700); // pointer out of the way
    await page.screenshot({ path: path.join(outDir, `${name}-${label}.png`) });
    await page.context().close();
  };
  let page = await open('/');
  await shot(page, 'landing');

  page = await open('/board/');
  await page.locator('#mode').selectOption('mouse');
  await shot(page, 'board-empty');

  page = await open('/board/');
  await page.locator('#mode').selectOption('mouse');
  for (const id of ['core-0-0', 'core-0-1', 'core-1-0']) {
    const t = page.locator(`#core-grid .target`).nth(Number(id.split('-')[1]) * 6 + Number(id.split('-')[2]));
    await t.click();
  }
  // leave one target pressed and one under the pointer
  await page.locator('[data-planchette-target="phrases-toggle"]').click();
  await page.locator('[data-planchette-target="phrases-toggle"]').click();
  await page.locator('#core-grid .target').nth(9).hover();
  await page.screenshot({ path: path.join(outDir, `board-message-${label}.png`) });
  await page.context().close();

  page = await open('/seance/');
  await page.locator('#mode').selectOption('mouse');
  await shot(page, 'seance-start');

  page = await open('/seance/');
  await page.locator('#mode').selectOption('mouse');
  await page.locator('[data-planchette-target="begin"]').click();
  await page.locator('#board-section').waitFor({ state: 'visible' });
  await page.waitForTimeout(1200);
  await shot(page, 'seance-play');

  // The head pointer: synthetic head samples (no camera), the planchette cursor part-way through a dwell.
  const lookAt = (page, id, n, t0) => page.evaluate(([target, count, start]) => {
    const planchette = (window.planchetteSeance ?? window.planchetteBoard ?? window.planchetteLanding).planchette;
    let x = (innerWidth - 1) / 2, y = (innerHeight - 1) / 2;
    if (target !== 'centre') { const r = document.querySelector(`[data-planchette-target="${target}"]`).getBoundingClientRect(); x = r.x + r.width / 2; y = r.y + r.height / 2; }
    const inv = (u) => { const dz = (u - 0.5) * 2 * 14.5; return dz === 0 ? 0 : Math.sign(dz) * (Math.abs(dz) + 0.5); };
    const rotation = { yaw: inv(x / (innerWidth - 1)), pitch: inv(1 - y / (innerHeight - 1)) };
    const samples = []; let t = start;
    for (let i = 0; i < count; i++) samples.push({ now: (t += 33), source: 'camera', faces: [{ bbox: { cx: 0.5, cy: 0.5, w: 0.3, h: 0.3 }, rotation, confidence: 1, gestureScores: { jawOpen: 0, browRaise: 0 } }] });
    planchette.feedSamples(samples);
    return t;
  }, [id, n, t0]);
  for (const [name, url, begin, goal] of [['seance-head', '/seance/', true, 'letter-h'], ['board-head', '/board/', false, 'core-different'], ['landing-head', '/', false, 'card-board']]) {
    const page = await open(url);
    await page.locator('#mode').selectOption('head + dwell');
    let t = (await page.evaluate(() => performance.now())) + 300;
    t = await lookAt(page, 'centre', 60, t);
    if (begin) {
      t = await lookAt(page, 'begin', 100, t);
      await page.locator('#board-section').waitFor({ state: 'visible' });
      t = await lookAt(page, 'rest-area', 60, t);
    }
    t = await lookAt(page, goal, 38, t);
    await page.screenshot({ path: path.join(outDir, `${name}-${label}.png`) });
    await page.context().close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(`screenshots (${label}) in ${outDir}`);
