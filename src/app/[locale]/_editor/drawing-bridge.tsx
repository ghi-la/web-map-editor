'use client';

import type { LineString, Polygon } from 'geojson';
import { useMap } from '@vis.gl/react-maplibre';
import {
  TerraDrawController,
  pixelToleranceDegrees,
  type DrawMode,
  type EditTarget,
} from '@/features/drawing';
import { createRoute } from '@/features/routes';
import { applyZoneEdit, createZone, nextZoneColor } from '@/features/zones';
import { useEditorUi, type Tool } from '@/stores/editor-ui';
import { useProjectStore, type MapElement, type Zone } from '@/stores/project';

/** Strong, distinguishable colors for routes (they must stand out on the basemap). */
const ROUTE_COLORS = ['#d32f2f', '#1976d2', '#388e3c', '#7b1fa2', '#f57c00', '#c2185b'];

export function toolToDrawMode(tool: Tool): DrawMode | null {
  if (tool.kind === 'zone') return tool.mode === 'osm' ? null : tool.mode;
  if (tool.kind === 'route') {
    if (tool.mode === 'polyline') return 'linestring';
    if (tool.mode === 'freehand') return 'freehand-linestring';
  }
  return null;
}

/** Geometry Terra Draw can edit for this element, if any. */
function editTargetFor(el: MapElement | undefined): EditTarget | null {
  if (!el || el.locked || !el.visible) return null;
  if (el.type === 'zone' && el.geometry.type === 'Polygon')
    return { id: el.id, geometry: el.geometry };
  if (el.type === 'route' && el.mode !== 'snapped') return { id: el.id, geometry: el.geometry };
  return null;
}

export function DrawingBridge() {
  const { current } = useMap();
  const tool = useEditorUi((s) => s.tool);
  const editingId = useEditorUi((s) => s.editingId);
  const editing = useProjectStore((s) => s.doc.elements.find((e) => e.id === editingId));
  const zoneCount = useProjectStore((s) => s.doc.elements.filter((e) => e.type === 'zone').length);
  const routeCount = useProjectStore(
    (s) => s.doc.elements.filter((e) => e.type === 'route').length,
  );
  const routeColor = ROUTE_COLORS[routeCount % ROUTE_COLORS.length];
  const mode = toolToDrawMode(tool);

  const onCreate = (m: DrawMode, geometry: Polygon | LineString) => {
    const { addElement } = useProjectStore.getState();
    const ui = useEditorUi.getState();
    ui.markDrawFinished();
    if (geometry.type === 'Polygon') {
      const zone = createZone({
        geometry,
        origin:
          m === 'freehand'
            ? 'freehand'
            : m === 'rectangle'
              ? 'rectangle'
              : m === 'circle'
                ? 'circle'
                : 'polygon',
        color: nextZoneColor(zoneCount),
        simplifyTolerance:
          m === 'freehand' ? pixelToleranceDegrees(current?.getZoom() ?? 15) : undefined,
      });
      addElement(zone);
      ui.setTool({ kind: 'select' });
      ui.select(zone.id);
    } else {
      const route = createRoute({
        mode: m === 'freehand-linestring' ? 'freehand' : 'polyline',
        geometry,
        color: routeColor,
        simplifyTolerance:
          m === 'freehand-linestring' ? pixelToleranceDegrees(current?.getZoom() ?? 15) : undefined,
      });
      addElement(route);
      ui.setTool({ kind: 'select' });
      ui.select(route.id);
    }
  };

  const onEditCommit = (id: string, geometry: Polygon | LineString) => {
    const { updateElement } = useProjectStore.getState();
    if (geometry.type === 'Polygon') {
      updateElement<Zone>(id, (z) => applyZoneEdit(z, geometry));
    } else {
      updateElement(id, (el) => (el.type === 'route' ? { ...el, geometry } : el));
    }
  };

  return (
    <TerraDrawController
      mode={mode}
      edit={mode ? null : editTargetFor(editing)}
      color={tool.kind === 'route' ? routeColor : nextZoneColor(zoneCount)}
      onCreate={onCreate}
      onEditCommit={onEditCommit}
      onEditEnd={() => useEditorUi.getState().setEditing(null)}
    />
  );
}
