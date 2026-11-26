import type { LayerSpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { SatelliteConfig } from '@/config/basemaps';
import { BUILTIN_POI_LAYER_IDS, POI_CATEGORY_DEFS } from '@/config/poi-categories';
import { POI_CATEGORIES } from '@/stores/project';

export const VEIL_SOURCE = 'ev-veil';
export const VEIL_LAYER = 'ev-veil';
export const VEIL_OPACITY = 0.55;
export const SATELLITE_SOURCE = 'ev-satellite';
export const SATELLITE_LAYER = 'ev-satellite';
/** Layer metadata flag for base-style labels shown over satellite imagery. */
export const BASE_LABEL_META = 'ev:baseLabel';

/**
 * Prepare a base style for the editor:
 * - remove built-in POI layers (positron has none; we want the same POIs everywhere)
 * - insert our per-category POI layers (hidden; visibility is applied at runtime)
 * - insert a white "veil" below the labels used to dim the basemap
 */
export function buildEditorStyle(
  base: StyleSpecification,
  locale = 'en',
  satellite?: SatelliteConfig,
): StyleSpecification {
  let layers = base.layers
    .filter((l) => !BUILTIN_POI_LAYER_IDS.includes(l.id))
    .map((l) => localizeLayer(l, locale));

  const extraSources: Record<string, SourceSpecification> = {};
  if (satellite) {
    // Imagery replaces every drawn layer of the vector style; only its labels stay on top.
    extraSources[SATELLITE_SOURCE] = {
      type: 'raster',
      tiles: [satellite.tiles],
      tileSize: 256,
      maxzoom: satellite.maxzoom,
      attribution: satellite.attribution,
    };
    layers = [
      { id: 'background', type: 'background', paint: { 'background-color': '#1b1f1a' } },
      { id: SATELLITE_LAYER, type: 'raster', source: SATELLITE_SOURCE },
      ...layers
        .filter((l) => l.type === 'symbol')
        .map((l) => ({ ...l, metadata: { ...(l.metadata as object), [BASE_LABEL_META]: true } })),
    ];
  }

  const firstSymbol = layers.findIndex((l) => l.type === 'symbol');
  const veilIndex = firstSymbol < 0 ? layers.length : firstSymbol;
  const veil: LayerSpecification = {
    id: VEIL_LAYER,
    type: 'fill',
    source: VEIL_SOURCE,
    paint: { 'fill-color': '#ffffff', 'fill-opacity': 0 },
  };
  layers.splice(veilIndex, 0, veil);

  // POIs go right below place labels so towns/neighbourhoods win collisions.
  const placeIndex = layers.findIndex(
    (l) =>
      'source-layer' in l &&
      (l['source-layer'] === 'place' || l['source-layer'] === 'aerodrome_label'),
  );
  const poiLayers = POI_CATEGORIES.flatMap((c) => {
    const def = POI_CATEGORY_DEFS[c];
    return def.kind === 'custom' ? def.layers : [];
  });
  layers.splice(placeIndex < 0 ? layers.length : placeIndex, 0, ...poiLayers);

  return {
    ...base,
    sources: {
      ...base.sources,
      ...extraSources,
      [VEIL_SOURCE]: {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-180, -85],
                [180, -85],
                [180, 85],
                [-180, 85],
                [-180, -85],
              ],
            ],
          },
        },
      },
    },
    layers,
  };
}

/**
 * OpenFreeMap styles label places with name_en (falling back to the local name). For other
 * languages use name:<locale>, which also falls back to the local name ("Roma", not "Rome").
 */
function localizeExpr(value: unknown, locale: string): unknown {
  if (!Array.isArray(value)) return value;
  if (value.length === 2 && value[0] === 'get' && value[1] === 'name_en')
    return ['get', `name:${locale}`];
  return value.map((v) => localizeExpr(v, locale));
}

export function localizeLayer(layer: LayerSpecification, locale: string): LayerSpecification {
  if (locale === 'en' || layer.type !== 'symbol' || !layer.layout?.['text-field']) return layer;
  return {
    ...layer,
    layout: {
      ...layer.layout,
      'text-field': localizeExpr(layer.layout['text-field'], locale) as never,
    },
  };
}
