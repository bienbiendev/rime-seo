import { describe, expect, test } from 'vitest';
import { fillDefaults, withSeoDefaults } from './defaults.server.js';
import type { SeoDefaults } from './types.js';

/**
 * The defaults hook against a fake read: the document rime built, the collection's config, the
 * request and the read's own arguments. The settings area is a stub that counts its reads.
 */

type Doc = Record<string, unknown>;

type Setup = {
  defaults?: SeoDefaults;
  /** The read's arguments, as the hook finds them at `context.params`. */
  params?: { select?: string[]; depth?: number; ownValuesOnly?: boolean };
  /** The path of the collection's `isThumbnail()` relation. */
  asThumbnail?: string | null;
  isPanel?: boolean;
  /** The default share image of the settings, as a read at this depth gives it. */
  settingsImage?: (depth: number) => unknown;
};

/** A request, with the depths its settings reads asked for. */
const fakeEvent = (setup: Setup = {}) => {
  const settingsReads: number[] = [];
  const event = {
    locals: {
      rime: {
        routes: { isPanel: !!setup.isPanel },
        area: () => ({
          system: () => ({
            find: ({ depth }: { depth: number }) => {
              settingsReads.push(depth);
              return Promise.resolve({ image: setup.settingsImage?.(depth) });
            }
          })
        })
      }
    }
  };
  return { event: event as never, settingsReads };
};

/** The document as the hook leaves it, and the settings reads it made. */
const read = async (doc: Doc, setup: Setup = {}) => {
  const { event, settingsReads } = fakeEvent(setup);
  const args = {
    doc,
    config: { asThumbnail: setup.asThumbnail ?? null },
    event,
    context: { params: setup.params ?? {} }
  };
  const result = await fillDefaults(setup.defaults ?? {})(args);
  return {
    doc: result.doc,
    seo: result.doc.seo as Doc | undefined,
    settingsReads,
    same: result === args
  };
};

const richText = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }]
});

const media = { id: 'm1', url: '/uploads/medias/a.png' };
const ref = (documentId: string) => ({ id: `row-${documentId}`, relationTo: 'medias', documentId });

describe('the title', () => {
  const doc = {
    id: 'p1',
    title: 'À propos',
    attributes: { hero: { title: richText('Rethink it') } }
  };

  test('a title typed by the editor stays', async () => {
    const { seo } = await read({ ...doc, seo: { title: 'About us' } });
    expect(seo?.title).toBe('About us');
  });

  test('empty, it takes the collection’s `title` field, as text', async () => {
    const { seo } = await read(
      { ...doc, seo: {} },
      { defaults: { title: 'attributes.hero.title' } }
    );
    expect(seo?.title).toBe('Rethink it');
  });

  test('with no such field, or that field empty, the title rime gives the document', async () => {
    const defaults = { title: 'attributes.hero.missing' };
    expect((await read({ ...doc, seo: {} })).seo?.title).toBe('À propos');
    expect((await read({ ...doc, seo: {} }, { defaults })).seo?.title).toBe('À propos');
  });

  test('a title of spaces only counts as empty', async () => {
    const { seo } = await read({ ...doc, seo: { title: '   ' } });
    expect(seo?.title).toBe('À propos');
  });

  test('a document without `seo` gets it', async () => {
    const { seo } = await read(doc);
    expect(seo).toEqual({ title: 'À propos' });
  });
});

describe('the description', () => {
  const doc = { id: 'p1', attributes: { summary: richText('Who we are.') } };
  const defaults = { description: 'attributes.summary' };

  test('a description typed by the editor stays', async () => {
    const { seo } = await read({ ...doc, seo: { description: 'Typed' } }, { defaults });
    expect(seo?.description).toBe('Typed');
  });

  test('empty, it takes the collection’s `description` field, as text', async () => {
    const { seo } = await read({ ...doc, seo: { description: '' } }, { defaults });
    expect(seo?.description).toBe('Who we are.');
  });

  test('with no such field, it stays as the document has it', async () => {
    const { seo, same } = await read({ ...doc, seo: { description: '' } });
    expect(seo).toEqual({ description: '' });
    expect(same).toBe(true);
  });
});

describe('the share image', () => {
  const doc = {
    id: 'p1',
    attributes: { cover: [{ ...media, id: 'cover' }], thumb: [{ ...media, id: 'thumb' }] }
  };
  const settingsImage = () => [{ ...media, id: 'settings' }];
  const all = {
    defaults: { image: 'attributes.cover' },
    asThumbnail: 'attributes.thumb',
    settingsImage
  };
  const idOf = (seo: Doc | undefined) => (seo?.image as { id: string }[] | undefined)?.[0]?.id;

  test('the document’s own image stays, and the settings are not read', async () => {
    const { seo, settingsReads } = await read(
      { ...doc, seo: { image: [{ ...media, id: 'own' }] } },
      all
    );
    expect(idOf(seo)).toBe('own');
    expect(settingsReads).toEqual([]);
  });

  test('empty, it takes the collection’s `image` field first', async () => {
    const { seo, settingsReads } = await read({ ...doc, seo: { image: [] } }, all);
    expect(idOf(seo)).toBe('cover');
    expect(settingsReads).toEqual([]);
  });

  test('then the collection’s `isThumbnail()` relation', async () => {
    const { seo } = await read({ ...doc, seo: {} }, { ...all, defaults: {} });
    expect(idOf(seo)).toBe('thumb');
  });

  test('then the default share image of the settings', async () => {
    const { seo } = await read({ id: 'p1', seo: {} }, all);
    expect(idOf(seo)).toBe('settings');
  });

  test('with none anywhere, the document gets no image', async () => {
    const { seo } = await read(
      { id: 'p1', seo: { title: 'About us' } },
      { ...all, settingsImage: () => [] }
    );
    expect(seo).toEqual({ title: 'About us' });
  });

  test('only the first item of a relation with several', async () => {
    const several = {
      id: 'p1',
      attributes: {
        cover: [
          { ...media, id: 'a' },
          { ...media, id: 'b' }
        ]
      }
    };
    const { seo } = await read(several, all);
    expect(seo?.image).toEqual([{ ...media, id: 'a' }]);
  });

  test('a reference is taken without the keys of its own row', async () => {
    const { seo } = await read({ id: 'p1', attributes: { cover: [ref('m1')] } }, all);
    expect(seo?.image).toEqual([{ relationTo: 'medias', documentId: 'm1' }]);
  });

  test('the settings are read at the depth of the read: documents with a depth, references without', async () => {
    const depths = async (depth: number | undefined) =>
      (await read({ id: 'p1' }, { settingsImage, params: { depth } })).settingsReads;
    expect(await depths(undefined)).toEqual([0]);
    expect(await depths(0)).toEqual([0]);
    expect(await depths(1)).toEqual([1]);
    expect(await depths(3)).toEqual([1]);
  });

  test('the settings are read once for all the documents of a request', async () => {
    const { event, settingsReads } = fakeEvent({ settingsImage });
    const hook = fillDefaults({});
    const args = (id: string) => ({
      doc: { id },
      config: { asThumbnail: null },
      event,
      context: { params: { depth: 1 } }
    });
    const results = await Promise.all(['p1', 'p2', 'p3'].map((id) => hook(args(id))));

    expect(results.map((result) => idOf((result.doc as Doc).seo as Doc))).toEqual([
      'settings',
      'settings',
      'settings'
    ]);
    expect(settingsReads).toEqual([1]);
  });
});

describe('the reads left as they are', () => {
  const doc = { id: 'p1', title: 'À propos', attributes: { summary: 'Who we are.' }, seo: {} };
  const setup = {
    defaults: { description: 'attributes.summary' },
    settingsImage: () => [media]
  };

  test('a read that asks for the document’s own values, as a duplicate does', async () => {
    const { same, settingsReads } = await read(doc, { ...setup, params: { ownValuesOnly: true } });
    expect(same).toBe(true);
    expect(settingsReads).toEqual([]);
  });

  test('a read made by the panel: its form shows what the editor typed', async () => {
    const { same, settingsReads } = await read(doc, { ...setup, isPanel: true });
    expect(same).toBe(true);
    expect(settingsReads).toEqual([]);
  });

  test('a read with `select` that names no SEO value', async () => {
    const select = ['url', 'updatedAt', 'seo.noindex'];
    const { same, settingsReads } = await read(doc, { ...setup, params: { select } });
    expect(same).toBe(true);
    expect(settingsReads).toEqual([]);
  });
});

describe('a read with `select`', () => {
  const doc = { id: 'p1', title: 'À propos', attributes: { summary: 'Who we are.' }, seo: {} };
  const setup = {
    defaults: { description: 'attributes.summary' },
    settingsImage: () => [media]
  };

  test('gets the defaults of the SEO values it names only', async () => {
    const { seo, settingsReads } = await read(doc, { ...setup, params: { select: ['seo.title'] } });
    expect(seo).toEqual({ title: 'À propos' });
    expect(settingsReads).toEqual([]);
  });

  test('gets them all when it names `seo`', async () => {
    const { seo } = await read(doc, { ...setup, params: { select: ['seo', 'attributes'] } });
    expect(seo).toEqual({ title: 'À propos', description: 'Who we are.', image: [media] });
  });
});

test('the other values and the document handed in are left alone', async () => {
  const doc = { id: 'p1', title: 'À propos', seo: { noindex: true } };
  const result = await read(doc);

  expect(result.seo).toEqual({ noindex: true, title: 'À propos' });
  expect(doc.seo).toEqual({ noindex: true });
});

describe('withSeoDefaults', () => {
  const author = () => Promise.resolve();
  const configOf = () => ({
    collections: [
      { slug: 'pages', $hooks: { beforeRead: [author], beforeUpdate: [author] } },
      { slug: 'posts' },
      { slug: 'medias' }
    ]
  });
  const readHooks = (config: ReturnType<typeof configOf>, slug: string) =>
    (
      config.collections.find((collection) => collection.slug === slug) as {
        $hooks?: { beforeRead?: { name: string }[]; beforeUpdate?: unknown[] };
      }
    ).$hooks;

  test('each tracked collection gets the hook, after the ones it has; the others are untouched', () => {
    const config = configOf();
    const result = withSeoDefaults(config, { collections: { pages: {}, posts: {} } });

    expect(readHooks(result, 'pages')?.beforeRead?.map((hook) => hook.name)).toEqual([
      'author',
      'seoDefaults'
    ]);
    expect(readHooks(result, 'pages')?.beforeUpdate).toEqual([author]);
    expect(readHooks(result, 'posts')?.beforeRead?.map((hook) => hook.name)).toEqual([
      'seoDefaults'
    ]);
    expect(result.collections[2]).toBe(config.collections[2]);
  });

  test('runs twice without adding the hook twice', () => {
    const options = { collections: ['pages'] };
    const result = withSeoDefaults(withSeoDefaults(configOf(), options), options);
    expect(readHooks(result, 'pages')?.beforeRead).toHaveLength(2);
  });
});
