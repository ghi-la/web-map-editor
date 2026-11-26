import { describe, expect, it } from 'vitest';
import fixture from '@/testing/fixtures/overpass-duomo.json';
import { buildIsInQuery, parseCandidates } from './overpass';

describe('overpass', () => {
  it('builds an is_in query', () => {
    const q = buildIsInQuery(45.4641234567, 9.19);
    expect(q).toContain('is_in(45.464123,9.190000)');
    expect(q).toContain('out geom;');
  });

  it('turns the response into candidates sorted by area, smallest first', () => {
    const c = parseCandidates(fixture);
    expect(c.length).toBeGreaterThan(2);
    expect(c.map((x) => x.areaM2)).toEqual([...c.map((x) => x.areaM2)].sort((a, b) => a - b));
    const square = c.find((x) => x.kind === 'place=square');
    expect(square).toMatchObject({ osmType: 'way', osmId: 463529462, name: 'Piazza del Duomo' });
    expect(square?.geometry.type).toBe('Polygon');
    expect(c.every((x) => x.areaM2 <= 5_000_000)).toBe(true);
  });

  it('rejects garbage', () => {
    expect(() => parseCandidates('<html>busy</html>')).toThrow();
  });
});
