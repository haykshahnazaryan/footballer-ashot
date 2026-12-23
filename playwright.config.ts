import { defineConfig, devices } from '@playwright/test';

const port = 4320;
const channel = process.env['PW_CHANNEL'];

/** Tests the finished production build under the same sub-path as GitHub Pages. Run `npm run build:pages` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env['CI'] ? 2 : 4,
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${port}/footballer-ashot/`, channel, trace: 'retain-on-failure', locale: 'hy-AM' },
  webServer: { command: `node tools/serve.mjs dist/footballer-ashot/browser ${port}`, port, reuseExistingServer: !process.env['CI'] },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } }, testIgnore: /mobile/ },
    { name: 'phone', use: { ...devices['Pixel 7 landscape'], channel }, testMatch: /mobile/ },
  ],
});
