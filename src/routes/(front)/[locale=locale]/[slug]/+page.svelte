<script lang="ts">
  import { SeoHead } from '#lib/index.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<SeoHead head={data.head} siteName="SEO test" />

<article>
  <h1>{data.doc.attributes.title}</h1>
  {#if data.doc.attributes.summary}
    <p>{data.doc.attributes.summary}</p>
  {/if}
  {#if data.doc.content.body}
    <p>{data.doc.content.body}</p>
  {/if}
</article>
