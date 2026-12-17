import type { RequestEvent } from '@sveltejs/kit';
import type { AreaSlug } from 'rimecms/types';
import { SEO } from './fields.js';

/** The values of the SEO settings area, as far as the plugin reads them. */
export type SeoSettings = {
  /** The default share image: documents at depth 1, `{ relationTo, documentId }` refs at depth 0. */
  image?: unknown;
  robots?: string | null;
  /** The whole site hidden from search engines. */
  noindex?: boolean | null;
};

const reads = new WeakMap<RequestEvent, Map<number, Promise<SeoSettings>>>();

/**
 * The SEO settings, read once per request at each depth, however many parts of the plugin ask:
 * the defaults of a page's documents, the route, the handler. A read with a depth gives the
 * default share image as the media itself, one without as a reference.
 */
export const settingsOf = (event: RequestEvent, depth = 0): Promise<SeoSettings> => {
  const level = depth > 0 ? 1 : 0;
  const byLevel = reads.get(event) ?? new Map<number, Promise<SeoSettings>>();
  reads.set(event, byLevel);
  const read =
    byLevel.get(level) ??
    event.locals.rime
      .area(SEO as AreaSlug)
      .system()
      .find({ depth: level });
  byLevel.set(level, read);
  return read;
};
