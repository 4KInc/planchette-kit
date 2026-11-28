import { defineConfig, devices } from '@playwright/test';
// Smoke run against the nginx container (or the live Cloud Run URL): no web server is started.
//   docker run -p 8080:8080 planchette-kit-local
//   npx playwright test -c deploy/smoke/playwright.config.ts
// SMOKE_URL points it somewhere else, for example the deployed service.
const baseURL = process.env.SMOKE_URL ?? 'http://localhost:8080';
export default defineConfig({
  testDir: '.',
  reporter: 'list',
  projects: [
    // The pages, headers and file types. The camera is never opened.
    { name: 'smoke', testMatch: 'deploy.e2e.ts', use: { ...devices['Desktop Chrome'], baseURL } },
    // Chromium's built-in fake camera (a test pattern; no real device is touched).
    {
      name: 'fake-camera',
      testMatch: 'camera-csp.e2e.ts',
      use: {
        ...devices['Desktop Chrome'],
        baseURL,
        permissions: ['camera'],
        launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
      },
    },
  ],
});
