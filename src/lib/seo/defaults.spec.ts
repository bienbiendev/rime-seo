import { describe, expect, test } from 'vitest';
import { collectionsOf, textOf } from './defaults.js';

describe('collectionsOf', () => {
  test('a list of slugs: each one tracked, with no defaults', () => {
    expect(collectionsOf({ collections: ['pages', 'posts'] })).toEqual({ pages: {}, posts: {} });
  });

  test('slugs written with their defaults stay as written', () => {
    const collections = { pages: { description: 'attributes.summary' }, posts: {} };
    expect(collectionsOf({ collections })).toBe(collections);
  });
});

describe('textOf', () => {
  const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
  const run = (text: string) => ({ type: 'text', text });

  test('a string as it is, without the spaces around', () => {
    expect(textOf('  About ')).toBe('About');
  });

  test('rich text as its words: the runs of a block joined as they are, the blocks by a space', () => {
    const value = {
      type: 'doc',
      content: [paragraph(run('Rethink '), run('it'), run('.')), paragraph(run('Now'))]
    };
    expect(textOf(value)).toBe('Rethink it. Now');
  });

  test('a hard break in rich text reads as a space', () => {
    const value = {
      type: 'doc',
      content: [paragraph(run('One'), { type: 'hardBreak' }, run('two'))]
    };
    expect(textOf(value)).toBe('One two');
  });

  test('an empty rich text has no text', () => {
    expect(textOf({ type: 'doc', content: [paragraph()] })).toBe('');
  });

  test('a date as its day', () => {
    expect(textOf(new Date('2026-11-03T12:00:00Z'))).toBe('2026-11-03');
  });

  test('anything else, or nothing, is empty', () => {
    expect(textOf(new Date('not a date'))).toBe('');
    expect(textOf(null)).toBe('');
    expect(textOf(undefined)).toBe('');
    expect(textOf(12)).toBe('');
    expect(textOf({ id: 'p1' })).toBe('');
  });
});
