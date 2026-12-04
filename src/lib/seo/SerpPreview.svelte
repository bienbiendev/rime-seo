<script lang="ts">
  import type { DocumentFormContext } from 'rimecms/types';
  import { textOf } from './defaults.js';
  import { labelsFor, type SerpLabels } from './labels.js';
  import type { SeoDefaults } from './types.js';

  /**
   * How the page could show in a search engine's results, drawn from the form as the editor
   * types: the address, the title and the description. An empty SEO value shows the default a
   * read gives it, so the preview is what the site gets.
   *
   * `config` is the component field's builder: fields.ts leaves the texts on it, in the panel's
   * language, and the collection's defaults. rime also passes `path`, the prefix of the fields
   * around, which the preview does not need: the SEO fields always sit under `seo`.
   */
  type Props = { config: unknown; form: DocumentFormContext };
  const { config, form }: Props = $props();

  const TITLE_MAX = 60;
  const DESCRIPTION_MAX = 155;

  type Settings = { labels?: SerpLabels; defaults?: SeoDefaults };
  const settings = $derived((config as { field?: Settings } | undefined)?.field ?? {});
  const labels: SerpLabels = $derived(settings.labels ?? labelsFor('en').serp);
  const defaults: SeoDefaults = $derived(settings.defaults ?? {});

  /** The text of the field at `path` as the form holds it, empty without a path. */
  const textAt = (path: string | undefined) => (path ? textOf(form.getValue<unknown>(path)) : '');

  // The SEO title, else the collection's default field, else the title rime gives the document
  const title = $derived(textAt('seo.title') || textAt(defaults.title) || textOf(form.title));
  const description = $derived(textAt('seo.description') || textAt(defaults.description));
  const noindex = $derived(!!form.getValue<boolean>('seo.noindex'));

  const address = $derived.by(() => {
    const url = form.values.url as string | undefined;
    if (!url) return null;
    const { host, pathname } = new URL(url);
    return { host, crumbs: pathname.split('/').filter(Boolean) };
  });

  const cut = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
</script>

<div class="serp" data-testid="seo-serp">
  <p class="serp__label">{labels.heading}</p>

  <div class="serp__result" class:serp__result--off={noindex}>
    <div class="serp__site">
      <span class="serp__icon">{address?.host.charAt(0) ?? '·'}</span>
      <span class="serp__where">
        <span class="serp__host">{address?.host ?? labels.noAddress}</span>
        {#if address}
          <span class="serp__path">
            https://{address.host}{#each address.crumbs as crumb, i (i)}{` › ${crumb}`}{/each}
          </span>
        {/if}
      </span>
    </div>
    <p class="serp__title">{title ? cut(title, TITLE_MAX) : labels.untitled}</p>
    <p class="serp__description">
      {description ? cut(description, DESCRIPTION_MAX) : labels.noDescription}
    </p>
  </div>

  <p class="serp__counts">
    <span class:serp__over={title.length > TITLE_MAX}>
      {labels.title}
      {title.length} / {TITLE_MAX}
    </span>
    <span class:serp__over={description.length > DESCRIPTION_MAX}>
      {labels.description}
      {description.length} / {DESCRIPTION_MAX}
    </span>
    {#if noindex}<span class="serp__over">{labels.noindex}</span>{/if}
  </p>
</div>

<style>
  .serp {
    --serp-link: #1a0dab;
    --serp-text: #4d5156;
    display: flex;
    flex-direction: column;
    gap: var(--rz-size-2);
  }
  @media (prefers-color-scheme: dark) {
    .serp {
      --serp-link: #8ab4f8;
      --serp-text: #bdc1c6;
    }
  }

  .serp__label {
    color: var(--rz-fg-muted);
    font-size: var(--rz-text-sm);
  }

  .serp__result {
    display: flex;
    flex-direction: column;
    gap: var(--rz-size-1);
    padding: var(--rz-size-4);
    border-radius: var(--rz-radius-lg);
    background-color: var(--rz-bg-well);
    font-family: Arial, sans-serif;
  }
  .serp__result--off {
    opacity: 0.5;
  }

  .serp__site {
    display: flex;
    align-items: center;
    gap: var(--rz-size-3);
  }
  .serp__icon {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    background-color: var(--rz-bg-active);
    color: var(--rz-fg-muted);
    font-size: var(--rz-text-sm);
    text-transform: uppercase;
  }
  .serp__where {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
  }
  .serp__host {
    color: var(--rz-fg);
    font-size: 0.875rem;
  }
  .serp__path {
    overflow: hidden;
    color: var(--serp-text);
    font-size: 0.75rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .serp__title {
    color: var(--serp-link);
    font-size: 1.25rem;
    line-height: 1.3;
  }
  .serp__description {
    color: var(--serp-text);
    font-size: 0.875rem;
    line-height: 1.58;
  }

  .serp__counts {
    display: flex;
    gap: var(--rz-size-4);
    color: var(--rz-fg-subtle);
    font-size: var(--rz-text-sm);
    font-variant-numeric: tabular-nums;
  }
  .serp__over {
    color: var(--rz-danger);
  }
</style>
