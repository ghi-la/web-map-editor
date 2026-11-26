'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useMap } from '@vis.gl/react-maplibre';
import {
  TerraDraw,
  TerraDrawCircleMode,
  TerraDrawFreehandLineStringMode,
  TerraDrawFreehandMode,
  TerraDrawLineStringMode,
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawSelectMode,
  type GeoJSONStoreFeatures,
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { LineString, Polygon } from 'geojson';
import { whenStyleReady } from '@/hooks/use-map-style-effect';
import { createId } from '@/utils/id';
import { roundCoords } from '../lib/geometry';

export type DrawMode =
  'polygon' | 'freehand' | 'rectangle' | 'circle' | 'linestring' | 'freehand-linestring';

export type EditTarget = { id: string; geometry: Polygon | LineString };

type Props = {
  /** Creation mode, or null when not drawing. */
  mode: DrawMode | null;
  /** Element whose vertices are being edited (ignored while drawing). */
  edit: EditTarget | null;
  color: string;
  onCreate: (mode: DrawMode, geometry: Polygon | LineString) => void;
  onEditCommit: (id: string, geometry: Polygon | LineString) => void;
  /** User clicked away from the edited feature. */
  onEditEnd: () => void;
};

const EDIT_FLAGS = {
  feature: {
    draggable: true,
    coordinates: { draggable: true, midpoints: true, deletable: true },
  },
};

/**
 * Bridges Terra Draw and the store. Terra Draw only holds the feature being drawn or edited;
 * finished geometries are handed back through callbacks (the store is the source of truth).
 * Render inside <Map>.
 */
export function TerraDrawController({
  mode,
  edit,
  color,
  onCreate,
  onEditCommit,
  onEditEnd,
}: Props) {
  const { current } = useMap();
  const drawRef = useRef<TerraDraw | null>(null);
  const editIdRef = useRef<string | null>(null);
  /** Bumped when the instance is ready, so the sync effect runs after a deferred start. */
  const [ready, setReady] = useState(0);

  const handleFinish = useEffectEvent((featureId: string | number, action: string) => {
    const draw = drawRef.current;
    if (!draw) return;
    const feature = draw.getSnapshotFeature(featureId);
    if (!feature) return;
    const geometry = roundCoords(feature.geometry) as Polygon | LineString;
    if (action === 'draw') {
      draw.removeFeatures([featureId]);
      if (mode) onCreate(mode, geometry);
    } else if (edit && editIdRef.current === featureId) {
      onEditCommit(edit.id, geometry);
    }
  });
  const handleDeselect = useEffectEvent(() => {
    if (edit) onEditEnd();
  });

  // Create the Terra Draw instance once per map/style.
  useEffect(() => {
    const map = current?.getMap();
    if (!map) return;
    let draw: TerraDraw | null = null;
    // Terra Draw adds layers on start: wait for the style (e.g. right after a basemap switch).
    const cancel = whenStyleReady(map, () => {
      const styles = { fillColor: color, outlineColor: color, closingPointColor: color };
      draw = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map, coordinatePrecision: 7 }),
        idStrategy: {
          isValidId: (id) => typeof id === 'string' && id.length > 0,
          getId: () => createId('td'),
        },
        modes: [
          new TerraDrawPolygonMode({ styles: { ...styles, fillOpacity: 0.25 } as never }),
          new TerraDrawFreehandMode({ styles: { ...styles, fillOpacity: 0.25 } as never }),
          new TerraDrawRectangleMode({
            styles: { fillColor: color, outlineColor: color, fillOpacity: 0.25 } as never,
          }),
          new TerraDrawCircleMode({
            styles: { fillColor: color, outlineColor: color, fillOpacity: 0.25 } as never,
          }),
          new TerraDrawLineStringMode({
            styles: { lineStringColor: color, lineStringWidth: 4 } as never,
          }),
          new TerraDrawFreehandLineStringMode({
            styles: { lineStringColor: color, lineStringWidth: 4 } as never,
          }),
          new TerraDrawSelectMode({
            flags: { polygon: EDIT_FLAGS, linestring: EDIT_FLAGS },
            allowManualSelection: false,
            keyEvents: { deselect: null, delete: null, rotate: null, scale: null },
            styles: {
              selectedPolygonColor: '#1976d2',
              selectedPolygonFillOpacity: 0.15,
              selectedPolygonOutlineColor: '#1976d2',
              selectedLineStringColor: '#1976d2',
              selectionPointColor: '#ffffff',
              selectionPointOutlineColor: '#1976d2',
              selectionPointWidth: 5,
              selectionPointOutlineWidth: 2,
              midPointColor: '#1976d2',
              midPointOutlineColor: '#ffffff',
            },
          }),
        ],
      });
      draw.start();
      draw.on('finish', (id, ctx) => handleFinish(id, ctx.action));
      draw.on('deselect', () => handleDeselect());
      drawRef.current = draw;
      setReady((n) => n + 1);
    });
    return () => {
      cancel();
      drawRef.current = null;
      editIdRef.current = null;
      try {
        draw?.stop();
      } catch {
        /* map already removed */
      }
    };
    // Colors are applied at creation; a new instance is not needed when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  // Sync mode + edited feature.
  const editKey = edit
    ? `${edit.id}:${JSON.stringify(roundCoords(edit.geometry).coordinates)}`
    : null;
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw?.enabled) return;
    // Skip when Terra Draw already shows exactly this geometry (e.g. right after our own commit).
    if (!mode && edit && editIdRef.current && draw.hasFeature(editIdRef.current)) {
      const shown = draw.getSnapshotFeature(editIdRef.current)?.geometry.coordinates;
      if (`${edit.id}:${JSON.stringify(shown)}` === editKey) return;
    }
    draw.clear();
    editIdRef.current = null;
    if (mode) {
      draw.setMode(mode);
      return;
    }
    if (edit) {
      const tdMode = edit.geometry.type === 'Polygon' ? 'polygon' : 'linestring';
      const id = createId('td');
      const feature: GeoJSONStoreFeatures = {
        type: 'Feature',
        id,
        geometry: roundCoords(edit.geometry) as GeoJSONStoreFeatures['geometry'],
        properties: { mode: tdMode },
      };
      draw.setMode('select');
      const [result] = draw.addFeatures([feature]);
      if (result?.valid) {
        editIdRef.current = id;
        draw.selectFeature(id);
      }
      return;
    }
    draw.setMode('static');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, editKey, current, ready]);

  return null;
}
