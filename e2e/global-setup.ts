import { request, type APIRequestContext, type APIResponse } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { E2E_URL, SEED_FILE, STAFF, STAFF_STATE, UPLOAD_PREFIX } from './env.ts';
import type { Seed } from './seed.ts';

/**
 * Once the e2e server answers (it started on an empty database, see prepare.ts): the first staff
 * user through rime's dev-only `POST /api/init`, their session for the panel tests, then the
 * content every test reads.
 *
 * - `pages` (tabs, drafts): "À propos" in French and English with SEO texts and no image of its
 *   own, "Partagée" with its own share image, "Cachée" with `noindex`, "Brouillon" never published,
 *   "Par défaut" with a summary and no SEO value typed.
 * - `posts` (plain fields): "Premier billet", written in French only. rime still gives it an
 *   English address, as it gives every document an address in every language, written or not:
 *   the tests expect the sitemap and the alternates to leave that address out.
 *   "Billet par défaut" has a body and no SEO value typed.
 * - the SEO settings: the default share image.
 */
export default async function globalSetup() {
  const api = await request.newContext({
    baseURL: E2E_URL,
    extraHTTPHeaders: { origin: E2E_URL }
  });

  await ok(api.post('/api/init', { data: STAFF }), 'POST /api/init (is the e2e database empty?)');
  await ok(
    api.post('/api/auth/sign-in/email', { data: { email: STAFF.email, password: STAFF.password } }),
    'sign-in'
  );
  mkdirSync(path.dirname(STAFF_STATE), { recursive: true });
  await api.storageState({ path: STAFF_STATE });

  // The share images: the settings' default one, and one a page has of its own
  const fallback = await upload(api, `${UPLOAD_PREFIX}default.png`, '#2b6cb0');
  const own = await upload(api, `${UPLOAD_PREFIX}own.png`, '#c05621');
  await ok(api.patch('/api/seo', { data: { image: fallback.id } }), 'PATCH /api/seo');

  // pages, in French first
  const about = await create(api, 'pages', {
    status: 'published',
    attributes: { title: 'À propos', summary: 'Qui nous sommes' },
    seo: { title: 'À propos de nous', description: 'Qui nous sommes, en quelques mots.' }
  });
  await ok(
    api.patch(`/api/pages/${about.id}?locale=en`, {
      data: {
        attributes: { title: 'About' },
        seo: { title: 'About us', description: 'Who we are, in a few words.' }
      }
    }),
    'PATCH the English page'
  );
  const aboutEn = await ok<{ url: string }>(
    api.patch(`/api/pages/${about.id}/slug?locale=en`, { data: { slug: 'about' } }),
    'PATCH the English slug'
  );

  const shared = await create(api, 'pages', {
    status: 'published',
    attributes: { title: 'Partagée' },
    seo: { image: own.id }
  });
  const hidden = await create(api, 'pages', {
    status: 'published',
    attributes: { title: 'Cachée' },
    seo: { noindex: true }
  });
  const draft = await create(api, 'pages', {
    status: 'draft',
    attributes: { title: 'Brouillon' }
  });
  // No SEO value typed: every one of them is a default
  const defaulted = await create(api, 'pages', {
    status: 'published',
    attributes: { title: 'Par défaut', summary: 'Le résumé sert de description.' }
  });

  const post = await create(api, 'posts', {
    title: 'Premier billet',
    seo: { description: 'Le premier billet du site.' }
  });
  const plain = await create(api, 'posts', {
    title: 'Billet par défaut',
    body: 'Le corps du billet sert de description.'
  });
  // Never written in English: the address rime gives it there, which the sitemap leaves out
  const postEn = await ok<{ docs: { url: string }[] }>(
    api.get(`/api/posts?locale=en&select=url&where[id][equals]=${post.id}`),
    'GET the English post'
  );

  const seed: Seed = {
    medias: { fallback, own },
    pages: {
      about: { id: about.id, fr: about.url, en: aboutEn.url },
      shared: { id: shared.id, fr: shared.url },
      hidden: { id: hidden.id, fr: hidden.url },
      draft: { id: draft.id, fr: draft.url },
      defaulted: { id: defaulted.id, fr: defaulted.url }
    },
    posts: {
      first: { id: post.id, fr: post.url, en: postEn.docs[0].url },
      defaulted: { id: plain.id, fr: plain.url }
    }
  };
  writeFileSync(SEED_FILE, JSON.stringify(seed, null, '\t'));

  await api.dispose();
}

/** The response's JSON, `doc` unwrapped; a refused request throws with what the server said. */
async function ok<T = unknown>(pending: Promise<APIResponse>, what: string): Promise<T> {
  const response = await pending;
  const body = await response.text();
  if (!response.ok()) throw new Error(`${what} answered ${response.status()}: ${body}`);
  const json = JSON.parse(body) as { doc?: unknown };
  return ('doc' in json ? json.doc : json) as T;
}

/** Creates a document in French, the default language. */
const create = (api: APIRequestContext, slug: string, data: Record<string, unknown>) =>
  ok<{ id: string; url: string }>(
    api.post(`/api/${slug}?locale=fr`, { data }),
    `POST /api/${slug}`
  );

/** Uploads a plain 1200×630 PNG under this name. */
async function upload(api: APIRequestContext, name: string, color: string) {
  const buffer = await sharp({
    create: { width: 1200, height: 630, channels: 3, background: color }
  })
    .png()
    .toBuffer();
  const doc = await ok<{ id: string; url: string; filename: string }>(
    api.post('/api/medias', {
      multipart: { file: { name, mimeType: 'image/png', buffer }, alt: name }
    }),
    `upload ${name}`
  );
  return { id: doc.id, url: doc.url };
}
