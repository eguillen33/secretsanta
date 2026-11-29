import { defineConfig, devices } from '@playwright/test';

// Runs in Node; declared here rather than adding @types/node to the browser code's types
declare const process: { env: Record<string, string | undefined> };

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}/secretsanta/`;

export default defineConfig({
  testDir: 'e2e',
  // `.e2e.ts` keeps these out of vitest, which picks up `*.test.ts` and `*.spec.ts`
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Result links are only available through the "Copy Secret Link" button
        permissions: ['clipboard-read', 'clipboard-write'],
      },
    },
  ],
  // A static server that behaves like GitHub Pages (no SPA rewrite), so tests
  // catch paths that only work under a dev server
  webServer: {
    command: `yarn vite build && node e2e/github-pages-server.mjs ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
