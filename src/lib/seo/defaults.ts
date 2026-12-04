import type { SeoDefaults, SeoOptions } from './types.js';

/**
 * What both sides need of the defaults: which collections are tracked, with which fields standing
 * in for an empty SEO value, and how a field's value reads as text. The server fills the document
 * with them on a read (defaults.server.ts), the panel shows them in the preview.
 */

/**
 * The tracked collections, each with its defaults, whichever way `collections` was written.
 *
 * ```ts
 * collectionsOf({ collections: ['pages'] }); // { pages: {} }
 * ```
 */
export const collectionsOf = (options: SeoOptions): Record<string, SeoDefaults> =>
  Array.isArray(options.collections)
    ? Object.fromEntries(options.collections.map((slug) => [slug, {}]))
    : options.collections;

/** A node of a rich text document. */
type RichTextNode = { type?: string; text?: unknown; content?: RichTextNode[] };

const isRichText = (value: unknown): value is RichTextNode =>
  typeof value === 'object' && value !== null && 'content' in value;

/** A text node's text, a hard break as a space, or its children's: text runs joined as they are, blocks by a space. */
const nodeText = (node: RichTextNode): string => {
  if (typeof node.text === 'string') return node.text;
  if (node.type === 'hardBreak') return ' ';
  const children = Array.isArray(node.content) ? node.content : [];
  const isInline = children.some((child) => typeof child.text === 'string');
  return children
    .map(nodeText)
    .filter(Boolean)
    .join(isInline ? '' : ' ');
};

/**
 * A field's value as text, the way rime titles a document: a string as it is, rich text as its
 * words, a date as its day. Anything else, or nothing, is an empty string.
 *
 * ```ts
 * textOf('About');                          // 'About'
 * textOf({ type: 'doc', content: [...] });  // 'Rethink it'
 * textOf(new Date('2026-11-03T12:00:00Z')); // '2026-11-03'
 * ```
 */
export const textOf = (value: unknown): string => {
  if (typeof value === 'string') return value.trim();
  if (value instanceof Date) return isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  return isRichText(value) ? nodeText(value).trim() : '';
};
