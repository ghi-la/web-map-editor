import { describe, expect, it } from 'vitest';
import { mapNominatim, mapPhoton } from './geocode';

describe('geocode mappers', () => {
  it('normalizes Photon features (extent -> bbox)', () => {
    const [r] = mapPhoton({
      features: [
        {
          geometry: { coordinates: [9.19, 45.46] },
          properties: {
            osm_type: 'W',
            osm_id: 42,
            name: 'Piazza del Duomo',
            city: 'Milano',
            country: 'Italia',
            extent: [9.188, 45.465, 9.193, 45.463],
          },
        },
      ],
    });
    expect(r).toEqual({
      id: 'W42',
      name: 'Piazza del Duomo',
      label: 'Piazza del Duomo, Milano, Italia',
      center: [9.19, 45.46],
      bbox: [9.188, 45.463, 9.193, 45.465],
    });
  });

  it('falls back to the street when a Photon feature has no name', () => {
    const [r] = mapPhoton({
      features: [
        {
          geometry: { coordinates: [1, 2] },
          properties: { street: 'Via Roma', housenumber: '3', city: 'Torino' },
        },
      ],
    });
    expect(r.name).toBe('Via Roma 3');
    expect(r.label).toBe('Via Roma 3, Torino');
  });

  it('normalizes Nominatim results', () => {
    const [r] = mapNominatim([
      {
        place_id: 7,
        lat: '41.9',
        lon: '12.5',
        display_name: 'Colosseo, Roma',
        boundingbox: ['41.88', '41.91', '12.48', '12.51'],
      },
    ]);
    expect(r).toEqual({
      id: 'nominatim-7',
      name: 'Colosseo',
      label: 'Colosseo, Roma',
      center: [12.5, 41.9],
      bbox: [12.48, 41.88, 12.51, 41.91],
    });
  });

  it('throws on unexpected payloads', () => {
    expect(() => mapPhoton({ nope: true })).toThrow();
  });
});
