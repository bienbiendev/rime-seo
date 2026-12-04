<script lang="ts">
  import { resolve } from '$app/paths';
</script>

<h1>@rimecms/seo test app</h1>
<ul>
  <!-- The plugin's own routes, answered by rime: not pages of this app -->
  <li><a href="/sitemap.xml" rel="external">sitemap.xml</a></li>
  <li><a href="/robots.txt" rel="external">robots.txt</a></li>
  <li><a href={resolve('/(rime)/[panel=panel]', { panel: 'panel' })}>panel</a></li>
</ul>
