import type {
  ExpressionSpecification,
  LayerSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';
import type { PoiCategory } from '@/stores/project';

/** Source id used by every OpenFreeMap style (OpenMapTiles schema). */
export const OMT_SOURCE = 'openmaptiles';

/** Layers of the base styles that we replace with our own per-category POI layers. */
export const BUILTIN_POI_LAYER_IDS = ['poi_r1', 'poi_r7', 'poi_r20', 'poi_transit'];

export const POI_LAYER_PREFIX = 'ev-poi-';

type PoiCategoryDef =
  /** Our own layers, inserted in the style. */
  | { kind: 'custom'; layers: LayerSpecification[] }
  /** Layers already present in the base style; toggled by id (missing ids are ignored). */
  | { kind: 'style'; layerIds: string[] };

const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:latin'], ['get', 'name']];
const isPoint: ExpressionSpecification = [
  'match',
  ['geometry-type'],
  ['Point', 'MultiPoint'],
  true,
  false,
];

function poiLayer(
  category: PoiCategory,
  classes: string[],
  color: string,
  minzoom = 14,
): SymbolLayerSpecification {
  return {
    id: `${POI_LAYER_PREFIX}${category}`,
    type: 'symbol',
    source: OMT_SOURCE,
    'source-layer': 'poi',
    minzoom,
    filter: ['all', isPoint, ['match', ['get', 'class'], classes, true, false]],
    layout: {
      visibility: 'none',
      'symbol-sort-key': ['get', 'rank'],
      'icon-image': [
        'coalesce',
        ['image', ['concat', ['get', 'class'], '_11']],
        ['image', ['get', 'class']],
        ['image', 'circle_11'],
      ],
      'text-field': NAME,
      'text-font': ['Noto Sans Regular'],
      'text-size': 11,
      'text-anchor': 'top',
      'text-offset': [0, 0.7],
      'text-max-width': 9,
      'text-optional': true,
    },
    paint: {
      'text-color': color,
      'text-halo-color': '#ffffff',
      'text-halo-width': 1.2,
    },
  };
}

export const POI_CATEGORY_DEFS: Record<PoiCategory, PoiCategoryDef> = {
  museums: {
    kind: 'custom',
    layers: [
      poiLayer(
        'museums',
        ['museum', 'art_gallery', 'theatre', 'cinema', 'library', 'music'],
        '#7b1fa2',
        13,
      ),
    ],
  },
  monuments: {
    kind: 'custom',
    layers: [
      poiLayer(
        'monuments',
        [
          'monument',
          'memorial',
          'castle',
          'ruins',
          'archaeological_site',
          'place_of_worship',
          'wayside_shrine',
        ],
        '#6d4c41',
        13,
      ),
    ],
  },
  attractions: {
    kind: 'custom',
    layers: [
      poiLayer(
        'attractions',
        [
          'attraction',
          'information',
          'zoo',
          'aquarium',
          'amusement_park',
          'theme_park',
          'stadium',
          'viewpoint',
        ],
        '#ad1457',
        13,
      ),
    ],
  },
  food: {
    kind: 'custom',
    layers: [
      poiLayer(
        'food',
        ['restaurant', 'fast_food', 'cafe', 'bar', 'beer', 'ice_cream', 'bakery'],
        '#e65100',
        15,
      ),
    ],
  },
  shops: {
    kind: 'custom',
    layers: [
      poiLayer(
        'shops',
        [
          'shop',
          'grocery',
          'clothing_store',
          'alcohol_shop',
          'gift',
          'furniture',
          'butcher',
          'jewelry',
          'florist',
          'hairdresser',
          'laundry',
          'mobile_phone',
          'book',
          'shoe',
        ],
        '#1565c0',
        16,
      ),
    ],
  },
  transport: {
    kind: 'custom',
    layers: [
      poiLayer(
        'transport',
        [
          'bus',
          'railway',
          'aerialway',
          'ferry_terminal',
          'harbor',
          'airport',
          'bicycle_rental',
          'entrance',
          'taxi',
        ],
        '#00695c',
        14,
      ),
    ],
  },
  parking: {
    kind: 'custom',
    layers: [
      poiLayer('parking', ['parking', 'bicycle_parking', 'motorcycle_parking'], '#3949ab', 15),
    ],
  },
  services: {
    kind: 'custom',
    layers: [
      poiLayer(
        'services',
        [
          'toilets',
          'pharmacy',
          'hospital',
          'doctors',
          'dentist',
          'police',
          'atm',
          'bank',
          'post',
          'drinking_water',
          'fuel',
          'fire_station',
          'town_hall',
        ],
        '#37474f',
        15,
      ),
    ],
  },
  streetNames: {
    kind: 'style',
    layerIds: ['highway-name-path', 'highway-name-minor', 'highway-name-major'],
  },
  placeNames: { kind: 'style', layerIds: ['label_other'] },
  housenumbers: {
    kind: 'custom',
    layers: [
      {
        id: `${POI_LAYER_PREFIX}housenumbers`,
        type: 'symbol',
        source: OMT_SOURCE,
        'source-layer': 'housenumber',
        minzoom: 17,
        layout: {
          visibility: 'none',
          'text-field': ['get', 'housenumber'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10,
        },
        paint: { 'text-color': '#616161', 'text-halo-color': '#ffffff', 'text-halo-width': 1 },
      },
    ],
  },
};

/** Base-style layers toggled by POI categories (street and place names). */
export const POI_STYLE_LAYER_IDS: ReadonlySet<string> = new Set(
  Object.values(POI_CATEGORY_DEFS).flatMap((d) => (d.kind === 'style' ? d.layerIds : [])),
);

/** Ids of all layers (custom or built-in) controlled by a category. */
export function poiLayerIds(category: PoiCategory): string[] {
  const def = POI_CATEGORY_DEFS[category];
  return def.kind === 'custom' ? def.layers.map((l) => l.id) : def.layerIds;
}
