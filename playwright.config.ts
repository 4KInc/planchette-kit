import { existsSync, readdirSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const PORT = 5199; // the dev server
const BUILT_PORT = 5198; // the production build, served as static files (vite preview)
const BUILT_DIR = 'node_modules/.e2e-dist'; // separate from dist/, so `npm run build` output is untouched

// Input-core task 14.9: the first face clip converted by `pretest:e2e` (scripts/pretest-e2e.mjs), if any.
// Chromium's fake camera plays it; no real camera is touched. With no clip the camera-real test skips.
const CLIP_DIR = '.cache/test-media';
const CLIP = existsSync(CLIP_DIR) ? readdirSync(CLIP_DIR).find((f) => f.endsWith('.y4m')) : undefined;
export default defineConfig({
  testDir: 'skeleton/test',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // The demo, the landing and simulator pages and the CSP of every page again, from the built output:
    // the Content-Security-Policy has to hold there too, not only under the dev server.
    {
      name: 'built',
      testMatch: ['**/demo.e2e.ts', '**/site.e2e.ts'],
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${BUILT_PORT}` },
    },
    // The Board app's specs. The top-level testDir stays 'skeleton/test' (the two projects above
    // inherit it), so each Board project sets its own testDir; that keeps the skeleton projects
    // from picking up apps/board files and the Board projects from picking up skeleton files.
    // `board` runs against the dev server, `board-built` against the built output, so the
    // Content-Security-Policy is checked on the Board page there too.
    {
      name: 'board',
      testDir: 'apps/board/test',
      testMatch: '**/*.e2e.ts',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}` },
    },
    {
      name: 'board-built',
      testDir: 'apps/board/test',
      testMatch: '**/*.e2e.ts',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${BUILT_PORT}` },
    },
    // Séance (App B). Same arrangement as the Board's two projects.
    {
      name: 'seance',
      testDir: 'apps/seance/test',
      testMatch: '**/*.e2e.ts',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}` },
    },
    {
      name: 'seance-built',
      testDir: 'apps/seance/test',
      testMatch: '**/*.e2e.ts',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${BUILT_PORT}` },
    },
    // Input-core task 14.9: head tracking on a recorded face clip, through Chromium's fake camera.
    {
      name: 'camera-real',
      testMatch: '**/camera-real.e2e.ts',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: `http://localhost:${PORT}`,
        permissions: ['camera'],
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            ...(CLIP === undefined ? [] : [`--use-file-for-fake-video-capture=${CLIP_DIR}/${CLIP}`]),
          ],
        },
      },
    },
  ],
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/skeleton/test/e2e/ui-fixture.html`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx vite build --outDir ${BUILT_DIR} --emptyOutDir && npx vite preview --outDir ${BUILT_DIR} --port ${BUILT_PORT} --strictPort`,
      url: `http://localhost:${BUILT_PORT}/`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
