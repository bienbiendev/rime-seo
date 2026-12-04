import { describe, expect, test } from 'vitest';
import { escapeXml, renderSitemap, renderUrl, type Address } from './sitemap.server.js';

const fr: Address = { locale: 'fr', url: 'https://site.test/fr/a-propos' };
const en: Address = { locale: 'en', url: 'https://site.test/en/about' };
const de: Address = { locale: 'de', url: 'https://site.test/de/uber-uns' };

describe('renderSitemap', () => {
  test('an empty urlset, in the sitemap and xhtml namespaces', () => {
    expect(renderSitemap([], 'fr')).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        '</urlset>'
      ].join('\n')
    );
  });

  test('one <url> per document and per language', () => {
    const xml = renderSitemap(
      [[fr, en], [{ locale: 'fr', url: 'https://site.test/fr/contact' }]],
      'fr'
    );
    expect(xml.match(/<url>/g)).toHaveLength(3);
    expect(xml.match(/<loc>.*<\/loc>/g)).toEqual([
      '<loc>https://site.test/fr/a-propos</loc>',
      '<loc>https://site.test/en/about</loc>',
      '<loc>https://site.test/fr/contact</loc>'
    ]);
  });
});

describe('renderUrl', () => {
  test('a document in one language has no alternates', () => {
    expect(renderUrl(fr, [fr], 'fr')).toBe(
      ['\t<url>', '\t\t<loc>https://site.test/fr/a-propos</loc>', '\t</url>'].join('\n')
    );
  });

  test('without localization, no alternates either', () => {
    const address: Address = { locale: undefined, url: 'https://site.test/about' };
    expect(renderUrl(address, [address], undefined)).not.toContain('xhtml:link');
  });

  test('a document in several languages names each, then the default one as x-default', () => {
    const xml = renderUrl(en, [fr, en, de], 'fr');
    expect(xml.match(/<xhtml:link .*\/>/g)).toEqual([
      '<xhtml:link rel="alternate" hreflang="fr" href="https://site.test/fr/a-propos" />',
      '<xhtml:link rel="alternate" hreflang="en" href="https://site.test/en/about" />',
      '<xhtml:link rel="alternate" hreflang="de" href="https://site.test/de/uber-uns" />',
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://site.test/fr/a-propos" />'
    ]);
  });

  test('no x-default when the default language is not among them', () => {
    const xml = renderUrl(en, [en, de], 'fr');
    expect(xml).toContain('hreflang="en"');
    expect(xml).not.toContain('x-default');
  });

  test('lastmod is the ISO date of the last change, from a Date or a string', () => {
    const date = new Date('2026-05-04T03:02:01.000Z');
    expect(renderUrl({ ...fr, updatedAt: date }, [fr], 'fr')).toContain(
      '<lastmod>2026-05-04T03:02:01.000Z</lastmod>'
    );
    expect(renderUrl({ ...fr, updatedAt: date.toISOString() }, [fr], 'fr')).toContain(
      '<lastmod>2026-05-04T03:02:01.000Z</lastmod>'
    );
    expect(renderUrl(fr, [fr], 'fr')).not.toContain('<lastmod>');
  });

  test('escapes the address in <loc> and in the alternates', () => {
    const odd: Address = { locale: 'fr', url: "https://site.test/fr/?a=1&b='2'" };
    const xml = renderUrl(odd, [odd, en], 'fr');
    expect(xml).toContain('<loc>https://site.test/fr/?a=1&amp;b=&apos;2&apos;</loc>');
    expect(xml).toContain('href="https://site.test/fr/?a=1&amp;b=&apos;2&apos;"');
    expect(xml).not.toMatch(/&(?!amp;|apos;)/);
  });
});

describe('escapeXml', () => {
  test('the five reserved characters, & first', () => {
    expect(escapeXml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;'
    );
    expect(escapeXml('&amp;')).toBe('&amp;amp;');
    expect(escapeXml('plain')).toBe('plain');
  });
});
