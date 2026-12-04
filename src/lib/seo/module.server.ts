import { getRequestEvent } from '$app/server';
import type { RequestEvent } from '@sveltejs/kit';
import { definePlugin } from 'rimecms';
import type { AreaSlug, CollectionSlug, Plugin } from 'rimecms/types';
import { collectionsOf } from './defaults.js';
import { withSeoDefaults } from './defaults.server.js';
import { configureSeo, MEDIA_DEFAULT, ROBOTS_DEFAULT, SEO } from './fields.js';
import {
  alternatesOf,
  buildHead,
  firstMedia,
  isReference,
  mediaSrc,
  type Media,
  type SeoFields
} from './head.server.js';
import { renderSitemap, type Address } from './sitemap.server.js';
import type { SeoActions, SeoHeadData, SeoOptions } from './types.js';

/**
 * The server half of the SEO plugin: the fields of each tracked collection and the settings area
 * (fields.ts), the defaults a read gives their empty values (defaults.server.ts), `/sitemap.xml`,
 * `/robots.txt`, and the `head` action for the front's `<head>`.
 */

/**
 * Declared rather than inferred: the actions read `event.locals.rime`, whose type is built from
 * the config this plugin is part of, so an inferred type would refer to itself.
 */
export type SeoPlugin = Plugin & { name: 'seo'; actions: SeoActions };

/**
 * What the sitemap reads of a document, whichever collection it is in. Written out because the
 * documents' own types come from the host's collections, which the plugin cannot know.
 */
type Listed = {
  id: string;
  url?: string | null;
  updatedAt?: Date | string;
  seo?: SeoFields;
  _translations?: string[];
};

/** The languages rime says a document is written in. None on a config without localization. */
const writtenIn = (doc: { _translations?: unknown } | undefined) =>
  Array.isArray(doc?._translations) ? (doc._translations as string[]) : undefined;

export const seo = definePlugin((options: SeoOptions): SeoPlugin => {
  const media = options.media ?? MEDIA_DEFAULT;
  const tracked = Object.keys(collectionsOf(options));

  /** The languages to list, in the config's order. Without localization, a single read with no locale. */
  const localesOf = (event: RequestEvent) => {
    const configured = event.locals.rime.config.getLocalesCodes();
    if (!configured.length) return [undefined];
    return configured.filter((code) => !options.locales || options.locales.includes(code));
  };

  const settings = (event: RequestEvent) =>
    event.locals.rime
      .area(SEO as AreaSlug)
      .system()
      .find({ depth: 0 }) as Promise<{ robots?: string }>;

  // ---------------------------------------------------------------- /sitemap.xml

  /**
   * The published documents of the tracked collections, `noindex` ones left out. One `<url>` per
   * document and per language it is written in, each naming the document in every one of them,
   * its own included, as its alternates.
   */
  const getSitemap = async (event: RequestEvent) => {
    const { rime } = event.locals;
    const locales = localesOf(event);

    // The addresses of each document, by collection and id
    const documents = new Map<string, Address[]>();

    for (const slug of tracked) {
      for (const locale of locales) {
        // Without `latest`, the published version only: a draft stays out
        const docs = (await rime.collection(slug as CollectionSlug).find({
          locale,
          select: ['url', 'updatedAt', 'seo.noindex', '_translations']
        })) as Listed[];

        for (const doc of docs) {
          if (!doc.url || doc.seo?.noindex) continue;
          // rime gives a document an address in every language: one it was never written in stays out
          const written = writtenIn(doc);
          if (locale && written && !written.includes(locale)) continue;
          const key = `${slug}:${doc.id}`;
          const addresses = documents.get(key) ?? [];
          addresses.push({ locale, url: doc.url, updatedAt: doc.updatedAt });
          documents.set(key, addresses);
        }
      }
    }

    const xml = renderSitemap([...documents.values()], rime.config.getDefaultLocale());
    return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
  };

  // ---------------------------------------------------------------- /robots.txt

  /** The robots.txt of the settings, then the sitemap of this host: a robots.txt speaks for its own host only. */
  const getRobots = async (event: RequestEvent) => {
    const { robots } = await settings(event);
    const body = `${(robots || ROBOTS_DEFAULT).trim()}\n\nSitemap: ${event.url.origin}/sitemap.xml\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  };

  // ---------------------------------------------------------------- rime.seo.head()

  /**
   * The SEO values of one document written out for the front's `<head>`: its title and
   * description as the document holds them, its share image as an absolute address, robots, the
   * canonical address and the same document in each language it is written in.
   */
  const head = async (
    doc: Record<string, any>,
    slug = doc._type as string | undefined
  ): Promise<SeoHeadData> => {
    // rime leaves `_type` out of a document read with `select`
    if (!slug) {
      throw new Error(
        'seo: head() cannot tell the collection of a document without `_type`. Pass its slug: head(doc, "pages").'
      );
    }
    // The request being answered: its locale, its user, its origin
    const event = getRequestEvent();
    const { rime, user } = event.locals;
    // `raw` is typed as the host's own config, which may not set `siteUrl`
    const base = (rime.config.raw as { siteUrl?: string }).siteUrl || event.url.origin;

    // The share image: a document read at depth 0 holds a reference, read here for its address
    let image: Media | undefined = firstMedia((doc.seo as SeoFields | undefined)?.image);
    if (image && isReference(image)) {
      image = (await rime
        .collection((image.relationTo ?? media) as CollectionSlug)
        .findById({ id: image.documentId as string })) as Media;
    }

    // The same document in each language it is written in: the request's own is `doc`, the others
    // are read in their newest version, a draft included, when someone is signed in, else in
    // their published one
    const configured = localesOf(event).filter((code): code is string => !!code);
    const translations: { hreflang: string; href: string | undefined }[] = [];
    if (configured.length > 1) {
      const readIn = (locale: string | undefined, select: string[]) =>
        rime
          .collection(slug as CollectionSlug)
          .findById({ id: doc.id as string, locale, select, latest: !!user }) as Promise<
          Record<string, unknown> | undefined
        >;

      // rime leaves `_translations` out of a document read with a `select` that does not name it
      const written =
        writtenIn(doc) ?? writtenIn(await readIn(event.locals.locale, ['_translations']));
      const locales = written ? configured.filter((code) => written.includes(code)) : configured;

      if (locales.length > 1) {
        for (const code of locales) {
          const translated = code === event.locals.locale ? doc : await readIn(code, ['url']);
          translations.push({ hreflang: code, href: translated?.url as string | undefined });
        }
      }
    }

    return buildHead({
      doc,
      image: mediaSrc(image, options.imageSize, base),
      locale: event.locals.locale,
      alternates: alternatesOf(translations, rime.config.getDefaultLocale())
    });
  };

  return {
    name: 'seo',
    configure: (config) => withSeoDefaults(configureSeo(config, options), options),
    routes: {
      '/sitemap.xml': { GET: getSitemap },
      '/robots.txt': { GET: getRobots }
    },
    actions: { head }
  };
});
