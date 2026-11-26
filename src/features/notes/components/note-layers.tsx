'use client';

import { memo, useMemo } from 'react';
import { Layer, Source } from '@vis.gl/react-maplibre';
import type { FeatureCollection } from 'geojson';
import { elementLayerId, elementSourceId } from '@/lib/element-layers';
import { ARROW_HEAD_IMAGE } from '@/lib/map-images';
import { useProjectStore, type Note } from '@/stores/project';
import { useNoteDrag } from '../stores/note-drag';
import { bearing, connectorTarget } from '../lib/notes';

/**
 * The connector runs from the note's center to its target: the HTML card is drawn above the
 * canvas, so the line visibly starts at the card's edge whatever its size.
 */
export const NoteLayers = memo(function NoteLayers({
  note,
  beforeId,
}: {
  note: Note;
  beforeId: string;
}) {
  const dragPos = useNoteDrag((s) => s.positions[note.id]);
  const targetId = note.target && 'elementId' in note.target ? note.target.elementId : null;
  const targetEl = useProjectStore((s) =>
    targetId ? s.doc.elements.find((e) => e.id === targetId) : undefined,
  );
  const from = dragPos ?? note.position;

  const data = useMemo<FeatureCollection>(() => {
    const to = connectorTarget(note, from, targetEl ? [targetEl] : []);
    if (!to) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [from, to] },
        },
        {
          type: 'Feature',
          properties: { bearing: bearing(from, to) },
          geometry: { type: 'Point', coordinates: to },
        },
      ],
    };
  }, [note, from, targetEl]);

  const visibility = note.visible ? 'visible' : 'none';
  const color = note.style.connectorColor;
  return (
    <Source id={elementSourceId(note.id)} type="geojson" data={data}>
      <Layer
        id={elementLayerId(note.id, 'connector')}
        type="line"
        beforeId={beforeId}
        filter={['==', ['geometry-type'], 'LineString']}
        layout={{ visibility, 'line-cap': 'round' }}
        paint={{ 'line-color': color, 'line-width': 2 }}
      />
      <Layer
        id={elementLayerId(note.id, 'connector-head')}
        type="symbol"
        beforeId={beforeId}
        filter={['==', ['geometry-type'], 'Point']}
        layout={{
          visibility,
          'icon-image': ARROW_HEAD_IMAGE,
          'icon-size': 0.5,
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map',
          // The head's tip is at the top of the icon: anchor it there so it touches the target.
          'icon-anchor': 'top',
          'icon-offset': [0, -2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
        paint={{ 'icon-color': color }}
      />
    </Source>
  );
});
