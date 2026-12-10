// The three processes of the E2E stack, in start order. playwright.config.ts turns them into `webServer` entries and
// e2e/stack.mjs starts them by hand, so both run the same commands and wait for the same URLs.
// No `import.meta` here: Playwright loads this file as CommonJS when its configs import it, so callers pass `webDir`.
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { ports, urls } from './ports.mjs';

/** @param {string} webDir */
const dataDirOf = (webDir) => path.join(webDir, 'e2e', '.data');

/**
 * A new, absolute SQLite path for one run. Absolute because the API resolves a relative `Data Source` against its own
 * project folder. The folder is created here because SQLite won't create it.
 * @param {string} webDir
 * @param {string} name
 */
export function newDatabasePath(webDir, name) {
  const dataDir = dataDirOf(webDir);
  mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, `${name}-${Date.now()}.db`);
}

/**
 * Deletes the database files of earlier runs (`.db`, `-wal`, `-shm`). A file still held open by a running API
 * (Windows locks it) is skipped and goes on a later run.
 * @param {string} webDir
 * @param {string | undefined} currentDatabase the path in use now, kept with its `-wal` / `-shm` files
 */
export function removeOldDatabases(webDir, currentDatabase) {
  const dataDir = dataDirOf(webDir);
  const keep = currentDatabase ? path.basename(currentDatabase) : undefined;
  let entries;
  try {
    entries = readdirSync(dataDir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (keep && entry.startsWith(keep)) continue;
    try {
      rmSync(path.join(dataDir, entry), { force: true });
    } catch {
      // In use by another API process (EBUSY / EPERM on Windows).
    }
  }
}

/**
 * @param {{ database: string, openLibrary: 'stub' | 'live' }} options
 *   `live` leaves the API's Open Library address alone (the real service) and starts no stub.
 * @returns {{ name: string, command: string, url: string, env: Record<string, string> }[]}
 */
export function e2eServers({ database, openLibrary }) {
  const stub = {
    name: 'stub',
    command: 'node e2e/open-library-stub/server.mjs',
    url: `${urls.stub}/health`,
    env: {},
  };
  const api = {
    name: 'api',
    // Release: a dev API running from bin/Debug locks those files on Windows.
    command: `dotnet run -c Release --project ../api/src/BookStore.Api --no-launch-profile --urls ${urls.api}`,
    url: `${urls.api}/api/books/genres`,
    env: {
      ASPNETCORE_ENVIRONMENT: 'Development',
      ConnectionStrings__BookStore: `Data Source=${database}`,
      // The suite searches far faster than a person; the API's own tests cover the limit.
      RateLimit__SearchPerMinute: '1000',
      ...(openLibrary === 'stub' ? { OpenLibrary__BaseUrl: `${urls.stub}/` } : {}),
    },
  };
  const web = {
    name: 'web',
    command: `npx ng serve -c e2e --port ${ports.web}`,
    url: urls.web,
    env: {},
  };
  return openLibrary === 'stub' ? [stub, api, web] : [api, web];
}

/**
 * The same servers as Playwright `webServer` entries, for playwright.config.ts and playwright.live.config.ts.
 * @param {{ database: string, openLibrary: 'stub' | 'live' }} options
 */
export function playwrightWebServers(options) {
  return e2eServers(options).map((server) => ({
    ...server,
    reuseExistingServer: false,
    // A cold `dotnet build` of the API can take a while.
    timeout: 180_000,
  }));
}
