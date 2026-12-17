import Search from '@lucide/svelte/icons/search';
import { Area } from 'rimecms/config';
import {
  component,
  group,
  relation,
  tab,
  text,
  textarea,
  toggle,
  type FieldBuilder,
  type tabs
} from 'rimecms/fields';
import { collectionsOf } from './defaults.js';
import { labelsFor, type SeoLabels } from './labels.js';
import SerpPreview from './SerpPreview.svelte';
import type { SeoDefaults, SeoOptions } from './types.js';

/**
 * What the plugin adds to a config, the same on both sides: the panel draws these fields, the
 * server stores them. Both halves of the plugin call `configureSeo` with the same options.
 *
 * `Area` comes from `rimecms/config` rather than `$rime/config`: `$rime/config` is the host app's
 * own config module, a name its Vite plugin and its generated types give inside that app, so an
 * installed package cannot count on it. `rimecms/config` is a plain package export, and its `Area`
 * is the very module `$rime/config` re-exports on either side.
 */

/** The slug of the settings area, and the name the document fields sit under. */
export const SEO = 'seo';

export const ROBOTS_DEFAULT = 'User-agent: *\nAllow: /';

/** The default upload collection of the share images. */
export const MEDIA_DEFAULT = 'medias';

/**
 * The search result preview, with its texts and the collection's defaults: `config` is the
 * builder, the component reads them there.
 */
const serpPreview = (labels: SeoLabels['serp'], defaults: SeoDefaults) => {
  const preview = component(SerpPreview);
  Object.assign(preview.field, { labels, defaults });
  return preview;
};

/**
 * The fields of one document, under `seo`: in a tab of their own, or in a group. None of them
 * shows in the live-edit panel: they change nothing a visitor sees on the page.
 */
const documentFields = (media: string, labels: SeoLabels, defaults: SeoDefaults) =>
  [
    text('title').label(labels.document.title).hint(labels.document.titleHint).localized(),
    textarea('description')
      .label(labels.document.description)
      .hint(labels.document.descriptionHint)
      .localized(),
    relation('image')
      .to(media as never)
      .label(labels.document.image)
      .hint(labels.document.imageHint),
    toggle('noindex').label(labels.document.noindex).hint(labels.document.noindexHint),
    serpPreview(labels.serp, defaults)
  ].map((field) => field.live(false));

/**
 * The site-wide settings: the share image by default, the robots.txt, and the switch that hides
 * the whole site from search engines.
 */
export const settingsArea = (media: string, labels: SeoLabels, panelGroup?: string) =>
  Area.create(SEO, {
    label: labels.settings.label,
    icon: Search,
    panel: {
      description: labels.settings.description,
      ...(panelGroup ? { group: panelGroup } : {})
    },
    fields: [
      relation('image')
        .to(media as never)
        .label(labels.settings.image)
        .hint(labels.settings.imageHint),
      textarea('robots')
        .label(labels.settings.robots)
        .defaultValue(ROBOTS_DEFAULT)
        .hint(labels.settings.robotsHint),
      toggle('noindex').label(labels.settings.noindex).hint(labels.settings.noindexHint)
    ]
  });

/**
 * The builder `tabs()` answers. rime declares its class, with `field.tabs` and `clone()`, but does
 * not export it.
 */
type TabsBuilder = ReturnType<typeof tabs>;

/** Whether this field is `tabs()`. */
const isTabs = (field: FieldBuilder | undefined): field is TabsBuilder => field?.type === 'tabs';

/**
 * Adds the SEO fields to a collection: a tab when its fields open on `tabs()`, else a group at the
 * end. The values sit under `seo` either way. A collection that already has them is left as it is.
 *
 * `TabsBuilder` has no `add()`: the tabs are cloned, and the tab pushed onto the clone, so the
 * collection the author wrote keeps its own.
 */
export const withSeoFields = <C extends { fields: FieldBuilder[] }>(
  collection: C,
  media: string,
  labels: SeoLabels,
  defaults: SeoDefaults = {}
): C => {
  const [first, ...rest] = collection.fields;

  if (isTabs(first)) {
    if (first.field.tabs.some((existing) => existing.name === SEO)) return collection;
    const clone = first.clone();
    clone.field.tabs.push(
      tab(SEO)
        .label(labels.document.tab)
        .live(false)
        .fields(...documentFields(media, labels, defaults))
    );
    return { ...collection, fields: [clone, ...rest] };
  }

  if (collection.fields.some((field) => field.name === SEO)) return collection;
  const seo = group(SEO)
    .label(labels.document.tab)
    .live(false)
    .fields(...documentFields(media, labels, defaults));
  return { ...collection, fields: [...collection.fields, seo] };
};

/** The field types a default can be read from, for each SEO value. */
const DEFAULT_TYPES: Record<keyof SeoDefaults, string[]> = {
  title: ['text', 'textarea', 'richText', 'slug', 'email', 'date'],
  description: ['text', 'textarea', 'richText'],
  image: ['relation']
};

/**
 * The field at a path a config alone can name, through groups and tabs:
 *
 * ```ts
 * fieldAt([tabs(tab('attributes').fields(group('hero').fields(text('title'))))], 'attributes.hero.title');
 * ```
 */
export const fieldAt = (fields: FieldBuilder[], path: string): FieldBuilder | undefined => {
  const [name, ...rest] = path.split('.');
  const below = rest.join('.');

  for (const field of fields) {
    if (isTabs(field)) {
      const inTab = field.field.tabs.find((tab) => tab.name === name);
      if (inTab) return below ? fieldAt(inTab.get.fields, below) : undefined;
    } else if (field.name === name) {
      if (!below) return field;
      const inner = (field.field as { fields?: FieldBuilder[] }).fields;
      return field.type === 'group' && inner ? fieldAt(inner, below) : undefined;
    }
  }
  return undefined;
};

/**
 * Stops the config on a default that cannot work: a collection the config does not have, a path
 * that names no field, a field the value cannot be read from.
 */
const checkDefaults = (
  tracked: Record<string, SeoDefaults>,
  collections: { slug: string; fields: FieldBuilder[]; upload?: unknown }[]
) => {
  for (const [slug, defaults] of Object.entries(tracked)) {
    const collection = collections.find((candidate) => candidate.slug === slug);
    if (!collection) throw new Error(`seo: "${slug}" is not a collection of this config.`);

    for (const [key, path] of Object.entries(defaults)) {
      if (!path) continue;
      if (!Object.hasOwn(DEFAULT_TYPES, key)) {
        throw new Error(
          `seo: "${key}" is not a default of ${slug}. The defaults are title, description and image.`
        );
      }
      const types = DEFAULT_TYPES[key as keyof SeoDefaults];
      const field = fieldAt(collection.fields, path);
      if (!field) {
        throw new Error(`seo: ${slug} has no field at "${path}", given as its ${key} default.`);
      }
      if (!types.includes(field.type)) {
        throw new Error(
          `seo: the ${key} default of ${slug}, "${path}", is a ${field.type} field. It takes one of: ${types.join(', ')}.`
        );
      }
      // An image is a file: a relation to documents with no upload has no address to share
      const relationTo = (field.field as { relationTo?: string }).relationTo;
      if (key === 'image' && !collections.find((one) => one.slug === relationTo)?.upload) {
        throw new Error(
          `seo: the image default of ${slug}, "${path}", relates to ${relationTo}, which is not an upload collection.`
        );
      }
    }
  }
};

/**
 * The fields of each tracked collection, the settings area and its icon. `configure` runs after
 * the panel built its icon map from the areas it knew, so the area brings its own. A tracked
 * collection the config does not have, or a default that names no field, stops it.
 *
 * Reads `panel.language`, which rime fills in before the plugins run, for the labels.
 */
export const configureSeo = <C>(config: C, options: SeoOptions): C => {
  const media = options.media ?? MEDIA_DEFAULT;
  const current = config as C & SeoPart;
  const labels = labelsFor(current.panel?.language);
  const areas = current.areas ?? [];
  const collections = current.collections ?? [];
  const tracked = collectionsOf(options);
  checkDefaults(tracked, collections);

  return {
    ...current,
    collections: collections.map((collection) =>
      Object.hasOwn(tracked, collection.slug)
        ? withSeoFields(collection, media, labels, tracked[collection.slug])
        : collection
    ),
    areas: areas.some((area) => area.slug === SEO)
      ? areas
      : [...areas, settingsArea(media, labels, options.group)],
    icons: { ...current.icons, [SEO]: Search }
  };
};

/**
 * What `configureSeo` touches in a config, on either side. Not rime's `Config`: its slugs are the
 * host app's own, and it has no `icons`.
 */
type SeoPart = {
  collections?: { slug: string; fields: FieldBuilder[]; upload?: unknown }[];
  areas?: { slug: string }[];
  icons?: Record<string, unknown>;
  panel?: { language?: unknown };
};
