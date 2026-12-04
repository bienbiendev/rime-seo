import path from 'node:path';

/**
 * What the e2e suite shares: the server it runs against, the staff it signs in as, and where
 * global-setup.ts leaves the session and the seeded documents.
 *
 * The server is `vite dev` (rime's `POST /api/init` answers in dev only) on a port of its own,
 * with `SEO_E2E` set: storage/sqlite/seo-e2e.sqlite, never the dev database.
 */

export const E2E_PORT = 5182;
export const E2E_URL = `http://localhost:${E2E_PORT}`;

export const STAFF = { email: 'staff@seo.test', name: 'Staff', password: 'a&1Aa&1A' };

const root = path.resolve(import.meta.dirname, '..');
const state = path.join(root, 'e2e', '.state');

/** The staff session, as Playwright's `storageState`. */
export const STAFF_STATE = path.join(state, 'staff.json');
/** The ids and addresses global-setup.ts seeded, read back with `seeded()`. */
export const SEED_FILE = path.join(state, 'seed.json');

/** The e2e database. */
export const E2E_DATABASE = path.join(root, 'storage', 'sqlite', 'seo-e2e.sqlite');
/** rime's codegen memos: the config it last generated from, the schema it last migrated to. */
export const CODEGEN_MEMOS = ['config.txt', 'schema.txt'].map((file) =>
  path.join(root, 'node_modules', '.rime', file)
);

/** Uploads land in the app's one storage/uploads folder: the suite names its files with this prefix to remove them after. */
export const UPLOADS = path.join(root, 'storage', 'uploads', 'medias');
export const UPLOAD_PREFIX = 'seo-e2e-';

/** The robots.txt the plugin starts with. */
export const ROBOTS_DEFAULT = 'User-agent: *\nAllow: /';

/** The site name the test app's pages give `<SeoHead>`. */
export const SITE_NAME = 'SEO test';
