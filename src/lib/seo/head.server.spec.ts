import { describe, expect, test } from 'vitest';
import { alternatesOf, buildHead, firstMedia, isReference, mediaSrc } from './head.server.js';

const BASE = 'https://site.test';

describe('firstMedia', () => {
  test('the first item of a relation, a document or a reference', () => {
    const doc = { id: 'm1', url: '/uploads/medias/a.png' };
    expect(firstMedia([doc, { id: 'm2' }])).toBe(doc);
    expect(firstMedia([{ documentId: 'm1', relationTo: 'medias' }])).toEqual({
      documentId: 'm1',
      relationTo: 'medias'
    });
  });

  test('nothing for an empty relation, or no relation', () => {
    expect(firstMedia([])).toBeUndefined();
    expect(firstMedia(undefined)).toBeUndefined();
    expect(firstMedia(null)).toBeUndefined();
    expect(firstMedia('m1')).toBeUndefined();
  });
});

describe('isReference', () => {
  test('a reference at depth 0 is still to read, a document is not', () => {
    expect(isReference({ documentId: 'm1' })).toBe(true);
    expect(isReference({ url: '/uploads/medias/a.png' })).toBe(false);
    expect(isReference({ url: '/uploads/medias/a.png', documentId: 'm1' })).toBe(false);
  });
});

describe('mediaSrc', () => {
  const media = {
    url: '/uploads/medias/a.png',
    sizes: { thumbnail: '/uploads/medias/a-thumbnail-400.png', lg: '/uploads/medias/a-lg.jpg' }
  };

  test('the uploaded file, absolute on the base', () => {
    expect(mediaSrc(media, undefined, BASE)).toBe('https://site.test/uploads/medias/a.png');
  });

  test('the named size when the media has it', () => {
    expect(mediaSrc(media, 'lg', BASE)).toBe('https://site.test/uploads/medias/a-lg.jpg');
  });

  test('the uploaded file when it has no such size', () => {
    expect(mediaSrc(media, 'og', BASE)).toBe('https://site.test/uploads/medias/a.png');
    expect(mediaSrc({ url: '/b.png' }, 'lg', BASE)).toBe('https://site.test/b.png');
  });

  test('a size whose name rime camel-cased, by the name written in imageSizes', () => {
    const camelCased = { url: '/a.png', sizes: { ogImage: '/a-ogImage-1200.png' } };
    expect(mediaSrc(camelCased, 'og-image', BASE)).toBe('https://site.test/a-ogImage-1200.png');
    expect(mediaSrc(camelCased, 'ogImage', BASE)).toBe('https://site.test/a-ogImage-1200.png');
  });

  test('the name as given before the camel-cased one', () => {
    const both = { url: '/a.png', sizes: { 'og-image': '/a-given.png', ogImage: '/a-camel.png' } };
    expect(mediaSrc(both, 'og-image', BASE)).toBe('https://site.test/a-given.png');
  });

  test('a size with several formats gives its jpg, whatever order rime stored them in', () => {
    const formats = { url: '/a.png', sizes: { og_webp: '/a-og.webp', og_jpg: '/a-og.jpg' } };
    expect(mediaSrc(formats, 'og', BASE)).toBe('https://site.test/a-og.jpg');
  });

  test('a camel-cased size with several formats gives its jpg too', () => {
    const formats = {
      url: '/a.png',
      sizes: { ogImage_webp: '/a-og.webp', ogImage_jpg: '/a-og.jpg' }
    };
    expect(mediaSrc(formats, 'og-image', BASE)).toBe('https://site.test/a-og.jpg');
  });

  test('formats in order: jpg, jpeg, png, webp, avif, then the first one stored', () => {
    const pick = (sizes: Record<string, string>) => mediaSrc({ url: '/a.png', sizes }, 'og', BASE);
    expect(pick({ og_png: '/og.png', og_jpeg: '/og.jpeg' })).toBe('https://site.test/og.jpeg');
    expect(pick({ og_webp: '/og.webp', og_png: '/og.png' })).toBe('https://site.test/og.png');
    expect(pick({ og_avif: '/og.avif', og_webp: '/og.webp' })).toBe('https://site.test/og.webp');
    expect(pick({ og_heic: '/og.heic', og_avif: '/og.avif' })).toBe('https://site.test/og.avif');
    expect(pick({ og_heic: '/og.heic', og_tiff: '/og.tiff' })).toBe('https://site.test/og.heic');
  });

  test('a size named with its format gives that format', () => {
    const formats = { url: '/a.png', sizes: { og_jpg: '/a-og.jpg', og_webp: '/a-og.webp' } };
    expect(mediaSrc(formats, 'og_webp', BASE)).toBe('https://site.test/a-og.webp');
  });

  test('another size whose name starts the same is not taken for it', () => {
    const other = { url: '/a.png', sizes: { ogLarge_jpg: '/a-ogLarge.jpg', og2: '/a-og2.jpg' } };
    expect(mediaSrc(other, 'og', BASE)).toBe('https://site.test/a.png');
  });

  test('an absolute address stays as it is', () => {
    expect(mediaSrc({ url: 'https://cdn.test/a.png' }, undefined, BASE)).toBe(
      'https://cdn.test/a.png'
    );
  });

  test('nothing without a media or a url', () => {
    expect(mediaSrc(undefined, undefined, BASE)).toBeUndefined();
    expect(mediaSrc({ documentId: 'm1' }, undefined, BASE)).toBeUndefined();
  });
});

describe('alternatesOf', () => {
  test('each language, then the default one again as x-default', () => {
    expect(
      alternatesOf(
        [
          { hreflang: 'fr', href: `${BASE}/fr/a-propos` },
          { hreflang: 'en', href: `${BASE}/en/about` }
        ],
        'fr'
      )
    ).toEqual([
      { hreflang: 'fr', href: `${BASE}/fr/a-propos` },
      { hreflang: 'en', href: `${BASE}/en/about` },
      { hreflang: 'x-default', href: `${BASE}/fr/a-propos` }
    ]);
  });

  test('a language with no address is left out', () => {
    expect(
      alternatesOf(
        [
          { hreflang: 'fr', href: `${BASE}/fr/a` },
          { hreflang: 'en', href: undefined },
          { hreflang: 'de', href: `${BASE}/de/a` }
        ],
        'fr'
      ).map((alternate) => alternate.hreflang)
    ).toEqual(['fr', 'de', 'x-default']);
  });

  test('one language, or none, has no alternates', () => {
    expect(alternatesOf([{ hreflang: 'fr', href: `${BASE}/fr/a` }], 'fr')).toEqual([]);
    expect(alternatesOf([], 'fr')).toEqual([]);
    expect(
      alternatesOf(
        [
          { hreflang: 'fr', href: `${BASE}/fr/a` },
          { hreflang: 'en', href: undefined }
        ],
        'fr'
      )
    ).toEqual([]);
  });

  test('no x-default without the default language', () => {
    expect(
      alternatesOf(
        [
          { hreflang: 'en', href: `${BASE}/en/a` },
          { hreflang: 'de', href: `${BASE}/de/a` }
        ],
        'fr'
      ).map((alternate) => alternate.hreflang)
    ).toEqual(['en', 'de']);
  });
});

describe('buildHead', () => {
  const args = { image: undefined, locale: 'fr', alternates: [] };
  const doc = {
    id: 'p1',
    url: `${BASE}/fr/a-propos`,
    title: 'À propos',
    seo: { title: 'About us', description: 'Who we are' }
  };

  test('the SEO title and description as the document holds them, its url as the canonical', () => {
    expect(buildHead({ ...args, doc })).toEqual({
      title: 'About us',
      description: 'Who we are',
      image: undefined,
      url: `${BASE}/fr/a-propos`,
      robots: undefined,
      locale: 'fr',
      alternates: []
    });
  });

  test('decides no value: without an SEO title, the title is empty whatever else the document holds', () => {
    const head = buildHead({ ...args, doc: { ...doc, seo: {} } });
    expect(head.title).toBe('');
    expect(head.description).toBeUndefined();
  });

  test('noindex asks robots to stay out', () => {
    expect(buildHead({ ...args, doc: { ...doc, seo: { noindex: true } } }).robots).toBe(
      'noindex, nofollow'
    );
  });

  test('a document without `seo`, or without a url', () => {
    const head = buildHead({ ...args, doc: { id: 'p1' } });
    expect(head.title).toBe('');
    expect(head.url).toBeUndefined();
  });

  test('passes the image and the alternates through', () => {
    const alternates = [{ hreflang: 'fr', href: `${BASE}/fr/a` }];
    const head = buildHead({ ...args, doc, image: `${BASE}/a.png`, alternates });
    expect(head.image).toBe(`${BASE}/a.png`);
    expect(head.alternates).toBe(alternates);
  });
});
