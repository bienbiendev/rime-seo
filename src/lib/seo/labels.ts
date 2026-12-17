/**
 * The texts the plugin shows in the panel, in the panel's language: French when the config sets
 * `panel.language: 'fr'`, English otherwise.
 */

export type SeoLabels = {
  /** The fields of one document, under `seo`. */
  document: {
    tab: string;
    title: string;
    titleHint: string;
    description: string;
    descriptionHint: string;
    image: string;
    imageHint: string;
    noindex: string;
    noindexHint: string;
  };
  /** The settings area. */
  settings: {
    label: string;
    description: string;
    image: string;
    imageHint: string;
    robots: string;
    robotsHint: string;
    noindex: string;
    noindexHint: string;
  };
  /** The search result preview. */
  serp: SerpLabels;
};

export type SerpLabels = {
  heading: string;
  /** In place of the host while the document has no address yet. */
  noAddress: string;
  untitled: string;
  noDescription: string;
  title: string;
  description: string;
  noindex: string;
};

const en: SeoLabels = {
  document: {
    tab: 'SEO',
    title: 'Title',
    titleHint: 'The title in search results. Empty: the title of the page.',
    description: 'Description',
    descriptionHint: 'The text under the title in search results, about 155 characters.',
    image: 'Share image',
    imageHint: 'When the page is shared. Empty: the image of the SEO settings.',
    noindex: 'Hide from search engines',
    noindexHint: 'The page leaves the sitemap and search results.'
  },
  settings: {
    label: 'SEO',
    description: 'Default share image, robots.txt and indexing',
    image: 'Default share image',
    imageHint: 'For the pages that have none of their own.',
    robots: 'robots.txt',
    robotsHint: 'The Sitemap line is added at the end.',
    noindex: 'Hide the site from search engines',
    noindexHint: 'Every page leaves the sitemap and search results. For a site not yet live.'
  },
  serp: {
    heading: 'Search result preview',
    noAddress: 'Address given on save',
    untitled: 'Untitled',
    noDescription: 'No description: the search engine takes an excerpt of the page.',
    title: 'Title',
    description: 'Description',
    noindex: 'Not indexed'
  }
};

const fr: SeoLabels = {
  document: {
    tab: 'SEO',
    title: 'Titre',
    titleHint: 'Le titre dans les résultats de recherche. Vide, le titre de la page.',
    description: 'Description',
    descriptionHint: 'Le texte sous le titre dans les résultats, 155 caractères environ.',
    image: 'Image de partage',
    imageHint: 'Quand la page est partagée. Vide, l’image des réglages SEO.',
    noindex: 'Ne pas référencer',
    noindexHint: 'La page sort du sitemap et des moteurs de recherche.'
  },
  settings: {
    label: 'SEO',
    description: 'Image de partage par défaut, robots.txt et référencement',
    image: 'Image de partage par défaut',
    imageHint: 'Pour les pages qui n’ont pas la leur.',
    robots: 'robots.txt',
    robotsHint: 'La ligne Sitemap est ajoutée à la fin.',
    noindex: 'Ne pas référencer le site',
    noindexHint:
      'Toutes les pages sortent du sitemap et des moteurs de recherche. Pour un site pas encore en ligne.'
  },
  serp: {
    heading: 'Aperçu dans les résultats de recherche',
    noAddress: 'Adresse donnée à l’enregistrement',
    untitled: 'Sans titre',
    noDescription: 'Sans description, le moteur prend un extrait de la page.',
    title: 'Titre',
    description: 'Description',
    noindex: 'Non référencée'
  }
};

/** The labels for the panel's language: French for `'fr'`, English for anything else. */
export const labelsFor = (language: unknown): SeoLabels => (language === 'fr' ? fr : en);
