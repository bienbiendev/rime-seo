import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { CODEGEN_MEMOS, E2E_DATABASE, UPLOAD_PREFIX, UPLOADS } from './env.ts';

/** Removes the e2e database, so the server starts on an empty one. */
export const resetDatabase = () => {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    rmSync(`${E2E_DATABASE}${suffix}`, { force: true });
  }
};

/**
 * Forgets what rime last generated. In dev, rime generates the schema and runs drizzle-kit only
 * when the config or the schema changed since its last run, memos the dev and e2e servers share:
 * kept, a server would boot on a database the other one migrated, or on none. Before the e2e
 * server, so it migrates its new database; after, so the dev server migrates its own again,
 * including a migration the e2e server may have written.
 */
export const forgetCodegen = () => {
  for (const memo of CODEGEN_MEMOS) rmSync(memo, { force: true });
};

/** Removes the files the suite uploaded, named with its prefix. */
export const removeUploads = () => {
  if (!existsSync(UPLOADS)) return;
  for (const file of readdirSync(UPLOADS)) {
    if (file.startsWith(UPLOAD_PREFIX)) rmSync(path.join(UPLOADS, file), { force: true });
  }
};
