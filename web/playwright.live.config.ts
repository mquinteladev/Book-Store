import { defineConfig, devices } from '@playwright/test';
import { urls } from './e2e/ports.mjs';
import { newDatabasePath, playwrightWebServers } from './e2e/servers.mjs';

// `npm run e2e:live`: the same stack without the stub, so the API calls the real Open Library. Optional, never a gate.
const database = (process.env['E2E_DB_PATH'] ??= newDatabasePath(__dirname, 'bookstore-live'));

export default defineConfig({
  testDir: './e2e/live',
  workers: 1,
  retries: 0,
  reporter: 'list',
  globalTeardown: './e2e/global-teardown.ts',
  // The real service gets up to 8 s per search, plus the API's retries.
  timeout: 60_000,
  use: {
    baseURL: urls.web,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: playwrightWebServers({ database, openLibrary: 'live' }),
});
