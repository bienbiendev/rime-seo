/**
 * Where a collection's empty SEO values are taken from: the path of one of its own fields for
 * each, `attributes.summary`.
 */
export type SeoDefaults = {
  /** A text, rich text or date field. Without it, the title rime gives the document. */
  title?: string;
  /** A text or rich text field, read as plain text. */
  description?: string;
  /** A relation to an upload collection. Without it, the collection's `isThumbnail()` relation. */
  image?: string;
};

/** What `seo()` takes. Both halves of the plugin read the same options. */
export type SeoOptions = {
  /**
   * The collections that get the SEO fields and are listed in the sitemap. They need a `$url`.
   * Their slugs, or each slug with the fields its empty SEO values are taken from:
   *
   * ```ts
   * collections: ['pages', 'posts']
   * collections: { pages: { description: 'attributes.summary' }, posts: {} }
   * ```
   */
  collections: string[] | Record<string, SeoDefaults>;
  /** The upload collection the share images come from. `'medias'` by default. */
  media?: string;
  /**
   * The image size used for the share image, by its name in the media collection's
   * `upload.imageSizes`. A size with several formats gives its jpg or png first. The uploaded file
   * itself by default, or when the media has no such size.
   */
  imageSize?: string;
  /** The languages listed in the sitemap and the alternates. By default, every language of the config. */
  locales?: string[];
  /** The panel navigation group the SEO settings sit in. */
  group?: string;
};

/** What `head()` answers and `<SeoHead>` draws. */
export type SeoHeadData = {
  title: string;
  description?: string;
  /** The share image, an absolute address. */
  image?: string;
  /** The canonical address. */
  url?: string;
  /** `noindex, nofollow` when the document asks to stay out of search results. */
  robots?: string;
  locale?: string;
  /** The same document in each language, then `x-default`. Empty with a single language. */
  alternates: { hreflang: string; href: string }[];
};

/** The actions the plugin adds at `event.locals.rime.seo`. */
export type SeoActions = {
  /**
   * `doc.seo` written out for a `<head>`: the share image as an absolute address, `noindex` as a
   * robots value, the canonical address and the document's address in each language. It decides no
   * value: a read already gave the document its defaults. `slug` is the document's collection,
   * read from `doc._type` by default: name it for a document read with `select`, which has no
   * `_type`.
   */
  head: (doc: Record<string, any>, slug?: string) => Promise<SeoHeadData>;
};
