import { defineConfig, type Config } from 'drizzle-kit';

/**
 * The same database as the adapter in src/+rime/rime.config.server.ts: seo-e2e.sqlite when SEO_E2E
 * is set (the e2e server, see playwright.config.ts), seo.sqlite otherwise. rime runs drizzle-kit
 * as a child of the dev server, which hands it the same environment.
 */
export const config: Config = {
  schema: './src/+rime.generated/schema.server.ts',
  out: './storage/sqlite',
  strict: false,
  dialect: 'sqlite',
  dbCredentials: {
    url: `./storage/sqlite/${process.env.SEO_E2E ? 'seo-e2e.sqlite' : 'seo.sqlite'}`
  }
};

export default defineConfig(config);
