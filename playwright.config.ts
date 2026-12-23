import { defineConfig, devices } from '@playwright/test';

const port = 4320;
const channel = process.env['PW_CHANNEL'];

/** Tests the finished production build under the same sub-path as GitHub Pages. Run `npm run build:pages` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Runners without a graphics card draw with the processor: one browser at a time, and more patience.
  workers: process.env['CI'] ? 1 : 4,
  timeout: process.env['CI'] ? 150_000 : 60_000,
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${port}/footballer-ashot/`, channel, trace: 'on-first-retry', locale: 'hy-AM' },
  webServer: { command: `node tools/serve.mjs dist/footballer-ashot/browser ${port}`, port, reuseExistingServer: !process.env['CI'] },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } }, testIgnore: /mobile/ },
    { name: 'phone', use: { ...devices['Pixel 7 landscape'], channel }, testMatch: /mobile/ },
  ],
});
