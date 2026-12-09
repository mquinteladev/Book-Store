// The E2E stack's ports, shared by playwright.config.ts, playwright.live.config.ts, e2e/stack.mjs and the stub.
// E2E_PORT_OFFSET (default 0) shifts all three, so worktrees can run the E2E stack at the same time (0, 100, 200).

const rawOffset = process.env['E2E_PORT_OFFSET'] ?? '0';
const offset = Number(rawOffset);
if (!Number.isInteger(offset) || offset < 0 || offset > 1000) {
  throw new Error(`E2E_PORT_OFFSET must be a whole number from 0 to 1000, not "${rawOffset}".`);
}

export const ports = Object.freeze({
  web: 4201 + offset,
  api: 5081 + offset,
  stub: 5090 + offset,
});

export const urls = Object.freeze({
  web: `http://localhost:${ports.web}`,
  api: `http://localhost:${ports.api}`,
  stub: `http://localhost:${ports.stub}`,
});
