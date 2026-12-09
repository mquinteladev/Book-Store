import path from 'node:path';
import { removeOldDatabases } from './servers.mjs';

/** Deletes the databases of earlier runs. This run's file is still open in the API, so it is kept until next time. */
export default function globalTeardown(): void {
  removeOldDatabases(path.resolve(__dirname, '..'), process.env['E2E_DB_PATH']);
}
