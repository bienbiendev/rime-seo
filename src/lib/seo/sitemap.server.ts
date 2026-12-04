/**
 * The XML of `/sitemap.xml`, from the addresses the server half gathered. No reads here: what to
 * list is decided before, this only writes it out.
 */

/** A document's address in one locale; `locale` is undefined without localization. */
export type Address = { locale: string | undefined; url: string; updatedAt?: Date | string };

/**
 * The sitemap of these documents, each one given as its addresses, one per language. Each address
 * of a document in several languages names every one of them, its own included, as its
 * alternates, then the default language's address as `x-default`.
 *
 * ```ts
 * renderSitemap([[{ locale: 'fr', url: 'https://a.b/fr/x' }, { locale: 'en', url: 'https://a.b/en/x' }]], 'fr');
 * ```
 */
export const renderSitemap = (documents: Address[][], defaultLocale: string | undefined) => {
  const urls = documents.flatMap((addresses) =>
    addresses.map((address) => renderUrl(address, addresses, defaultLocale))
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>'
  ].join('\n');
};

/** One `<url>`: the address, when it last changed, and the document in each of its languages. */
export const renderUrl = (
  address: Address,
  addresses: Address[],
  defaultLocale: string | undefined
) => {
  const lines = [`\t\t<loc>${escapeXml(address.url)}</loc>`];

  if (address.updatedAt) {
    lines.push(`\t\t<lastmod>${new Date(address.updatedAt).toISOString()}</lastmod>`);
  }

  // A single language has no alternates
  const localized = addresses.filter((alternate) => alternate.locale);
  if (localized.length > 1) {
    for (const alternate of localized) {
      lines.push(alternateLink(alternate.locale!, alternate.url));
    }
    const fallback = localized.find((alternate) => alternate.locale === defaultLocale);
    if (fallback) lines.push(alternateLink('x-default', fallback.url));
  }

  return ['\t<url>', ...lines, '\t</url>'].join('\n');
};

const alternateLink = (hreflang: string, url: string) =>
  `\t\t<xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(url)}" />`;

/** The five characters XML reserves, as entities. */
export const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
