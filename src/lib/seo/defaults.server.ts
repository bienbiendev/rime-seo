import type { RequestEvent } from '@sveltejs/kit';
import type { AreaSlug } from 'rimecms/types';
import { object } from 'rimecms/util';
import { collectionsOf, textOf } from './defaults.js';
import { SEO } from './fields.js';
import type { SeoDefaults, SeoOptions } from './types.js';

/**
 * The defaults of the SEO values, given to the document as it is read: `doc.seo.title`,
 * `doc.seo.description` and `doc.seo.image` hold the value to use, typed by an editor or not.
 * Nothing is stored: a default follows the field it comes from.
 *
 * - title: the collection's `title` field, else the title rime gives the document.
 * - description: the collection's `description` field.
 * - image: the collection's `image` field, else its `isThumbnail()` relation, else the default
 *   share image of the settings.
 */

/** What rime hands a `beforeRead` hook, as far as this one reads it. */
type ReadArgs = {
  doc: Record<string, unknown>;
  config: { asThumbnail?: string | null };
  event: RequestEvent;
  context: { params: { select?: string[]; depth?: number; ownValuesOnly?: boolean } };
};

/** A relation's items: documents at depth 1 and more, `{ relationTo, documentId }` refs at depth 0. */
const itemsOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    : [];

/** A relation item as the value of another field: a document as it is, a ref without its own row's keys. */
const asOwnItem = (item: Record<string, unknown>) =>
  'documentId' in item && !('url' in item)
    ? { relationTo: item.relationTo, documentId: item.documentId }
    : item;

const settingsImages = new WeakMap<RequestEvent, Map<number, Promise<unknown>>>();

/**
 * The default share image of the settings, as a relation value: documents when the read asked
 * for a depth, refs otherwise. Read once per request, however many documents ask.
 */
const settingsImage = (event: RequestEvent, depth: number) => {
  const level = depth > 0 ? 1 : 0;
  const reads = settingsImages.get(event) ?? new Map<number, Promise<unknown>>();
  settingsImages.set(event, reads);
  const read =
    reads.get(level) ??
    event.locals.rime
      .area(SEO as AreaSlug)
      .system()
      .find({ depth: level })
      .then((settings) => (settings as { image?: unknown }).image);
  reads.set(level, read);
  return read;
};

/**
 * The `beforeRead` hook of one tracked collection: each empty SEO value takes its default.
 *
 * Two reads are left as they are, so a default never reaches a save:
 * - a read that asks for the document's own values, `ownValuesOnly`, as a duplicate does;
 * - a read made by the panel, whose form shows what the editor typed.
 *
 * A read with `select` gets the defaults of the SEO values it selected, `seo` or `seo.title`,
 * from the fields it selected.
 */
export const fillDefaults = (defaults: SeoDefaults) =>
  async function seoDefaults<A extends ReadArgs>(args: A): Promise<A> {
    const { doc, config, event, context } = args;
    const { select, depth = 0, ownValuesOnly } = context.params;
    if (ownValuesOnly || event.locals.rime.routes.isPanel) return args;

    const hasSelect = Array.isArray(select) && select.length > 0;
    const asked = (key: string) =>
      !hasSelect || select.includes(SEO) || select.includes(`${SEO}.${key}`);
    const at = (path: string | null | undefined) =>
      path ? object.getValueAtPath<unknown>(path, doc) : undefined;

    const own = (doc[SEO] ?? {}) as Record<string, unknown>;
    const filled: Record<string, unknown> = {};

    if (asked('title') && !textOf(own.title)) {
      filled.title = textOf(at(defaults.title)) || textOf(doc.title);
    }
    if (asked('description') && !textOf(own.description)) {
      filled.description = textOf(at(defaults.description));
    }
    if (asked('image') && !itemsOf(own.image).length) {
      // The settings are read only when the document's own fields give no image
      const image =
        itemsOf(at(defaults.image))[0] ??
        itemsOf(at(config.asThumbnail))[0] ??
        itemsOf(await settingsImage(event, depth))[0];
      filled.image = image ? [asOwnItem(image)] : undefined;
    }

    // A default that is empty too leaves the value as the document has it
    const values = Object.fromEntries(Object.entries(filled).filter(([, value]) => value));
    if (!Object.keys(values).length) return args;
    return { ...args, doc: { ...doc, [SEO]: { ...own, ...values } } };
  };

/** A collection of the config, with the hooks its author and the other plugins gave it. */
type Hooked = { slug: string; $hooks?: { beforeRead?: unknown[] } };

const isSeoDefaults = (hook: unknown) => typeof hook === 'function' && hook.name === 'seoDefaults';

/**
 * The config with the defaults hook on each tracked collection, after the hooks it already has.
 * A collection that has it is left as it is.
 */
export const withSeoDefaults = <C>(config: C, options: SeoOptions): C => {
  const tracked = collectionsOf(options);
  const current = config as C & { collections?: Hooked[] };

  return {
    ...current,
    collections: (current.collections ?? []).map((collection) => {
      const hooks = collection.$hooks?.beforeRead ?? [];
      if (!Object.hasOwn(tracked, collection.slug) || hooks.some(isSeoDefaults)) return collection;
      return {
        ...collection,
        $hooks: {
          ...collection.$hooks,
          beforeRead: [...hooks, fillDefaults(tracked[collection.slug])]
        }
      };
    })
  };
};
