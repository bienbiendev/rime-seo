import { expect, test, type Page } from '@playwright/test';
import { E2E_URL, SITE_NAME } from './env.ts';
import { seeded } from './seed.ts';

/** A `<meta>` of the head by `name` or `property`, read off its `content`. */
const meta = (page: Page, key: string) =>
  page.locator(`head meta[name="${key}"], head meta[property="${key}"]`);

/** The `<link rel="alternate">` of the head, by hreflang. */
const alternatesOf = async (page: Page) =>
  Object.fromEntries(
    await page
      .locator('head link[rel="alternate"]')
      .evaluateAll((links) =>
        links.map(
          (link) => [link.getAttribute('hreflang') ?? '', link.getAttribute('href')] as const
        )
      )
  );

test.describe('the head of a page', () => {
  test('a page in tabs: its SEO title and description, canonical, og tags', async ({ page }) => {
    const { pages } = seeded();
    await page.goto(pages.about.fr);

    await expect(page).toHaveTitle(`À propos de nous — ${SITE_NAME}`);
    await expect(meta(page, 'description')).toHaveAttribute(
      'content',
      'Qui nous sommes, en quelques mots.'
    );
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      pages.about.fr
    );
    await expect(meta(page, 'og:url')).toHaveAttribute('content', pages.about.fr);
    await expect(meta(page, 'og:title')).toHaveAttribute('content', 'À propos de nous');
    await expect(meta(page, 'og:site_name')).toHaveAttribute('content', SITE_NAME);
    await expect(meta(page, 'og:locale')).toHaveAttribute('content', 'fr');
    await expect(meta(page, 'robots')).toHaveCount(0);
  });

  test('names the page in each language, and the default one as x-default', async ({ page }) => {
    const { pages } = seeded();
    const expected = { fr: pages.about.fr, en: pages.about.en, 'x-default': pages.about.fr };

    await page.goto(pages.about.fr);
    expect(await alternatesOf(page)).toEqual(expected);

    await page.goto(pages.about.en);
    await expect(page).toHaveTitle(`About us — ${SITE_NAME}`);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      pages.about.en
    );
    await expect(meta(page, 'og:locale')).toHaveAttribute('content', 'en');
    expect(await alternatesOf(page)).toEqual(expected);
  });

  test('a page without a share image takes the one of the SEO settings', async ({ page }) => {
    const { pages, medias } = seeded();
    await page.goto(pages.about.fr);

    await expect(meta(page, 'og:image')).toHaveAttribute(
      'content',
      new URL(medias.fallback.url, E2E_URL).href
    );
    await expect(meta(page, 'twitter:card')).toHaveAttribute('content', 'summary_large_image');
  });

  test('a page with its own share image shows that one', async ({ page }) => {
    const { pages, medias } = seeded();
    await page.goto(pages.shared.fr);

    await expect(meta(page, 'og:image')).toHaveAttribute(
      'content',
      new URL(medias.own.url, E2E_URL).href
    );
    // No SEO title: the page's own
    await expect(page).toHaveTitle(`Partagée — ${SITE_NAME}`);
  });

  test('a noindex page asks robots to stay out', async ({ page }) => {
    const { pages } = seeded();
    await page.goto(pages.hidden.fr);

    await expect(meta(page, 'robots')).toHaveAttribute('content', 'noindex, nofollow');
  });

  test('a draft is not out for visitors', async ({ request }) => {
    const { pages } = seeded();
    expect((await request.get(pages.draft.fr)).status()).toBe(404);
  });

  test('a post, SEO fields in a group: its title, its SEO description', async ({ page }) => {
    const { posts } = seeded();
    await page.goto(posts.first.fr);

    await expect(page).toHaveTitle(`Premier billet — ${SITE_NAME}`);
    await expect(meta(page, 'description')).toHaveAttribute(
      'content',
      'Le premier billet du site.'
    );
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      posts.first.fr
    );
    // Written in French only, yet listed in English: rime gives every document an address in
    // every language, written or not. A known limit of rime, expected here as it is today.
    expect(await alternatesOf(page)).toEqual({
      fr: posts.first.fr,
      en: posts.first.en,
      'x-default': posts.first.fr
    });
  });
});
