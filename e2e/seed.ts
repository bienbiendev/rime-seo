import { readFileSync } from 'node:fs';
import { SEED_FILE } from './env.ts';

type Media = { id: string; url: string };
type Page = { id: string; fr: string; en?: string };

/** What global-setup.ts created: ids, and the addresses rime gave each language. */
export type Seed = {
  medias: { fallback: Media; own: Media };
  /** `defaulted` has no SEO value typed: a read gives it its defaults. */
  pages: { about: Page & { en: string }; shared: Page; hidden: Page; draft: Page; defaulted: Page };
  /** `first` is written in French only: its `en` is the address rime still gives it, for the tests to find it left out. */
  posts: { first: Page & { en: string }; defaulted: Page };
};

/** The seeded documents, as global-setup.ts wrote them. */
export const seeded = () => JSON.parse(readFileSync(SEED_FILE, 'utf8')) as Seed;
