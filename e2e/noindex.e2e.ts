import { expect, test, type PlaywrightWorkerArgs } from '@playwright/test';
import { E2E_URL, ROBOTS_DEFAULT, STAFF_STATE } from './env.ts';
import { seeded } from './seed.ts';

/** Hides the site in the SEO settings, or shows it again, as the staff user. */
const hideSite = async (playwright: PlaywrightWorkerArgs['playwright'], noindex: boolean) => {
  const staff = await playwright.request.newContext({
    baseURL: E2E_URL,
    storageState: STAFF_STATE,
    extraHTTPHeaders: { origin: E2E_URL }
  });
  const patch = await staff.patch('/api/seo', { data: { noindex } });
  expect(patch.status()).toBe(200);
  await staff.dispose();
};

test.describe('the site hidden in the SEO settings', () => {
  // The site shown again, whatever a test left
  test.afterAll(({ playwright }) => hideSite(playwright, false));

  test('shown, a page asks nothing of search engines', async ({ request }) => {
    const { pages } = seeded();
    const response = await request.get(pages.about.fr);
    expect(response.status()).toBe(200);
    expect(response.headers()['x-robots-tag']).toBeUndefined();
  });

  test('hidden, every page asks search engines to stay out, one no document makes included', async ({
    playwright,
    request
  }) => {
    const { pages, posts } = seeded();
    await hideSite(playwright, true);

    for (const path of [pages.about.fr, pages.about.en, posts.first.fr, '/']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()['x-robots-tag'], path).toBe('noindex, nofollow');
    }
    // The API is no page
    expect((await request.get('/api/pages')).headers()['x-robots-tag']).toBeUndefined();
  });

  test('hidden, the sitemap lists no page and the robots.txt stays as written', async ({
    playwright,
    request
  }) => {
    await hideSite(playwright, true);

    const xml = await (await request.get('/sitemap.xml')).text();
    expect(xml).toContain('<urlset');
    expect(xml).not.toContain('<url>');
    expect(await (await request.get('/robots.txt')).text()).toBe(
      `${ROBOTS_DEFAULT}\n\nSitemap: ${E2E_URL}/sitemap.xml\n`
    );
  });

  test('shown again, the pages and the sitemap come back', async ({ playwright, request }) => {
    const { pages } = seeded();
    await hideSite(playwright, false);

    expect((await request.get(pages.about.fr)).headers()['x-robots-tag']).toBeUndefined();
    expect(await (await request.get('/sitemap.xml')).text()).toContain(
      `<loc>${pages.about.fr}</loc>`
    );
  });
});
