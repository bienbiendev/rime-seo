import { expect, test } from '@playwright/test';
import { seeded } from './seed.ts';

/** The `<url>` blocks of a sitemap, each with its `<loc>` and its alternates by hreflang. */
const urlsOf = (xml: string) =>
  [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({
    loc: /<loc>(.*?)<\/loc>/.exec(block)?.[1],
    lastmod: /<lastmod>(.*?)<\/lastmod>/.exec(block)?.[1],
    alternates: Object.fromEntries(
      [...block.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [
        lang,
        href
      ])
    )
  }));

test.describe('/sitemap.xml', () => {
  test('is XML, in the sitemap namespace', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/xml');
    const xml = await response.text();
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });

  test('lists the published documents of both collections, in the languages they are written in', async ({
    request
  }) => {
    const { pages, posts } = seeded();
    const urls = urlsOf(await (await request.get('/sitemap.xml')).text());
    const locs = urls.map((url) => url.loc);

    expect(locs).toEqual(
      expect.arrayContaining([pages.about.fr, pages.about.en, pages.shared.fr, posts.first.fr])
    );
    // One <url> per document and language
    expect(new Set(locs).size).toBe(locs.length);

    // Written in French only: the English address rime gives the post is not listed, and its
    // French one names no other language
    expect(locs).not.toContain(posts.first.en);
    expect(urls.find((url) => url.loc === posts.first.fr)?.alternates).toEqual({});
    // In English, only the page written in English
    expect(locs.filter((loc) => new URL(loc!).pathname.startsWith('/en/'))).toEqual([
      pages.about.en
    ]);
  });

  test('leaves out a draft and a noindex document', async ({ request }) => {
    const { pages } = seeded();
    const xml = await (await request.get('/sitemap.xml')).text();

    expect(xml).not.toContain('/brouillon');
    expect(xml).not.toContain('/cachee');
    // The draft's address, neither as a <loc> nor as an alternate
    expect(xml).not.toContain(pages.draft.fr);
    expect(urlsOf(xml).map((url) => url.loc)).not.toContain(pages.hidden.fr);
  });

  test('names each language of a document, and the default one as x-default', async ({
    request
  }) => {
    const { pages } = seeded();
    const urls = urlsOf(await (await request.get('/sitemap.xml')).text());
    const expected = { fr: pages.about.fr, en: pages.about.en, 'x-default': pages.about.fr };

    for (const loc of [pages.about.fr, pages.about.en]) {
      const url = urls.find((entry) => entry.loc === loc);
      expect(url?.alternates).toEqual(expected);
      expect(new Date(url!.lastmod!).toString()).not.toBe('Invalid Date');
    }
    // Each language its own address, its own slug
    expect(urls.map((url) => url.loc)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/\/fr\/a-propos$/),
        expect.stringMatching(/\/en\/about$/)
      ])
    );
  });
});
