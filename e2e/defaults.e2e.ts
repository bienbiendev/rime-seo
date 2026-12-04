import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { E2E_URL, SITE_NAME, STAFF_STATE } from './env.ts';
import { seeded } from './seed.ts';

/** The SEO values of a document as the API reads them, in French. */
type Seo = { title?: string; description?: string; image?: unknown[]; noindex?: boolean };

const seoOf = async (request: APIRequestContext, slug: string, id: string, query = '') => {
  const response = await request.get(`/api/${slug}/${id}?locale=fr${query}`);
  expect(response.ok()).toBe(true);
  const { doc } = (await response.json()) as { doc: { seo?: Seo } };
  return doc.seo;
};

/** Opens the SEO group of a post's form, which the panel may have left open. */
const openSeo = async (page: Page) => {
  const trigger = page.locator('.rz-group-field__trigger', { hasText: 'SEO' });
  await expect(trigger).toBeVisible();
  if (!(await page.locator('[name="seo.title"]').isVisible())) await trigger.click();
};

/** A `<meta>` of the head by `name` or `property`. */
const meta = (page: Page, key: string) =>
  page.locator(`head meta[name="${key}"], head meta[property="${key}"]`);

test.describe('the defaults of the SEO values', () => {
  test('a read gives a document with no SEO value typed the values to use', async ({ request }) => {
    const { pages, medias } = seeded();
    const seo = await seoOf(request, 'pages', pages.defaulted.id);

    // The title rime gives the page, the field `description` names, the image of the settings
    expect(seo?.title).toBe('Par défaut');
    expect(seo?.description).toBe('Le résumé sert de description.');
    expect(seo?.image).toEqual([{ relationTo: 'medias', documentId: medias.fallback.id }]);
  });

  test('a read with a depth gives the default image as the media itself', async ({ request }) => {
    const { pages, medias } = seeded();
    const seo = await seoOf(request, 'pages', pages.defaulted.id, '&depth=1');
    expect(seo?.image).toEqual([expect.objectContaining({ id: medias.fallback.id })]);
  });

  test('a value typed by an editor stays', async ({ request }) => {
    const { pages, medias } = seeded();
    const about = await seoOf(request, 'pages', pages.about.id);
    expect(about?.title).toBe('À propos de nous');
    expect(about?.description).toBe('Qui nous sommes, en quelques mots.');

    const shared = await seoOf(request, 'pages', pages.shared.id);
    expect(shared?.image).toEqual([expect.objectContaining({ documentId: medias.own.id })]);
  });

  test('the head of the page is written from them', async ({ page }) => {
    const { pages, medias } = seeded();
    await page.goto(pages.defaulted.fr);

    await expect(page).toHaveTitle(`Par défaut — ${SITE_NAME}`);
    await expect(meta(page, 'description')).toHaveAttribute(
      'content',
      'Le résumé sert de description.'
    );
    await expect(meta(page, 'og:image')).toHaveAttribute(
      'content',
      new URL(medias.fallback.url, E2E_URL).href
    );
  });

  test.describe('in the panel', () => {
    test.use({ storageState: STAFF_STATE });

    test('the form shows what the editor typed, the preview the defaults, and a save stores none of them', async ({
      page,
      request
    }) => {
      const { posts } = seeded();
      await page.goto(`/panel/posts/${posts.defaulted.id}`);
      await openSeo(page);

      // Nothing typed: the fields are empty, the preview shows what the site gets
      const title = page.locator('[name="seo.title"]');
      await expect(title).toHaveValue('');
      await expect(page.locator('[name="seo.description"]')).toHaveValue('');
      const serp = page.getByTestId('seo-serp');
      await expect(serp.locator('.serp__title')).toHaveText('Billet par défaut');
      await expect(serp.locator('.serp__description')).toHaveText(
        'Le corps du billet sert de description.'
      );

      // The preview follows the field the default comes from
      await page.locator('[name="body"]').fill('Un corps réécrit.');
      await expect(serp.locator('.serp__description')).toHaveText('Un corps réécrit.');

      // A save that sends the SEO values: the title typed, the description still empty
      await title.fill('Un titre tapé');
      const saved = page.waitForResponse(
        (response) => response.request().method() === 'POST' && response.ok()
      );
      await page.locator('button[type="submit"]').click();
      await saved;

      const seo = await seoOf(request, 'posts', posts.defaulted.id);
      expect(seo?.title).toBe('Un titre tapé');
      expect(seo?.description).toBe('Un corps réécrit.');

      // Not stored: the description still follows the body
      await page.reload();
      await openSeo(page);
      await expect(page.locator('[name="seo.title"]')).toHaveValue('Un titre tapé');
      await expect(page.locator('[name="seo.description"]')).toHaveValue('');
    });
  });
});
