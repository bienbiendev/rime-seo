import { string } from 'rimecms/util';
import type { SeoHeadData } from './types.js';

/**
 * The pieces of `head()` that read nothing: the document's SEO values written out for a `<head>`.
 * They decide no value: a read already gave the document its defaults (defaults.server.ts).
 */

/** What asks search engines to leave a page out of their results, and its links unfollowed. */
export const NOINDEX = 'noindex, nofollow';

/** A media document, or a reference to one. */
export type Media = { url?: string; sizes?: unknown; documentId?: string; relationTo?: string };

/** The values a document holds under `seo`, its own or their defaults. */
export type SeoFields = {
  title?: string;
  description?: string;
  image?: unknown;
  noindex?: boolean;
};

/**
 * The formats of a size stored once per format, best first: share crawlers read jpg and png
 * everywhere, webp and avif not always.
 */
const SHARE_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'avif'];

/** A relation's first item: a document at depth 1 and more, a reference at depth 0. */
export const firstMedia = (value: unknown): Media | undefined => {
  const first: unknown = Array.isArray(value) ? value[0] : undefined;
  return first && typeof first === 'object' ? first : undefined;
};

/** Whether this relation item is a bare reference, still to be read. */
export const isReference = (media: Media) => !('url' in media) && 'documentId' in media;

/**
 * The address of the size `imageSize` among a media's `sizes`, keyed as rime keys them: the name
 * as given, then camel-cased as rime stores it (`og-image` is `ogImage`), then `<name>_<format>`
 * for a size with several formats, in the order of `SHARE_FORMATS`, then whichever comes first.
 */
const sizeSrc = (sizes: Record<string, unknown>, imageSize: string) => {
  const names = [imageSize, string.toCamelCase(imageSize)];
  const formats = Object.keys(sizes).filter((key) =>
    names.some((name) => key.startsWith(`${name}_`))
  );
  const keys = [
    ...names,
    ...SHARE_FORMATS.flatMap((format) => names.map((name) => `${name}_${format}`)),
    ...formats
  ];
  return keys
    .map((key) => sizes[key])
    .find((src): src is string => typeof src === 'string' && !!src);
};

/**
 * The address of a media's file, made absolute on `base`: its size `imageSize` when it has one,
 * the uploaded file otherwise. The size is found as rime stores it, by the name as given or
 * camel-cased, and a size with several formats gives its jpg or png first; a name with its format,
 * `og_webp`, gives that format.
 *
 * ```ts
 * const sizes = { og_webp: '/uploads/medias/a-og.webp', og_jpg: '/uploads/medias/a-og.jpg' };
 * mediaSrc({ url: '/uploads/medias/a.png', sizes }, 'og', 'https://a.b');
 * // 'https://a.b/uploads/medias/a-og.jpg'
 * ```
 */
export const mediaSrc = (media: Media | undefined, imageSize: string | undefined, base: string) => {
  if (!media) return undefined;
  const sizes = media.sizes as Record<string, unknown> | undefined;
  const src = (imageSize && sizes ? sizeSrc(sizes, imageSize) : undefined) ?? media.url;
  return typeof src === 'string' && src ? new URL(src, base).href : undefined;
};

/**
 * The document's address in each language, then the default language's again as `x-default`.
 * One language, or none, has no alternates.
 */
export const alternatesOf = (
  translations: { hreflang: string; href: string | undefined }[],
  defaultLocale: string | undefined
): SeoHeadData['alternates'] => {
  const alternates = translations.filter(
    (alternate): alternate is { hreflang: string; href: string } => !!alternate.href
  );
  if (alternates.length < 2) return [];
  const fallback = alternates.find((alternate) => alternate.hreflang === defaultLocale);
  return fallback ? [...alternates, { hreflang: 'x-default', href: fallback.href }] : alternates;
};

/**
 * The `<head>` of one document: its SEO title and description as they are, the share image's
 * address worked out before, `noindex` as robots.
 */
export const buildHead = (args: {
  doc: Record<string, any>;
  image: string | undefined;
  locale: string | undefined;
  alternates: SeoHeadData['alternates'];
}): SeoHeadData => {
  const { doc, image, locale, alternates } = args;
  const fields = (doc.seo ?? {}) as SeoFields;

  return {
    title: fields.title || '',
    description: fields.description || undefined,
    image,
    url: typeof doc.url === 'string' && doc.url ? doc.url : undefined,
    robots: fields.noindex ? NOINDEX : undefined,
    locale,
    alternates
  };
};
