import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1 as const;

const finite = z.number().refine(Number.isFinite, 'must be a finite number');
export const LngLatSchema = z.tuple([
  finite.min(-180).max(180), // lng
  finite.min(-90).max(90), // lat
]);
export type LngLat = z.infer<typeof LngLatSchema>;

const hexColor = z.string().regex(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i, 'invalid color');
const opacity = z.number().min(0).max(1);

// ---- GeoJSON geometries (only what the editor produces) ----
const Position = z.array(finite).min(2).max(3);
export const LineStringSchema = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(Position).min(2),
});
const LinearRing = z.array(Position).min(4);
export const PolygonSchema = z.object({
  type: z.literal('Polygon'),
  coordinates: z.array(LinearRing).min(1),
});
export const MultiPolygonSchema = z.object({
  type: z.literal('MultiPolygon'),
  coordinates: z.array(z.array(LinearRing).min(1)).min(1),
});

// ---- POI ----
export const POI_CATEGORIES = [
  'museums',
  'monuments',
  'attractions',
  'food',
  'shops',
  'transport',
  'parking',
  'services',
  'streetNames',
  'placeNames',
  'housenumbers',
] as const;
export const PoiCategorySchema = z.enum(POI_CATEGORIES);
export type PoiCategory = z.infer<typeof PoiCategorySchema>;
/**
 * Categories split out of an older one: files saved before the split take the old category's
 * setting, so reopening them shows the same points.
 */
const SPLIT_FROM: Partial<Record<PoiCategory, PoiCategory>> = {
  monuments: 'attractions',
  parking: 'services',
};
/** Missing categories (older or hand-written files) default to hidden. */
export const PoiVisibilitySchema = z.partialRecord(PoiCategorySchema, z.boolean()).transform(
  (p) =>
    Object.fromEntries(
      POI_CATEGORIES.map((c) => {
        const parent = SPLIT_FROM[c];
        return [c, p[c] ?? (parent ? p[parent] : undefined) ?? false];
      }),
    ) as Record<PoiCategory, boolean>,
);

/** A single map POI the user chose to hide (OpenMapTiles feature id + what to show in lists). */
export const HiddenPoiSchema = z.object({
  id: z.number(),
  name: z.string().max(300).optional(),
  kind: z.string().max(100),
  lngLat: LngLatSchema,
});
export type HiddenPoi = z.infer<typeof HiddenPoiSchema>;

export const BASEMAPS = ['liberty', 'positron', 'bright', 'satellite'] as const;
export const BasemapSchema = z.enum(BASEMAPS);
export type Basemap = z.infer<typeof BasemapSchema>;

// ---- Elements ----
const ElementBase = z.object({
  id: z.string().min(1),
  name: z.string().max(200).optional(),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
});

export const ZoneStyleSchema = z.object({
  fillColor: hexColor,
  fillOpacity: opacity,
  strokeColor: hexColor,
  strokeWidth: z.number().min(0).max(20),
  strokeDash: z.boolean().optional(),
});

export const ZoneSchema = ElementBase.extend({
  type: z.literal('zone'),
  geometry: z.union([PolygonSchema, MultiPolygonSchema]),
  origin: z.enum(['polygon', 'freehand', 'rectangle', 'circle', 'osm']),
  osmRef: z
    .object({
      type: z.enum(['way', 'relation']),
      id: z.number().int(),
      tags: z.record(z.string(), z.string()),
    })
    .optional(),
  style: ZoneStyleSchema,
  label: z.object({ show: z.boolean(), color: hexColor, size: z.number().min(6).max(48) }),
});

export const RouteProfileSchema = z.enum(['foot', 'bike', 'car']);
export type RouteProfile = z.infer<typeof RouteProfileSchema>;

export const RouteStyleSchema = z.object({
  color: hexColor,
  width: z.number().min(1).max(30),
  opacity,
  dash: z.boolean().optional(),
  casing: z.boolean().optional(),
  arrows: z.object({
    enabled: z.boolean(),
    spacing: z.number().min(10).max(1000),
    size: z.number().min(0.2).max(4),
  }),
});

export const RouteSchema = ElementBase.extend({
  type: z.literal('route'),
  mode: z.enum(['freehand', 'polyline', 'snapped']),
  profile: RouteProfileSchema.optional(),
  waypoints: z.array(LngLatSchema).optional(),
  /**
   * Names chosen by the user, parallel to `waypoints`; null = automatic (nearest named place,
   * looked up on the map when shown).
   */
  waypointNames: z.array(z.string().max(200).nullable()).optional(),
  legs: z.array(LineStringSchema).optional(),
  /** Indices of legs that fell back to a straight line because routing failed. */
  failedLegs: z.array(z.number().int().min(0)).optional(),
  geometry: LineStringSchema,
  style: RouteStyleSchema,
});

export const NoteTargetSchema = z.union([
  z.object({ elementId: z.string().min(1) }),
  z.object({ lngLat: LngLatSchema }),
]);

export const NoteSchema = ElementBase.extend({
  type: z.literal('note'),
  title: z.string().max(200),
  body: z.string().max(5000),
  position: LngLatSchema,
  target: NoteTargetSchema.optional(),
  style: z.object({
    background: hexColor,
    textColor: hexColor,
    connectorColor: hexColor,
    width: z.number().min(80).max(600),
    scaleWithZoom: z.boolean().optional(),
    /** Zoom at which the note has its nominal size (used when scaleWithZoom is on). */
    refZoom: z.number().min(0).max(24).optional(),
  }),
});

export const ElementSchema = z.discriminatedUnion('type', [ZoneSchema, RouteSchema, NoteSchema]);

export const ViewSchema = z.object({
  center: LngLatSchema,
  zoom: z.number().min(0).max(24),
  bearing: z.number().min(-360).max(360),
  pitch: z.number().min(0).max(85),
});

export const ProjectSchema = z.object({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  id: z.string().min(1),
  name: z.string().max(200),
  description: z.string().max(5000).optional(),
  author: z.string().max(200).optional(),
  eventDate: z.string().max(40).optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  view: ViewSchema,
  basemap: BasemapSchema,
  dimBasemap: z.boolean().default(false),
  /** Show place/street labels over satellite imagery. */
  satelliteLabels: z.boolean().default(true),
  poi: PoiVisibilitySchema,
  hiddenPois: z.array(HiddenPoiSchema).default([]),
  elements: z.array(ElementSchema),
});

export type Zone = z.infer<typeof ZoneSchema>;
export type ZoneStyle = z.infer<typeof ZoneStyleSchema>;
export type Route = z.infer<typeof RouteSchema>;
export type RouteStyle = z.infer<typeof RouteStyleSchema>;
export type Note = z.infer<typeof NoteSchema>;
export type NoteTarget = z.infer<typeof NoteTargetSchema>;
export type MapElement = z.infer<typeof ElementSchema>;
export type ElementType = MapElement['type'];
export type View = z.infer<typeof ViewSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type LineStringGeom = z.infer<typeof LineStringSchema>;
export type ZoneGeometry = Zone['geometry'];
