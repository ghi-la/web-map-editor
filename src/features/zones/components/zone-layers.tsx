'use client';

import { memo, useMemo } from 'react';
import { Layer, Source } from '@vis.gl/react-maplibre';
import type { FeatureCollection } from 'geojson';
import { elementLayerId, elementSourceId } from '@/lib/element-layers';
import type { Zone } from '@/stores/project';
import { labelPoint } from '../lib/label-point';

type Props = { zone: Zone; beforeId: string; selected: boolean; hidden: boolean };

export const ZoneLayers = memo(function ZoneLayers({ zone, beforeId, selected, hidden }: Props) {
  const { id, style, label, geometry, name } = zone;
  const data = useMemo<FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { elementId: id }, geometry },
        {
          type: 'Feature',
          properties: { elementId: id, label: name ?? '' },
          geometry: { type: 'Point', coordinates: labelPoint(geometry) },
        },
      ],
    }),
    [id, geometry, name],
  );
  const visibility = zone.visible ? 'visible' : 'none';
  // While Terra Draw edits the shape, ours stays queryable (for clicks) but transparent.
  const k = hidden ? 0 : 1;
  const isPolygon = ['==', ['geometry-type'], 'Polygon'] as const;

  return (
    <Source id={elementSourceId(id)} type="geojson" data={data}>
      <Layer
        id={elementLayerId(id, 'fill')}
        type="fill"
        beforeId={beforeId}
        filter={isPolygon as never}
        layout={{ visibility }}
        paint={{ 'fill-color': style.fillColor, 'fill-opacity': style.fillOpacity * k }}
      />
      <Layer
        id={elementLayerId(id, 'halo')}
        type="line"
        beforeId={beforeId}
        filter={isPolygon as never}
        layout={{ visibility, 'line-join': 'round' }}
        paint={{
          'line-color': '#ffffff',
          'line-width': style.strokeWidth + 6,
          'line-opacity': selected && !hidden ? 0.9 : 0,
          'line-blur': 1,
        }}
      />
      <Layer
        id={elementLayerId(id, 'line')}
        type="line"
        beforeId={beforeId}
        filter={isPolygon as never}
        layout={{ visibility, 'line-join': 'round', 'line-cap': 'round' }}
        paint={{
          'line-color': style.strokeColor,
          'line-width': style.strokeWidth,
          'line-opacity': style.strokeWidth > 0 ? k : 0,
          ...(style.strokeDash ? { 'line-dasharray': [2, 1.5] } : {}),
        }}
      />
      <Layer
        id={elementLayerId(id, 'label')}
        type="symbol"
        beforeId={beforeId}
        filter={['==', ['geometry-type'], 'Point']}
        layout={{
          visibility: label.show && name ? visibility : 'none',
          'text-field': ['get', 'label'],
          'text-font': ['Noto Sans Bold'],
          'text-size': label.size,
          'text-max-width': 10,
          'text-allow-overlap': true,
        }}
        paint={{
          'text-color': label.color,
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
          'text-opacity': k,
        }}
      />
    </Source>
  );
});
