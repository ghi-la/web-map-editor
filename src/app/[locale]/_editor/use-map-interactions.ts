'use client';

import { useState } from 'react';
import type { MapLayerMouseEvent } from 'maplibre-gl';
import { elementIdFromLayerId, hitLayerIds } from '@/lib/element-layers';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore } from '@/stores/project';

const HIT_TOLERANCE_PX = 5;

/** Top-most element under the pointer (respects z-order: queryRenderedFeatures is top-first). */
function elementAt(e: MapLayerMouseEvent): string | null {
  const map = e.target;
  const layers = useProjectStore
    .getState()
    .doc.elements.filter((el) => el.visible)
    .flatMap(hitLayerIds)
    .filter((id) => map.getLayer(id));
  if (!layers.length) return null;
  const { x, y } = e.point;
  const features = map.queryRenderedFeatures(
    [
      [x - HIT_TOLERANCE_PX, y - HIT_TOLERANCE_PX],
      [x + HIT_TOLERANCE_PX, y + HIT_TOLERANCE_PX],
    ],
    { layers },
  );
  // Prefer exact polygon interiors/lines over fills of larger zones underneath: already top-first.
  for (const f of features) {
    const id = f.layer?.id ? elementIdFromLayerId(f.layer.id) : null;
    if (id) return id;
  }
  return null;
}

export function useMapInteractions() {
  const tool = useEditorUi((s) => s.tool);
  const [hovering, setHovering] = useState(false);

  const onClick = (e: MapLayerMouseEvent) => {
    const ui = useEditorUi.getState();
    if (ui.tool.kind !== 'select' || Date.now() - ui.lastDrawFinishedAt < 400) return;
    const id = elementAt(e);
    ui.select(id);
    const el = id ? useProjectStore.getState().doc.elements.find((x) => x.id === id) : undefined;
    // Zones and free routes enter vertex editing; notes are edited with a double-click.
    ui.setEditing(el && !el.locked && el.type !== 'note' ? el.id : null);
  };

  const onMouseMove = (e: MapLayerMouseEvent) => {
    if (tool.kind !== 'select') return;
    const over = !!elementAt(e);
    if (over !== hovering) setHovering(over);
  };

  const drawing = tool.kind !== 'select';
  return {
    onClick,
    onMouseMove,
    onMouseLeave: () => setHovering(false),
    cursor: drawing ? 'crosshair' : hovering ? 'pointer' : undefined,
    doubleClickZoom: !drawing,
  };
}
