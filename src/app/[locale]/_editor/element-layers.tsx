'use client';

import { Layer, Source } from '@vis.gl/react-maplibre';
import { ANCHOR_TOP_LAYER, ANCHOR_TOP_SOURCE, beforeIdFor } from '@/lib/element-layers';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore } from '@/stores/project';
import { NoteLayers } from '@/features/notes';
import { RouteLayers } from '@/features/routes';
import { ZoneLayers } from '@/features/zones';

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/**
 * Renders every element's layers. Elements are rendered top-most first so that the layer
 * each one is inserted before (the next element, or the anchor) always exists already.
 */
export function ElementLayers() {
  const elements = useProjectStore((s) => s.doc.elements);
  const selectedId = useEditorUi((s) => s.selectedId);
  const editingId = useEditorUi((s) => s.editingId);

  const rendered = [];
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    const beforeId = beforeIdFor(elements, i);
    if (el.type === 'zone') {
      rendered.push(
        <ZoneLayers
          key={el.id}
          zone={el}
          beforeId={beforeId}
          selected={el.id === selectedId}
          hidden={el.id === editingId}
        />,
      );
    } else if (el.type === 'note') {
      rendered.push(<NoteLayers key={el.id} note={el} beforeId={beforeId} />);
    } else if (el.type === 'route') {
      rendered.push(
        <RouteLayers
          key={el.id}
          route={el}
          beforeId={beforeId}
          selected={el.id === selectedId}
          hidden={el.id === editingId && el.mode !== 'snapped'}
        />,
      );
    }
  }

  return (
    <>
      <Source id={ANCHOR_TOP_SOURCE} type="geojson" data={EMPTY}>
        <Layer id={ANCHOR_TOP_LAYER} type="circle" />
      </Source>
      {rendered}
    </>
  );
}
