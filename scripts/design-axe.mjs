// Usage: node scripts/design-axe.mjs [repoRoot]. axe-core on the landing page, the Board and Séance (Start and playing views) at 390, 1100, 1280, 1366 and 1920 px,
// in the default, prefers-contrast: more and prefers-reduced-motion: reduce settings. From the built site (`npm run build`).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const server = await preview({ root, configFile: path.join(root, 'vite.config.ts'), preview: { host: '127.0.0.1', port: 0, open: false } });
const browser = await chromium.launch();
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
const widths = [390, 1100, 1280, 1366, 1920];
const heights = { 390: 844, 1100: 800, 1280: 800, 1366: 768, 1920: 1080 };
const settings = [{}, { contrast: 'more' }, { reducedMotion: 'reduce' }];
let bad = 0;
let runs = 0;
for (const setting of settings) {
  for (const width of widths) {
    for (const [name, url, steps] of [
      ['landing', '/', async () => {}],
      ['board', '/board/', async (p) => { await p.locator('#mode').selectOption('mouse'); await p.locator('#core-grid .target').first().click(); }],
      ['seance-start', '/seance/', async () => {}],
      ['seance-play', '/seance/', async (p) => { await p.locator('#mode').selectOption('mouse'); await p.locator('[data-planchette-target="begin"]').click(); await p.locator('#board-section').waitFor({ state: 'visible' }); }],
    ]) {
      // Steps run at 1366x768 (where the pages' own scripts are laid out), then the viewport changes to the size under test.
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...setting });
      const page = await context.newPage();
      await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera', 'NotFoundError')); });
      await page.goto(base + url);
      await page.waitForLoadState('networkidle');
      await steps(page);
      await page.setViewportSize({ width, height: heights[width] });
      await page.waitForTimeout(150);
      const r = await new AxeBuilder({ page }).analyze();
      runs++;
      if (r.violations.length > 0) {
        bad++;
        console.log(`FAIL ${name} ${width}px ${JSON.stringify(setting)}:`, r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`));
      }
      await context.close();
    }
  }
}
await browser.close();
await server.close();
console.log(`axe: ${runs} runs, ${bad} with violations`);
process.exit(bad === 0 ? 0 : 1);
