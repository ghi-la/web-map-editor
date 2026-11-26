import { describe, expect, it } from 'vitest';
import { slugify } from './download';

describe('slugify', () => {
  it('makes safe file names', () => {
    expect(slugify('Festa di Città — 2026!')).toBe('festa-di-citta-2026');
    expect(slugify('   ')).toBe('mappa');
  });
});
