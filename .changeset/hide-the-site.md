---
'@rimecms/seo': minor
---

Added: a "Hide the site from search engines" switch in the SEO settings, for a site not yet live. While it is on, every response outside the panel and the API carries `X-Robots-Tag: noindex, nofollow`, pages made from no document included, and `/sitemap.xml` lists no page. `robots.txt` stays as written, so crawlers can still fetch the pages and read the noindex. The new field needs a migration, which rime generates.
