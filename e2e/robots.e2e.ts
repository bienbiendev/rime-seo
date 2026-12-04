import { expect, test } from '@playwright/test';
import { E2E_PORT, E2E_URL, ROBOTS_DEFAULT, STAFF_STATE } from './env.ts';

test.describe('/robots.txt', () => {
  // The settings back to their default text, whatever a test left
  test.afterAll(async ({ playwright }) => {
    const staff = await playwright.request.newContext({
      baseURL: E2E_URL,
      storageState: STAFF_STATE,
      extraHTTPHeaders: { origin: E2E_URL }
    });
    await staff.patch('/api/seo', { data: { robots: ROBOTS_DEFAULT } });
    await staff.dispose();
  });

  test('answers the default text, then the sitemap of the host', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    expect(await response.text()).toBe(`${ROBOTS_DEFAULT}\n\nSitemap: ${E2E_URL}/sitemap.xml\n`);
  });

  test('answers the text edited in the SEO settings, the Sitemap line still last', async ({
    playwright,
    request
  }) => {
    const staff = await playwright.request.newContext({
      baseURL: E2E_URL,
      storageState: STAFF_STATE,
      extraHTTPHeaders: { origin: E2E_URL }
    });
    const edited = 'User-agent: *\nDisallow: /private\n\nUser-agent: BadBot\nDisallow: /';
    const patch = await staff.patch('/api/seo', { data: { robots: `${edited}\n\n` } });
    expect(patch.status()).toBe(200);
    await staff.dispose();

    expect(await (await request.get('/robots.txt')).text()).toBe(
      `${edited}\n\nSitemap: ${E2E_URL}/sitemap.xml\n`
    );
  });

  test('names the sitemap on the host the request came to', async ({ request }) => {
    // The same server under another name: a robots.txt speaks for its own host only
    const host = `127.0.0.1:${E2E_PORT}`;
    const response = await request.get('/robots.txt', { headers: { host } });
    const body = await response.text();

    expect(body.trimEnd().split('\n').at(-1)).toBe(`Sitemap: http://${host}/sitemap.xml`);
  });
});
