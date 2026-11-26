'use client';

import { useEffect, useEffectEvent } from 'react';
import { useMap } from '@vis.gl/react-maplibre';
import type { MapMouseEvent } from 'maplibre-gl';
import { elementIdFromLayerId, hitLayerIds } from '@/lib/element-layers';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type NoteTarget } from '@/stores/project';
import { createNote } from '../lib/notes';

/** Offset of a new note from the clicked point, in screen pixels (up and to the right). */
const OFFSET: [number, number] = [150, -90];

/** Click a zone, a route or any point to attach a new note to it. Render inside <Map>. */
export function NoteTool({ active }: { active: boolean }) {
  const { current } = useMap();

  const onClick = useEffectEvent((e: MapMouseEvent) => {
    const map = e.target;
    const elements = useProjectStore.getState().doc.elements;
    const layers = elements
      .filter((el) => el.visible && el.type !== 'note')
      .flatMap(hitLayerIds)
      .filter((id) => map.getLayer(id));
    const { x, y } = e.point;
    const hit = layers.length
      ? map.queryRenderedFeatures(
          [
            [x - 5, y - 5],
            [x + 5, y + 5],
          ],
          { layers },
        )[0]
      : undefined;
    const elementId = hit?.layer?.id ? elementIdFromLayerId(hit.layer.id) : null;
    const target: NoteTarget = elementId ? { elementId } : { lngLat: [e.lngLat.lng, e.lngLat.lat] };

    // Keep the note inside the viewport.
    const canvas = map.getCanvas();
    const px = Math.min(Math.max(x + OFFSET[0], 120), canvas.clientWidth - 120);
    const py = Math.min(Math.max(y + OFFSET[1], 60), canvas.clientHeight - 60);
    const pos = map.unproject([px, py]);

    const note = createNote({ position: [pos.lng, pos.lat], target, zoom: map.getZoom() });
    useProjectStore.getState().addElement(note);
    const ui = useEditorUi.getState();
    ui.markDrawFinished();
    ui.setTool({ kind: 'select' });
    ui.select(note.id);
    ui.setEditing(note.id);
  });

  useEffect(() => {
    const map = current?.getMap();
    if (!map || !active) return;
    const handler = (e: MapMouseEvent) => onClick(e);
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [current, active]);

  return null;
}
