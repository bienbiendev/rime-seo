import { error, type ServerLoadEvent } from '@sveltejs/kit';

/** A post by its address, and its `<head>` from the SEO plugin. */
export const load = async (event: ServerLoadEvent) => {
  const { rime, locale } = event.locals;
  const url = event.url.href.split('?')[0];

  const [doc] = await rime.collection('posts').find({
    query: { where: { url: { equals: url } } },
    locale,
    depth: 1
  });
  if (!doc) error(404, 'Not found');

  const head = await rime.seo.head(doc);
  return { doc, head };
};
