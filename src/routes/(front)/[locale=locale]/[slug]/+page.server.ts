import { error, type ServerLoadEvent } from '@sveltejs/kit';

/** A page by its address, and its `<head>` from the SEO plugin. Staff read the newest version. */
export const load = async (event: ServerLoadEvent) => {
  const { rime, user, locale } = event.locals;
  const url = event.url.href.split('?')[0];

  const [doc] = await rime.collection('pages').find({
    query: { where: { url: { equals: url } } },
    locale,
    depth: 1,
    latest: !!user
  });
  if (!doc) error(404, 'Not found');

  const head = await rime.seo.head(doc);
  return { doc, head };
};
