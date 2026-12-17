import { group, relation, tab, tabs, text, type FieldBuilder } from 'rimecms/fields';
import { describe, expect, test } from 'vitest';
import { configureSeo, fieldAt, ROBOTS_DEFAULT, withSeoFields } from './fields.js';
import { labelsFor } from './labels.js';

/**
 * A field as the specs read it: the builders' `type` and `name`, and what they look at in its plain
 * `field` and in `get`. A field has only some of these: the assertions say which.
 */
type AnyField = {
  type: string;
  name: string;
  field: { tabs: AnyTab[]; labels: unknown; defaults: unknown; live?: boolean };
  get: Settings;
};

/** The settings `get` answers, of a field or of a tab. */
type Settings = {
  label: string;
  fields: AnyField[];
  localized: boolean;
  relationTo: string;
  defaultValue: unknown;
  live: boolean;
};

/** A tab of `tabs()`. */
type AnyTab = { name: string; get: Settings };

/** A config once `configureSeo` ran, as the specs read it. */
type Configured = {
  collections: { slug: string; fields: AnyField[] }[];
  areas: { slug: string; icon: unknown; panel: { group?: string }; fields: AnyField[] }[];
  icons: Record<string, unknown>;
};

const pages = () => ({
  slug: 'pages',
  fields: [
    tabs(tab('attributes').fields(text('title')), tab('content').fields(text('body'))),
    text('after')
  ]
});
const posts = () => ({ slug: 'posts', fields: [text('title'), text('body')] });
const medias = () => ({ slug: 'medias', fields: [text('alt')] });

const configOf = (extra: Record<string, unknown> = {}) => ({
  collections: [pages(), posts(), medias()],
  areas: [{ slug: 'settings' }],
  icons: { pages: 'PagesIcon' },
  panel: { language: 'en' },
  ...extra
});

const fieldNames = (fields: AnyField[]) => fields.map((field) => field.name || field.type);

describe('withSeoFields', () => {
  const en = labelsFor('en');

  test('fields opening on tabs get an SEO tab, last, the rest left as they are', () => {
    const collection = pages();
    const result = withSeoFields(collection, 'medias', en);
    const [first, ...rest] = result.fields as unknown as AnyField[];

    expect(first.type).toBe('tabs');
    expect(first.field.tabs.map((tab: { name: string }) => tab.name)).toEqual([
      'attributes',
      'content',
      'seo'
    ]);
    expect(rest).toEqual(collection.fields.slice(1));

    const seoTab = first.field.tabs.at(-1)!;
    expect(seoTab.get.label).toBe('SEO');
    expect(fieldNames(seoTab.get.fields)).toEqual([
      'title',
      'description',
      'image',
      'noindex',
      'component'
    ]);
  });

  test('the tabs the author wrote keep their own tabs', () => {
    const collection = pages();
    withSeoFields(collection, 'medias', en);
    const [first] = collection.fields as unknown as AnyField[];
    expect(first.field.tabs.map((tab: { name: string }) => tab.name)).toEqual([
      'attributes',
      'content'
    ]);
  });

  test('plain fields get an SEO group, at the end', () => {
    const collection = posts();
    const result = withSeoFields(collection, 'medias', en);
    const fields = result.fields as unknown as AnyField[];

    expect(fieldNames(fields)).toEqual(['title', 'body', 'seo']);
    const group = fields.at(-1)!;
    expect(group.type).toBe('group');
    expect(group.get.label).toBe('SEO');
    expect(fieldNames(group.get.fields)).toEqual([
      'title',
      'description',
      'image',
      'noindex',
      'component'
    ]);
    // The author's collection is not changed
    expect(fieldNames(collection.fields as unknown as AnyField[])).toEqual(['title', 'body']);
  });

  test('the texts are localized, the image a relation to the media collection', () => {
    const result = withSeoFields(posts(), 'images', en);
    const [title, description, image, noindex] = (result.fields.at(-1) as unknown as AnyField).get
      .fields;

    expect(title.get.localized).toBe(true);
    expect(description.get.localized).toBe(true);
    expect(image.type).toBe('relation');
    expect(image.get.relationTo).toBe('images');
    expect(noindex.type).toBe('toggle');
    expect(noindex.get.localized).toBe(false);
  });

  test('the tab, the group and every field in them stay out of the live-edit panel', () => {
    const seoTab = (
      withSeoFields(pages(), 'medias', en).fields[0] as unknown as AnyField
    ).field.tabs.at(-1)!;
    const seoGroup = withSeoFields(posts(), 'medias', en).fields.at(-1) as unknown as AnyField;

    expect(seoTab.get.live).toBe(false);
    expect(seoGroup.field.live).toBe(false);
    for (const fields of [seoTab.get.fields, seoGroup.get.fields]) {
      expect(fields.map((field) => field.field.live)).toEqual([false, false, false, false, false]);
    }
  });

  test('the search result preview carries its texts', () => {
    const fr = labelsFor('fr');
    const result = withSeoFields(posts(), 'medias', fr);
    const preview = (result.fields.at(-1) as unknown as AnyField).get.fields.at(-1)!;
    expect(preview.type).toBe('component');
    expect(preview.field.labels).toBe(fr.serp);
  });

  test('the search result preview carries the collection’s defaults, none when it has none', () => {
    const previewOf = (collection: { fields: FieldBuilder[] }) =>
      (collection.fields.at(-1) as unknown as AnyField).get.fields.at(-1)!;
    const defaults = { description: 'body' };

    expect(previewOf(withSeoFields(posts(), 'medias', en, defaults)).field.defaults).toBe(defaults);
    expect(previewOf(withSeoFields(posts(), 'medias', en)).field.defaults).toEqual({});
  });

  test('a collection that has them already is left as it is', () => {
    const once = withSeoFields(pages(), 'medias', en);
    expect(withSeoFields(once, 'medias', en)).toBe(once);
    const group = withSeoFields(posts(), 'medias', en);
    expect(withSeoFields(group, 'medias', en)).toBe(group);
  });
});

describe('configureSeo', () => {
  test('only the tracked collections get the fields', () => {
    const config = configOf();
    const result = configureSeo(config, { collections: ['pages', 'posts'] });

    expect(result.collections[0]).not.toBe(config.collections[0]);
    expect(result.collections[1]).not.toBe(config.collections[1]);
    // Untracked: the very same object
    expect(result.collections[2]).toBe(config.collections[2]);
  });

  test('a collection left out of `collections` is untouched', () => {
    const config = configOf();
    const result = configureSeo(config, { collections: ['posts'] });
    expect(result.collections[0]).toBe(config.collections[0]);
    expect(result.collections[2]).toBe(config.collections[2]);
  });

  test('adds the settings area after the others, and its icon to the panel map', () => {
    const result = configureSeo(configOf(), { collections: ['pages'] }) as unknown as Configured;

    expect(result.areas.map((area: { slug: string }) => area.slug)).toEqual(['settings', 'seo']);
    expect(result.icons.pages).toBe('PagesIcon');
    expect(result.icons.seo).toBeTypeOf('function');
    expect(result.areas[1].icon).toBe(result.icons.seo);
  });

  test('the settings area: a default share image, robots.txt with its default text, the site hidden', () => {
    const result = configureSeo(configOf(), {
      collections: ['pages'],
      group: 'site'
    }) as unknown as Configured;
    const area = result.areas.at(-1)!;

    expect(area.slug).toBe('seo');
    expect(area.panel.group).toBe('site');
    // rime adds its own fields after the area's
    expect(fieldNames(area.fields).slice(0, 3)).toEqual(['image', 'robots', 'noindex']);
    const [image, robots, noindex] = area.fields;
    expect(image.get.relationTo).toBe('medias');
    expect(robots.get.defaultValue).toBe(ROBOTS_DEFAULT);
    expect(noindex.type).toBe('toggle');
    expect(noindex.get.label).toBe('Hide the site from search engines');
  });

  test('`media` names the upload collection of every image field', () => {
    const result = configureSeo(configOf(), {
      collections: ['posts'],
      media: 'images'
    }) as unknown as Configured;
    const [, , image] = result.collections[1].fields.at(-1)!.get.fields;
    expect(image.get.relationTo).toBe('images');
    const settingsImage = result.areas
      .at(-1)!
      .fields.find((field: AnyField) => field.name === 'image')!;
    expect(settingsImage.get.relationTo).toBe('images');
  });

  test('English labels by default, French when the panel is in French', () => {
    const labelOf = (config: ReturnType<typeof configOf>) => {
      const result = configureSeo(config, { collections: ['posts'] }) as unknown as Configured;
      return result.collections[1].fields.at(-1)!.get.fields[0].get.label;
    };
    expect(labelOf(configOf())).toBe('Title');
    expect(labelOf(configOf({ panel: undefined }))).toBe('Title');
    expect(labelOf(configOf({ panel: { language: 'fr' } }))).toBe('Titre');
  });

  test('collections written with their defaults are tracked the same', () => {
    const config = configOf();
    const result = configureSeo(config, {
      collections: { pages: { title: 'attributes.title' }, posts: { description: 'body' } }
    }) as unknown as Configured;

    expect(fieldNames(result.collections[1].fields)).toEqual(['title', 'body', 'seo']);
    expect(result.collections[0]).not.toBe(config.collections[0]);
    expect(result.collections[2]).toBe(config.collections[2]);
  });

  test('a tracked collection the config does not have stops it', () => {
    expect(() => configureSeo(configOf(), { collections: ['pages', 'postz'] })).toThrow(
      'seo: "postz" is not a collection of this config.'
    );
    expect(() => configureSeo(configOf(), { collections: { postz: {} } })).toThrow(
      'seo: "postz" is not a collection of this config.'
    );
  });

  test('a default that names no field stops it', () => {
    const collections = { pages: { description: 'attributes.sumary' } };
    expect(() => configureSeo(configOf(), { collections })).toThrow(
      'seo: pages has no field at "attributes.sumary", given as its description default.'
    );
  });

  test('a default on a field its value cannot be read from stops it', () => {
    expect(() => configureSeo(configOf(), { collections: { posts: { image: 'body' } } })).toThrow(
      'seo: the image default of posts, "body", is a text field. It takes one of: relation.'
    );
  });

  test('an image default is a relation to an upload collection', () => {
    const covered = (to: string) => ({
      slug: 'covered',
      fields: [text('title'), relation('cover').to(to as never)]
    });
    const configWith = (to: string) =>
      configOf({ collections: [covered(to), posts(), { ...medias(), upload: true }] });
    const collections = { covered: { image: 'cover' } };

    expect(() => configureSeo(configWith('medias'), { collections })).not.toThrow();
    expect(() => configureSeo(configWith('posts'), { collections })).toThrow(
      'seo: the image default of covered, "cover", relates to posts, which is not an upload collection.'
    );
  });

  test('a default the plugin does not have stops it', () => {
    const collections = { posts: { thumbnail: 'body' } } as Record<string, object>;
    expect(() => configureSeo(configOf(), { collections })).toThrow(
      'seo: "thumbnail" is not a default of posts. The defaults are title, description and image.'
    );
  });

  test('runs twice without adding anything twice', () => {
    const options = { collections: ['pages', 'posts'] };
    const once = configureSeo(configOf(), options) as unknown as Configured;
    const twice = configureSeo(once, options);

    expect(twice.areas.map((area: { slug: string }) => area.slug)).toEqual(['settings', 'seo']);
    expect(twice.collections[0]).toBe(once.collections[0]);
    expect(twice.collections[1]).toBe(once.collections[1]);
  });
});

describe('fieldAt', () => {
  const fields = [
    tabs(
      tab('attributes').fields(
        text('title'),
        group('hero').fields(text('title'), relation('cover'))
      ),
      tab('content').fields(text('body'))
    ),
    text('after')
  ];

  test('a field at the root, in a tab, in a group of a tab', () => {
    expect(fieldAt(fields, 'after')?.name).toBe('after');
    expect(fieldAt(fields, 'attributes.title')?.type).toBe('text');
    expect(fieldAt(fields, 'attributes.hero.cover')?.type).toBe('relation');
  });

  test('nothing for a path that names no field, stops at a tab, or goes through a plain field', () => {
    expect(fieldAt(fields, 'missing')).toBeUndefined();
    expect(fieldAt(fields, 'attributes.hero.missing')).toBeUndefined();
    expect(fieldAt(fields, 'attributes')).toBeUndefined();
    expect(fieldAt(fields, 'after.title')).toBeUndefined();
  });
});
