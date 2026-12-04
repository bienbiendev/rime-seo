<script lang="ts">
  import type { SeoHeadData } from './types.js';

  /**
   * The `<head>` of a page: what `head()` worked out, and the site's name after the title.
   *
   * ```svelte
   * <SeoHead head={data.head} siteName="My site" />
   * ```
   */
  type Props = { head: SeoHeadData; siteName?: string };
  const { head, siteName }: Props = $props();

  const title = $derived(
    siteName && head.title && head.title !== siteName
      ? `${head.title} — ${siteName}`
      : head.title || siteName || ''
  );
</script>

<svelte:head>
  <title>{title}</title>
  {#if head.description}
    <meta name="description" content={head.description} />
  {/if}
  {#if head.robots}
    <meta name="robots" content={head.robots} />
  {/if}
  {#if head.url}
    <link rel="canonical" href={head.url} />
    <meta property="og:url" content={head.url} />
  {/if}
  {#each head.alternates as alternate (alternate.hreflang)}
    <link rel="alternate" hreflang={alternate.hreflang} href={alternate.href} />
  {/each}
  <meta property="og:type" content="website" />
  <meta property="og:title" content={head.title || siteName || ''} />
  {#if siteName}
    <meta property="og:site_name" content={siteName} />
  {/if}
  {#if head.description}
    <meta property="og:description" content={head.description} />
  {/if}
  {#if head.locale}
    <meta property="og:locale" content={head.locale} />
  {/if}
  {#if head.image}
    <meta property="og:image" content={head.image} />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
</svelte:head>
