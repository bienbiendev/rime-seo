/**
 * Run by the e2e web server's command, before `vite dev`: Playwright starts its web server before
 * global setup, and the database has to be gone before the server opens it.
 *
 * `node e2e/prepare.ts` (Node strips the types).
 */
import { forgetCodegen, removeUploads, resetDatabase } from './cleanup.ts';

resetDatabase();
forgetCodegen();
removeUploads();
