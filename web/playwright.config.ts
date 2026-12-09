import { defineConfig, devices } from '@playwright/test';
import { urls } from './e2e/ports.mjs';
import { newDatabasePath, playwrightWebServers } from './e2e/servers.mjs';

// A new SQLite file per run, made before the servers start, so no run deletes a file the API holds open (Windows).
// Workers load this file again: the env variable keeps them on the main process's path.
const database = (process.env['E2E_DB_PATH'] ??= newDatabasePath(__dirname, 'bookstore-e2e'));

export default defineConfig({
  testDir: './e2e',
  testIgnore: 'live/**',
  // The footer and genre counts are global to the run's database.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: !!process.env['CI'],
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: urls.web,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: playwrightWebServers({ database, openLibrary: 'stub' }),
});
