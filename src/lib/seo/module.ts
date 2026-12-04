import { definePlugin } from 'rimecms';
import type { Plugin } from 'rimecms/types';
import { configureSeo } from './fields.js';
import type { SeoOptions } from './types.js';

/**
 * The client half: the fields and the settings area, so the panel can draw them. Panel pages
 * render in the browser only, so the fields have to be added on this side too, the search result
 * preview being a Svelte component. Same signature as the server half: the one call in the config
 * compiles against both.
 */
export const seo = definePlugin((options: SeoOptions): Plugin => ({
  name: 'seo',
  configure: (config) => configureSeo(config, options)
}));
