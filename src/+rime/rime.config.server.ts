import { seo } from '#lib/index.js';
import { Collection, rime } from '$rime/config';
import { adapterSqlite } from 'rimecms/adapter-sqlite';
import { tab, tabs, text, textarea } from 'rimecms/fields';

/**
 * The test app: the plugin as a site would install it, through `#lib/index.js`.
 *
 * - `pages` opens on `tabs()`: the plugin adds an SEO tab. It has drafts.
 * - `posts` has plain fields: the plugin adds an SEO group at the end.
 * - Both give their empty SEO description a default: the summary of a page, the body of a post.
 * - `medias` is the upload collection of the share images, and is not tracked.
 */

const Pages = Collection.create('pages', {
  label: { singular: 'Page', plural: 'Pages' },
  access: { read: () => true },
  versions: { draft: true },
  $url: ({ path, locale }) => `/${locale}/${path.join('/')}`,
  fields: [
    tabs(
      tab('attributes')
        .label('Attributes')
        .fields(text('title').isTitle().required().localized(), textarea('summary').localized()),
      tab('content').label('Content').fields(textarea('body').localized())
    )
  ]
});

const Posts = Collection.create('posts', {
  label: { singular: 'Post', plural: 'Posts' },
  access: { read: () => true },
  $url: ({ slug, locale }) => `/${locale}/posts/${slug}`,
  fields: [text('title').isTitle().required().localized(), textarea('body').localized()]
});

const Medias = Collection.create('medias', {
  label: { singular: 'Media', plural: 'Medias' },
  access: { read: () => true },
  upload: true,
  fields: [text('alt')]
});

export default rime({
  // The e2e suite runs on a database of its own: SEO_E2E is set by playwright.config.ts
  $adapter: adapterSqlite(process.env.SEO_E2E ? 'seo-e2e.sqlite' : 'seo.sqlite'),
  collections: [Pages, Posts, Medias],
  localization: {
    locales: [
      { code: 'fr', label: 'Français' },
      { code: 'en', label: 'English' }
    ],
    default: 'fr'
  },
  plugins: [
    seo({
      // An empty SEO description takes the page's summary, or the post's body
      collections: { pages: { description: 'attributes.summary' }, posts: { description: 'body' } },
      media: 'medias'
    })
  ]
});
