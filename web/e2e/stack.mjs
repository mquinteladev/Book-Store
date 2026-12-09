// `npm run e2e:stack`: starts the fake Open Library, the API and the web client on the E2E ports, with the same
// commands and ready URLs as playwright.config.ts, then waits. No tests. Stop it with Ctrl+C.
// For the browser check and for debugging: the stub's scripted terms (`__empty`, `__down-<id>`, `__flaky-<id>`) work.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { e2eServers, newDatabasePath, removeOldDatabases } from './servers.mjs';

const webDir = fileURLToPath(new URL('..', import.meta.url));

const READY_TIMEOUT_MS = 180_000;

removeOldDatabases(webDir, undefined);
const database = newDatabasePath(webDir, 'bookstore-stack');

/** @type {import('node:child_process').ChildProcess[]} */
const children = [];
let stopping = false;

/** Stops every child with its whole process tree (`dotnet run` and `ng serve` start their own children). */
function stopAll(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.pid === undefined || child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // Already gone.
      }
    }
  }
  process.exit(exitCode);
}

/** @param {string} name @param {NodeJS.ReadableStream | null} stream */
function prefixLines(name, stream) {
  let pending = '';
  stream?.on('data', (chunk) => {
    const lines = (pending + chunk.toString()).split(/\r?\n/);
    pending = lines.pop() ?? '';
    for (const line of lines) console.log(`[${name}] ${line}`);
  });
}

/** @param {string} url */
async function waitUntilReady(url) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.status < 400) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} was not ready after ${READY_TIMEOUT_MS / 1000} s.`);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

try {
  for (const server of e2eServers({ database, openLibrary: 'stub' })) {
    console.log(`[stack] starting ${server.name}: ${server.command}`);
    const child = spawn(server.command, {
      cwd: webDir,
      env: { ...process.env, ...server.env },
      shell: true,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    prefixLines(server.name, child.stdout);
    prefixLines(server.name, child.stderr);
    child.on('exit', (code) => {
      if (stopping) return;
      console.error(`[stack] ${server.name} exited (code ${code}); stopping the stack.`);
      stopAll(1);
    });
    await waitUntilReady(server.url);
    console.log(`[stack] ${server.name} ready: ${server.url}`);
  }
  console.log(`[stack] all running (database ${database}). Press Ctrl+C to stop.`);
} catch (error) {
  console.error(`[stack] ${error instanceof Error ? error.message : String(error)}`);
  stopAll(1);
}
