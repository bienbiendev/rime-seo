import { expect, test } from '@playwright/test';
import { ROBOTS_DEFAULT, STAFF_STATE } from './env.ts';
import { seeded } from './seed.ts';

test.describe('the panel', () => {
  test.use({ storageState: STAFF_STATE });

  test('a collection in tabs gets an SEO tab, its preview follows the typing', async ({ page }) => {
    const { pages } = seeded();
    await page.goto(`/panel/pages/${pages.about.id}`);

    const tab = page.getByRole('tab', { name: 'SEO' });
    await expect(tab).toBeVisible();
    await tab.click();

    const serp = page.getByTestId('seo-serp');
    await expect(serp).toBeVisible();
    await expect(serp.locator('.serp__title')).toHaveText('À propos de nous');
    await expect(serp.locator('.serp__host')).toHaveText(new URL(pages.about.fr).host);
    await expect(serp.locator('.serp__path')).toContainText('fr › a-propos');

    const title = page.locator('[name="seo.title"]');
    await title.fill('Un tout autre titre');
    await expect(serp.locator('.serp__title')).toHaveText('Un tout autre titre');
    await expect(serp.locator('.serp__counts')).toContainText('Title 19 / 60');

    // Empty, the page's own title
    await title.fill('');
    await expect(serp.locator('.serp__title')).toHaveText('À propos');

    await page.locator('[name="seo.description"]').fill('Une description tapée à l’instant.');
    await expect(serp.locator('.serp__description')).toHaveText(
      'Une description tapée à l’instant.'
    );
  });

  test('a collection with plain fields gets an SEO group, its preview follows the typing', async ({
    page
  }) => {
    const { posts } = seeded();
    await page.goto(`/panel/posts/${posts.first.id}`);

    const group = page.locator('.rz-group-field__trigger', { hasText: 'SEO' });
    await expect(group).toBeVisible();
    await group.click();

    const serp = page.getByTestId('seo-serp');
    await expect(serp).toBeVisible();
    // No SEO title: the post's own
    await expect(serp.locator('.serp__title')).toHaveText('Premier billet');
    await expect(serp.locator('.serp__description')).toHaveText('Le premier billet du site.');

    await page.locator('[name="seo.title"]').fill('Un billet renommé');
    await expect(serp.locator('.serp__title')).toHaveText('Un billet renommé');
  });

  test('the SEO settings area: default share image, robots.txt, the site hidden', async ({
    page
  }) => {
    await page.goto('/panel/seo');

    await expect(page.locator('[name="robots"]')).toHaveValue(ROBOTS_DEFAULT);
    await expect(page.getByText('Default share image', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Hide the site from search engines', { exact: true })
    ).toBeVisible();
  });
});
