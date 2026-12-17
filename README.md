# @rimecms/seo

SEO plugin for [rime](https://github.com/bienbiendev/rime): SEO fields on your documents, a
sitemap, a `robots.txt`, and a ready-made `<head>`.

## Install

```sh
pnpm add @rimecms/seo
```

Its peer dependencies (`rimecms` 1.8.0 or later, `svelte`, `@sveltejs/kit`, `@lucide/svelte`) are
already in a rime app.

## Setup

```ts
// src/+rime/rime.config.server.ts
import { rime } from '$rime/config';
import { seo } from '@rimecms/seo';

export default rime({
  // ...
  collections: [Pages, Posts, Medias],
  plugins: [seo({ collections: ['pages', 'posts'] })]
});
```

Each collection you list needs a `$url`. With the dev server running, rime picks the change up and
generates the migration for the new fields. Otherwise, run `rime generate`.

## What you get

- **Four fields on each document** of the listed collections: `seo.title`, `seo.description`,
  `seo.image` and `seo.noindex`, with a live preview of the search result. They sit in an SEO tab
  when the collection's fields start with `tabs()`, in an SEO group otherwise. The title and
  description are localized.
- **Defaults** for the values an editor leaves empty, already on the document you read.
- **An SEO settings area**: the default share image, the text of `robots.txt`, and a switch that
  hides the whole site from search engines.
- **`/sitemap.xml` and `/robots.txt`**.

## Options

| Option        | Default       | What it does                                                                                        |
| ------------- | ------------- | --------------------------------------------------------------------------------------------------- |
| `collections` | required      | The collections that get the SEO fields and are listed in the sitemap, with or without defaults.    |
| `media`       | `'medias'`    | The upload collection the share images are picked from.                                             |
| `imageSize`   | original file | The image size used for the share image, by its name in `upload.imageSizes`, such as `'lg'`.        |
| `locales`     | all           | The languages listed in the sitemap and in `hreflang`. Use it to leave out a language not yet live. |
| `group`       | none          | The panel navigation group of the SEO settings.                                                     |

A size with several formats gives its jpg or png first. A media without that size gives its
original file.

## Defaults

An SEO value an editor left empty takes a default, and the document you read already holds it:
`doc.seo.title` is the title to use, typed or not.

| Value             | Its default, in this order                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `seo.title`       | The field you name, then the title rime gives the document (`isTitle()`).                         |
| `seo.description` | The field you name.                                                                               |
| `seo.image`       | The field you name, then the collection's `isThumbnail()` relation, then the default share image. |

Name the fields per collection, by their path:

```ts
seo({
  collections: {
    pages: {
      title: 'attributes.hero.title',
      description: 'attributes.summary',
      image: 'attributes.cover'
    },
    posts: {}
  }
});
```

- A `title` or `description` field is a text, a textarea or a rich text, read as plain text. A
  `title` can also be a slug, an email or a date. An `image` field is a relation to an upload
  collection. A path that names no field stops the config with an error.
- A default is not stored: it follows the field it comes from. In the panel, the form shows what
  the editor typed and the preview shows the default.
- A read with `select` gets the defaults of the SEO values it selects, from the fields it selects.
- A read with `ownValuesOnly` gets no default: only what was typed.
- A client that reads a document through the API and sends it back whole stores the defaults it
  was given.

## Use it on the front

The SEO values are plain fields on the document, each one the value to use:

```ts
doc.seo.title;
doc.seo.description;
doc.seo.image; // a relation: an array, with the media in it when the document is read at depth 1
doc.seo.noindex;
```

That is what you need to write your own `<head>`. One thing to handle yourself: a media's `url`
starts at the site's root (`/uploads/…`), and a share image needs the origin in front.

### Ready-made `<head>`

`rime.seo.head(doc)` writes these values out for a `<head>`, and `<SeoHead>` renders it. It
decides no value: it formats what the document holds.

```ts
// +page.server.ts
import { error, type ServerLoadEvent } from '@sveltejs/kit';

export const load = async (event: ServerLoadEvent) => {
  const { rime, locale } = event.locals;

  const [doc] = await rime.collection('pages').find({
    query: { where: { url: { equals: event.url.href.split('?')[0] } } },
    locale,
    depth: 1
  });
  if (!doc) error(404, 'Not found');

  return { doc, head: await rime.seo.head(doc) };
};
```

```svelte
<!-- +page.svelte -->
<script lang="ts">
  import { SeoHead } from '@rimecms/seo';

  let { data } = $props();
</script>

<SeoHead head={data.head} siteName="My site" />
```

What `head(doc)` returns:

| Field         | Value                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| `title`       | `seo.title`.                                                            |
| `description` | `seo.description`.                                                      |
| `image`       | `seo.image`, as an absolute URL, in the size of `imageSize`.            |
| `url`         | The document's URL, used as the canonical.                              |
| `robots`      | `noindex, nofollow` when `seo.noindex` is on.                           |
| `alternates`  | The document's URL in each language it is written in, plus `x-default`. |
| `locale`      | The language of the request.                                            |

`<SeoHead>` renders `<title>` (followed by ` — siteName`), the description, robots, canonical,
`hreflang` and Open Graph tags, and `twitter:card` when there is an image.

Three things to know:

- Image URLs are made absolute with the config's `siteUrl`, or the request's origin without one.
- Give `head()` the document as you read it. A document read with `select` holds only what you
  selected, and `head()` reads its `seo` values, its `url` and its `_translations`. It also does
  not say which collection it is from. Pass it: `rime.seo.head(doc, 'pages')`.
- rime gives a document a URL in every language, written or not. The alternates name only the
  languages of `doc._translations`: the ones the document has been saved in. A document read
  without `_translations` costs `head()` one more read to get them.

## Sitemap and robots.txt

- `/sitemap.xml` lists the published documents of the listed collections. Drafts and `noindex`
  documents are left out. Each language a document is written in (`doc._translations`) has its
  own `<url>`, with its `hreflang` alternates. A language it was never saved in is left out.
- `/robots.txt` is the text of the SEO settings (`User-agent: *` / `Allow: /` by default),
  followed by a `Sitemap:` line for the current host.
- If your site has a `static/robots.txt`, delete it: it would be served instead.

## Hide the whole site

Turn on "Hide the site from search engines" in the SEO settings while the site is not live yet:

- Every response outside the panel and the API carries `X-Robots-Tag: noindex, nofollow`,
  whatever its `<head>` says. Pages that no listed collection makes, such as the home page, get it
  too.
- `/sitemap.xml` lists no page.
- `robots.txt` stays as written. A crawler has to fetch a page to read its noindex, and a
  `Disallow: /` would stop it.
- Uploaded files get no header: rime serves them before the plugins run.
- `doc.seo.noindex` and the `robots` of `head(doc)` still say what the document itself asks.

## Develop

`src/lib` is the package. The rest is a rime app to try it in: its config is in `src/+rime`, its
pages in `src/routes/(front)`.

```sh
cp .env.example .env     # then set BETTER_AUTH_SECRET
pnpm install
pnpm dev                 # the test app
pnpm check               # svelte-check
pnpm lint                # prettier and eslint
pnpm vitest run          # unit specs
pnpm test:e2e            # e2e
pnpm build               # the package, in dist/
```

- The e2e suite runs its own server on port 5182 with its own database
  (`storage/sqlite/seo-e2e.sqlite`), so it never touches the dev one.
