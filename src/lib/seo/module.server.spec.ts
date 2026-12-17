import { getRequestEvent } from '$app/server';
import { describe, expect, test, vi } from 'vitest';
import { ROBOTS_DEFAULT } from './fields.js';
import { seo } from './module.server.js';
import type { SeoOptions } from './types.js';

/**
 * The server half against a fake rime: `event.locals.rime` is a stub that hands out the documents
 * a test gives it and records each read the plugin makes, of the collections and of the settings.
 * `getRequestEvent()`, where `head()` reads the request from, answers the same event.
 */

vi.mock('$app/server', () => ({ getRequestEvent: vi.fn() }));

const ORIGIN = 'https://request.test';
const SITE = 'https://site.test';
const UPDATED = new Date('2026-05-04T03:02:01.000Z');

type Doc = Record<string, unknown>;

/** What the plugin hands rime's reads. */
type ReadArgs = {
  id?: string;
  locale?: string;
  select?: string[];
  latest?: boolean;
  depth?: number;
};

/** One read the plugin made. */
type Call = { slug: string; operation: 'find' | 'findById'; args: ReadArgs };

type Setup = {
  /** The config's languages, the first one the default. None: no localization. */
  locales?: string[];
  /** The request's language; the default one when not given. */
  locale?: string;
  siteUrl?: string;
  user?: { id: string };
  /** A collection's documents, as a read in this language gives them. */
  collections?: Record<string, (locale: string | undefined) => Doc[]>;
  /** The SEO settings area. */
  settings?: { robots?: string; image?: unknown; noindex?: boolean };
  /** The request's path, `/fr/a-propos` by default. */
  path?: string;
  /** A request for a panel page: its route has the `[panel]` param. */
  panel?: boolean;
};

/**
 * A request for `/fr/a-propos` on `ORIGIN`, its `locals.rime` the fake, the reads of the
 * collections it records, and the depths of its settings reads.
 */
const fakeRequest = (setup: Setup = {}) => {
  const calls: Call[] = [];
  const settingsReads: (number | undefined)[] = [];
  const url = new URL(`${ORIGIN}${setup.path ?? '/fr/a-propos'}`);
  const docsOf = (slug: string, locale: string | undefined) =>
    setup.collections?.[slug]?.(locale) ?? [];

  const rime = {
    config: {
      raw: { siteUrl: setup.siteUrl },
      getLocalesCodes: () => setup.locales ?? [],
      getDefaultLocale: () => setup.locales?.[0]
    },
    collection: (slug: string) => ({
      find: (args: ReadArgs) => {
        calls.push({ slug, operation: 'find', args });
        return Promise.resolve(docsOf(slug, args.locale));
      },
      findById: (args: ReadArgs) => {
        calls.push({ slug, operation: 'findById', args });
        return Promise.resolve(docsOf(slug, args.locale).find((doc) => doc.id === args.id));
      }
    }),
    area: () => ({
      system: () => ({
        find: (args: ReadArgs) => {
          settingsReads.push(args.depth);
          return Promise.resolve(setup.settings ?? {});
        }
      })
    }),
    routes: { isAPI: url.pathname === '/api' || url.pathname.startsWith('/api/') }
  };

  const event = {
    url,
    params: setup.panel ? { panel: 'panel' } : {},
    locals: { rime, locale: setup.locale ?? setup.locales?.[0], user: setup.user }
  };
  vi.mocked(getRequestEvent).mockReturnValue(event as never);
  return { event: event as never, calls, settingsReads };
};

/** The address of a page in a language, or without one. */
const urlOf = (locale: string | undefined, id: string) =>
  locale ? `${SITE}/${locale}/${id}` : `${SITE}/${id}`;

/** A page as a read in this language gives it. */
const page = (id: string, locale: string | undefined, extra: Doc = {}): Doc => ({
  id,
  _type: 'pages',
  url: urlOf(locale, id),
  updatedAt: UPDATED,
  attributes: { title: `${id} (${locale})` },
  seo: {},
  ...extra
});

/** A document as a read with `select` gives it: rime leaves `_type` out. */
const selected = (doc: Doc): Doc =>
  Object.fromEntries(Object.entries(doc).filter(([key]) => key !== '_type'));

/** The `pages` collection: `p1` in each language. */
const pages = (locale: string | undefined) => [page('p1', locale)];

/** What rime adds to a document of a localized config: the languages it is written in. */
const written = (...locales: string[]) => ({ _translations: locales });

/** A media document as a read gives it: `sizes` keyed as rime keys them. */
const media = {
  id: 'm1',
  url: '/uploads/medias/a.png',
  sizes: {
    thumbnail: '/uploads/medias/a-thumbnail-400.png',
    ogImage_webp: '/uploads/medias/a-og-image-1200.webp',
    ogImage_jpg: '/uploads/medias/a-og-image-1200.jpg'
  }
};

const sitemapOf = async (options: SeoOptions, setup: Setup) => {
  const { event, calls } = fakeRequest(setup);
  const response = await seo(options).routes!['/sitemap.xml'].GET!(event);
  return { response, xml: await response.text(), calls };
};

const robotsOf = async (setup: Setup) => {
  const { event } = fakeRequest(setup);
  const response = await seo({ collections: ['pages'] }).routes!['/robots.txt'].GET!(event);
  return { response, text: await response.text() };
};

const headOf = async (options: SeoOptions, setup: Setup, doc: Doc, slug?: string) => {
  const { calls, settingsReads } = fakeRequest(setup);
  const head = await seo(options).actions.head(doc, slug);
  return { head, calls, settingsReads };
};

/** The response the handler gives, `resolve` answering an HTML page; the settings reads it made. */
const handled = async (setup: Setup) => {
  const { event, settingsReads } = fakeRequest(setup);
  const resolve = () => Promise.resolve(new Response('<html></html>'));
  const response = await seo({ collections: ['pages'] }).handler!({ event, resolve });
  return { robots: response.headers.get('x-robots-tag'), settingsReads };
};

const locs = (xml: string) => [...xml.matchAll(/<loc>(.*)<\/loc>/g)].map((match) => match[1]);
const hreflangs = (xml: string) =>
  [...xml.matchAll(/hreflang="([^"]*)"/g)].map((match) => match[1]);

describe('/sitemap.xml', () => {
  test('lists only the languages of `locales`, each naming only those as alternates', async () => {
    const { xml, calls, response } = await sitemapOf(
      { collections: ['pages'], locales: ['fr', 'en'] },
      { locales: ['fr', 'en', 'de'], collections: { pages } }
    );

    expect(response.headers.get('content-type')).toBe('application/xml; charset=utf-8');
    expect(calls.map((call) => [call.slug, call.args.locale])).toEqual([
      ['pages', 'fr'],
      ['pages', 'en']
    ]);
    expect(locs(xml)).toEqual([`${SITE}/fr/p1`, `${SITE}/en/p1`]);
    expect(new Set(hreflangs(xml))).toEqual(new Set(['fr', 'en', 'x-default']));
  });

  test('without localization: a single read per collection, with no locale, and no alternates', async () => {
    const { xml, calls } = await sitemapOf(
      { collections: ['pages', 'posts'] },
      { collections: { pages, posts: (locale) => [{ ...page('o1', locale), _type: 'posts' }] } }
    );

    expect(calls.map((call) => [call.slug, call.operation, call.args.locale])).toEqual([
      ['pages', 'find', undefined],
      ['posts', 'find', undefined]
    ]);
    expect(locs(xml)).toEqual([`${SITE}/p1`, `${SITE}/o1`]);
    expect(xml).not.toContain('xhtml:link');
  });

  test('reads the published version only: no `latest`, even for a signed-in user', async () => {
    const { calls } = await sitemapOf(
      { collections: ['pages'] },
      { locales: ['fr'], user: { id: 'u1' }, collections: { pages } }
    );
    expect(calls[0].args).toEqual({
      locale: 'fr',
      select: ['url', 'updatedAt', 'seo.noindex', '_translations']
    });
  });

  test('leaves a document out of a language it is not written in', async () => {
    const { xml } = await sitemapOf(
      { collections: ['pages'] },
      {
        locales: ['fr', 'en'],
        collections: {
          pages: (locale) => [
            page('both', locale, written('fr', 'en')),
            page('french', locale, written('fr')),
            page('english', locale, written('en'))
          ]
        }
      }
    );

    expect(locs(xml)).toEqual([
      `${SITE}/fr/both`,
      `${SITE}/en/both`,
      `${SITE}/fr/french`,
      `${SITE}/en/english`
    ]);
    // Only the document in two languages has alternates: fr, en and x-default, on each address
    expect(hreflangs(xml)).toEqual(['fr', 'en', 'x-default', 'fr', 'en', 'x-default']);
  });

  test('a language left out of `locales` stays out, written or not', async () => {
    const { xml } = await sitemapOf(
      { collections: ['pages'], locales: ['fr'] },
      {
        locales: ['fr', 'en'],
        collections: { pages: (locale) => [page('p1', locale, written('fr', 'en'))] }
      }
    );
    expect(locs(xml)).toEqual([`${SITE}/fr/p1`]);
    expect(xml).not.toContain('xhtml:link');
  });

  test('leaves out a `noindex` document and a document without an address', async () => {
    const { xml } = await sitemapOf(
      { collections: ['pages'] },
      {
        locales: ['fr'],
        collections: {
          pages: (locale) => [
            page('p1', locale),
            page('hidden', locale, { seo: { noindex: true } }),
            page('nowhere', locale, { url: null }),
            page('blank', locale, { url: '' })
          ]
        }
      }
    );
    expect(locs(xml)).toEqual([`${SITE}/fr/p1`]);
  });
});

describe('the site hidden in the settings', () => {
  test('the sitemap lists no document, and no collection is read', async () => {
    const { xml, calls } = await sitemapOf(
      { collections: ['pages'] },
      { locales: ['fr', 'en'], collections: { pages }, settings: { noindex: true } }
    );
    expect(locs(xml)).toEqual([]);
    expect(xml).toContain('<urlset');
    expect(calls).toEqual([]);
  });

  test('every page asks search engines to stay out', async () => {
    expect((await handled({ settings: { noindex: true } })).robots).toBe('noindex, nofollow');
  });

  test('the robots.txt stays as written: a crawler has to fetch a page to read its noindex', async () => {
    const { text } = await robotsOf({ settings: { noindex: true } });
    expect(text).toBe(`${ROBOTS_DEFAULT}\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  });

  test('not hidden, a page gets no header', async () => {
    const { robots, settingsReads } = await handled({ settings: { noindex: false } });
    expect(robots).toBeNull();
    expect(settingsReads).toEqual([0]);
  });

  test('a panel page and the API are left alone, without reading the settings', async () => {
    const settings = { noindex: true };
    for (const setup of [
      { settings, panel: true },
      { settings, path: '/api/pages' }
    ]) {
      expect(await handled(setup)).toEqual({ robots: null, settingsReads: [] });
    }
  });

  test('a page whose route read the settings already does not read them again', async () => {
    const { event, settingsReads } = fakeRequest({ settings: { noindex: true } });
    const plugin = seo({ collections: ['pages'] });
    const resolve = () => plugin.routes!['/robots.txt'].GET!(event);
    const response = await plugin.handler!({ event, resolve } as never);

    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(settingsReads).toEqual([0]);
  });
});

describe('/robots.txt', () => {
  test('an empty settings text gives the default, then the Sitemap line of the request’s origin', async () => {
    const { text, response } = await robotsOf({ siteUrl: SITE, settings: { robots: '' } });
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(text).toBe(`${ROBOTS_DEFAULT}\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  });

  test('no settings at all give the default too', async () => {
    const { text } = await robotsOf({ settings: {} });
    expect(text).toBe(`${ROBOTS_DEFAULT}\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  });

  test('the settings text, trimmed, then the Sitemap line', async () => {
    const { text } = await robotsOf({
      settings: { robots: '\nUser-agent: *\nDisallow: /private\n\n' }
    });
    expect(text).toBe(`User-agent: *\nDisallow: /private\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  });
});

describe('head()', () => {
  test('names only the languages of `locales` as alternates, and reads only those', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'], locales: ['fr', 'en'] },
      { locales: ['fr', 'en', 'de'], locale: 'fr', collections: { pages } },
      page('p1', 'fr', written('fr', 'en', 'de'))
    );

    expect(head.locale).toBe('fr');
    expect(head.alternates).toEqual([
      { hreflang: 'fr', href: `${SITE}/fr/p1` },
      { hreflang: 'en', href: `${SITE}/en/p1` },
      { hreflang: 'x-default', href: `${SITE}/fr/p1` }
    ]);
    // The request's own language is the document given: only English is read
    const reads = calls.filter((call) => call.operation === 'findById');
    expect(reads.map((call) => [call.slug, call.args.locale])).toEqual([['pages', 'en']]);
  });

  test('names only the languages the document is written in', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'] },
      { locales: ['fr', 'en', 'de'], locale: 'fr', collections: { pages } },
      page('p1', 'fr', written('fr', 'de'))
    );

    expect(head.alternates).toEqual([
      { hreflang: 'fr', href: `${SITE}/fr/p1` },
      { hreflang: 'de', href: `${SITE}/de/p1` },
      { hreflang: 'x-default', href: `${SITE}/fr/p1` }
    ]);
    expect(calls.map((call) => call.args.locale)).toEqual(['de']);
  });

  test('a document written in one language has no alternates, and nothing is read', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'] },
      { locales: ['fr', 'en'], locale: 'fr', collections: { pages } },
      page('p1', 'fr', written('fr'))
    );
    expect(head.alternates).toEqual([]);
    expect(calls).toEqual([]);
  });

  test('a page shown in a language its document is not written in names the ones it is', async () => {
    const { head } = await headOf(
      { collections: ['pages'] },
      { locales: ['fr', 'en', 'de'], locale: 'de', collections: { pages } },
      page('p1', 'de', written('fr', 'en'))
    );
    expect(head.alternates.map((alternate) => alternate.hreflang)).toEqual([
      'fr',
      'en',
      'x-default'
    ]);
  });

  test('a document read without `_translations` has them read, in the request’s language', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'] },
      {
        locales: ['fr', 'en', 'de'],
        locale: 'fr',
        user: { id: 'u1' },
        collections: { pages: (locale) => [page('p1', locale, written('fr', 'en'))] }
      },
      selected(page('p1', 'fr')),
      'pages'
    );

    expect(calls.map((call) => call.args)).toEqual([
      { id: 'p1', locale: 'fr', select: ['_translations'], latest: true },
      { id: 'p1', locale: 'en', select: ['url'], latest: true }
    ]);
    expect(head.alternates.map((alternate) => alternate.hreflang)).toEqual([
      'fr',
      'en',
      'x-default'
    ]);
  });

  test('without localization: no alternates, and no other language read', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'] },
      { collections: { pages } },
      page('p1', undefined)
    );

    expect(head.locale).toBeUndefined();
    expect(head.alternates).toEqual([]);
    expect(calls.filter((call) => call.operation === 'findById')).toEqual([]);
  });

  test('reads the other languages in their newest version for a signed-in user only', async () => {
    const setup = { locales: ['fr', 'en'], collections: { pages } };
    const latestOf = async (user?: { id: string }) => {
      const { calls } = await headOf(
        { collections: ['pages'] },
        { ...setup, user },
        page('p1', 'fr', written('fr', 'en'))
      );
      return calls.find((call) => call.operation === 'findById')?.args;
    };

    expect(await latestOf({ id: 'u1' })).toEqual({
      id: 'p1',
      locale: 'en',
      select: ['url'],
      latest: true
    });
    expect((await latestOf())?.latest).toBe(false);
  });

  test('the image size of `imageSize`, keyed as rime keys it', async () => {
    const { head } = await headOf(
      { collections: ['pages'], imageSize: 'og-image' },
      { collections: { pages } },
      page('p1', undefined, { seo: { image: [media] } })
    );
    expect(head.image).toBe(`${ORIGIN}/uploads/medias/a-og-image-1200.jpg`);
  });

  test('the image made absolute on the config’s `siteUrl`, else on the request’s origin', async () => {
    const doc = page('p1', undefined, { seo: { image: [media] } });
    const onSite = await headOf({ collections: ['pages'] }, { siteUrl: SITE }, doc);
    const onRequest = await headOf({ collections: ['pages'] }, {}, doc);

    expect(onSite.head.image).toBe(`${SITE}/uploads/medias/a.png`);
    expect(onRequest.head.image).toBe(`${ORIGIN}/uploads/medias/a.png`);
  });

  test('decides no value: a document without an image gives none, and the settings are not read', async () => {
    const { head, calls, settingsReads } = await headOf(
      { collections: ['pages'] },
      { settings: { image: [media] } },
      page('p1', undefined)
    );
    expect(head.image).toBeUndefined();
    expect(head.title).toBe('');
    expect(calls).toEqual([]);
    expect(settingsReads).toEqual([]);
  });

  test('a depth-0 image reference names its own collection, whatever `media` says', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'], media: 'medias' },
      { collections: { pages, covers: () => [{ ...media, url: '/uploads/covers/a.png' }] } },
      page('p1', undefined, { seo: { image: [{ documentId: 'm1', relationTo: 'covers' }] } })
    );
    expect(calls).toContainEqual({ slug: 'covers', operation: 'findById', args: { id: 'm1' } });
    expect(head.image).toBe(`${ORIGIN}/uploads/covers/a.png`);
  });

  test('a depth-0 image reference is read through the `medias` collection by default', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'] },
      { collections: { pages, medias: () => [media] } },
      page('p1', undefined, { seo: { image: [{ documentId: 'm1', relationTo: 'medias' }] } })
    );
    expect(calls).toContainEqual({ slug: 'medias', operation: 'findById', args: { id: 'm1' } });
    expect(head.image).toBe(`${ORIGIN}/uploads/medias/a.png`);
  });

  test('a depth-0 image reference that names no collection is read through the one `media` names', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'], media: 'images' },
      { collections: { pages, images: () => [{ ...media, url: '/uploads/images/a.png' }] } },
      page('p1', undefined, { seo: { image: [{ documentId: 'm1' }] } })
    );
    expect(calls).toContainEqual({ slug: 'images', operation: 'findById', args: { id: 'm1' } });
    expect(calls.some((call) => call.slug === 'medias')).toBe(false);
    expect(head.image).toBe(`${ORIGIN}/uploads/images/a.png`);
  });

  test('a document without `_type` and no slug throws the documented error', async () => {
    const doc = selected(page('p1', undefined));
    await expect(headOf({ collections: ['pages'] }, {}, doc)).rejects.toThrow(
      'seo: head() cannot tell the collection of a document without `_type`. Pass its slug: head(doc, "pages").'
    );
  });

  test('a document without `_type` reads the collection its slug names', async () => {
    const { head, calls } = await headOf(
      { collections: ['pages'] },
      { locales: ['fr', 'en'], collections: { pages } },
      selected(page('p1', 'fr', written('fr', 'en'))),
      'pages'
    );

    expect(calls).toContainEqual(expect.objectContaining({ slug: 'pages', operation: 'findById' }));
    expect(head.alternates.map((alternate) => alternate.href)).toEqual([
      `${SITE}/fr/p1`,
      `${SITE}/en/p1`,
      `${SITE}/fr/p1`
    ]);
  });

  test('the title and description the document holds under `seo`', async () => {
    const { head } = await headOf(
      { collections: ['pages'] },
      {},
      page('p1', undefined, { title: 'p1', seo: { title: 'Rethink it', description: 'Why' } })
    );
    expect(head.title).toBe('Rethink it');
    expect(head.description).toBe('Why');
  });
});

describe('collections', () => {
  test('written with their defaults, they are tracked the same: listed in the sitemap', async () => {
    const { calls } = await sitemapOf(
      { collections: { pages: { description: 'attributes.summary' }, posts: {} } },
      { collections: { pages } }
    );
    expect(calls.map((call) => call.slug)).toEqual(['pages', 'posts']);
  });
});
