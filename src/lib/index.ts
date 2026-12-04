// The only file a consumer imports. `$rime/modules:seo` picks the half of the plugin this build
// needs: seo/module.ts in the browser, seo/module.server.ts on the server. `rime package` rewrites
// it to a plain package subpath in dist/ and writes the matching `exports` entry, so an installed
// copy resolves it with no plugin of its own.
export { seo } from '$rime/modules:seo';
export { default as SeoHead } from './seo/SeoHead.svelte';
export type { SeoActions, SeoDefaults, SeoHeadData, SeoOptions } from './seo/types.js';
