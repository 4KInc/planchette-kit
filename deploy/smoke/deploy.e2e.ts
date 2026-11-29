/**
 * Smoke test of the deployed static site: the five pages load from the nginx image with no
 * console error, no failed request and no Content-Security-Policy violation, the camera is not
 * started, and the headers and file types are the ones deploy/nginx.conf sets.
 * The camera is never opened here (no fake device flags, no permission granted).
 */
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['/', '/demo/', '/board/', '/seance/', '/simulator/'];

interface Watch {
  consoleErrors: string[];
  pageErrors: string[];
  failed: string[];
  badStatus: string[];
  requests: string[];
}

async function watch(page: Page): Promise<Watch> {
  const w: Watch = { consoleErrors: [], pageErrors: [], failed: [], badStatus: [], requests: [] };
  page.on('console', (m) => { if (m.type() === 'error') w.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => w.pageErrors.push(e.message));
  page.on('requestfailed', (r) => w.failed.push(`${r.url()} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => { if (r.status() >= 400) w.badStatus.push(`${r.status()} ${r.url()}`); });
  page.on('request', (r) => w.requests.push(r.url()));
  // Count camera requests and record every CSP violation the page reports.
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[]; __gum: number };
    w.__csp = [];
    w.__gum = 0;
    document.addEventListener('securitypolicyviolation', (e) => w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
    const md = navigator.mediaDevices;
    if (md) {
      const orig = md.getUserMedia.bind(md);
      md.getUserMedia = (...a: Parameters<typeof orig>) => { w.__gum++; return orig(...a); };
    }
  });
  return w;
}

for (const path of PAGES) {
  test(`${path} loads clean, CSP blocks nothing, camera not started`, async ({ page, baseURL }) => {
    const w = await watch(page);
    const res = await page.goto(path, { waitUntil: 'load' });
    expect(res?.status()).toBe(200);
    await page.waitForTimeout(1500); // late scripts and errors

    expect(w.consoleErrors).toEqual([]);
    expect(w.pageErrors).toEqual([]);
    expect(w.failed).toEqual([]);
    expect(w.badStatus).toEqual([]);
    const state = await page.evaluate(() => {
      const w = window as unknown as { __csp: string[]; __gum: number };
      return { __csp: w.__csp, __gum: w.__gum };
    });
    expect(state.__csp).toEqual([]);
    expect(state.__gum).toBe(0);
    // Nothing from the head-tracking download, and nothing off this origin.
    expect(w.requests.filter((u) => u.includes('/mediapipe/'))).toEqual([]);
    expect(w.requests.filter((u) => !u.startsWith(baseURL ?? ''))).toEqual([]);

    const h = res?.headers() ?? {};
    expect(h['content-security-policy']).toContain("default-src 'self'");
    expect(h['content-security-policy']).toContain("'wasm-unsafe-eval'");
    expect(h['content-security-policy']).not.toMatch(/\*|https?:|data:|blob:|unsafe-inline|(?<!wasm-)unsafe-eval/);
    expect(h['permissions-policy']).toBe('camera=(self), microphone=(), geolocation=()');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('no-referrer');
    expect(h['cache-control']).toBe('no-cache');
  });
}

test('file types, compression and caching', async ({ request }) => {
  const wasm = await request.get('/mediapipe/vision_wasm_internal.wasm');
  expect(wasm.status()).toBe(200);
  expect(wasm.headers()['content-type']).toBe('application/wasm');
  expect(wasm.headers()['content-encoding']).toBe('gzip');
  const model = await request.get('/mediapipe/face_landmarker.task');
  expect(model.status()).toBe(200);
  expect(model.headers()['content-type']).toBe('application/octet-stream');

  const html = await (await request.get('/')).text();
  const asset = /\/assets\/[^"']+\.js/.exec(html)?.[0];
  expect(asset).toBeDefined();
  const js = await request.get(asset ?? '/');
  expect(js.headers()['content-type']).toBe('text/javascript');
  expect(js.headers()['cache-control']).toBe('max-age=31536000');
  expect(js.headers()['content-encoding']).toBe('gzip');

  expect((await request.get('/nope')).status()).toBe(404);
});
