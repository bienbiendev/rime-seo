<script lang="ts">
  import { SeoHead } from '#lib/index.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<SeoHead head={data.head} siteName="SEO test" />

<article>
  <h1>{data.doc.title}</h1>
  {#if data.doc.body}
    <p>{data.doc.body}</p>
  {/if}
</article>
