import { describe, expect, it } from 'vitest';
import it_ from './it.json';
import en from './en.json';

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('messages', () => {
  it('IT and EN have the same keys', () => {
    expect(keys(en).sort()).toEqual(keys(it_).sort());
  });
});
