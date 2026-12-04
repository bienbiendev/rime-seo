import { defineConfig } from '@playwright/test';
import { E2E_PORT, E2E_URL } from './e2e/env.ts';

/**
 * The e2e suite runs against `vite dev`, not a build: rime's `POST /api/init`, which creates the
 * first staff user, answers in dev only. The server has a port and a database of its own
 * (`SEO_E2E`: storage/sqlite/seo-e2e.sqlite), emptied before it starts, so it can run beside the
 * dev server and never touches its content.
 *
 * Order: the web server command (e2e/prepare.ts, then vite), then e2e/global-setup.ts (staff user,
 * session, content), the tests one at a time, e2e/global-teardown.ts.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  // One database, read and written by every file
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  expect: { timeout: 15_000 },
  webServer: {
    // `rime generate` first: rime copies the config to src/+rime.generated only while a dev server
    // watches it, so a config edited with no server running would be tested as it was before
    command: `node e2e/prepare.ts && ./node_modules/.bin/rime generate && ./node_modules/.bin/vite dev --port ${E2E_PORT} --strictPort`,
    // The sign-in page answers once rime has booted: codegen, migrations, the database open
    url: `${E2E_URL}/panel/sign-in`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { SEO_E2E: '1', SITE_URL: E2E_URL }
  },
  use: {
    baseURL: E2E_URL,
    extraHTTPHeaders: { origin: E2E_URL }
  }
});
