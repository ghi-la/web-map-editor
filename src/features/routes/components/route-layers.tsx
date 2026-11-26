'use client';

import { memo, useMemo } from 'react';
import { Layer, Source } from '@vis.gl/react-maplibre';
import type { FeatureCollection } from 'geojson';
import { elementLayerId, elementSourceId } from '@/lib/element-layers';
import type { Route } from '@/stores/project';
import { ARROW_HEAD_IMAGE, ARROW_IMAGE } from '../lib/arrow-images';
import { endBearing } from '../lib/route-ops';
import { isLightColor } from '@/utils/color';

type Props = { route: Route; beforeId: string; selected: boolean; hidden: boolean };

const isLine = ['==', ['geometry-type'], 'LineString'] as never;
const isOkLine = [
  'all',
  ['==', ['geometry-type'], 'LineString'],
  ['!', ['get', 'failed']],
] as never;
const isFailedLine = ['==', ['get', 'failed'], true] as never;
const isEnd = ['==', ['get', 'role'], 'end'] as never;

export const RouteLayers = memo(function RouteLayers({ route, beforeId, selected, hidden }: Props) {
  const { id, style, geometry, legs, failedLegs } = route;
  const data = useMemo<FeatureCollection>(() => {
    const last = geometry.coordinates[geometry.coordinates.length - 1];
    // Snapped routes are drawn leg by leg so that failed legs can be styled differently.
    const failed = new Set(failedLegs ?? []);
    const lines =
      legs && legs.length
        ? legs.map((leg, i) => ({ geometry: leg, failed: failed.has(i) }))
        : [{ geometry, failed: false }];
    return {
      type: 'FeatureCollection',
      features: [
        ...lines.map((l) => ({
          type: 'Feature' as const,
          properties: { elementId: id, failed: l.failed },
          geometry: l.geometry,
        })),
        {
          type: 'Feature',
          properties: { elementId: id, role: 'end', bearing: endBearing(geometry) },
          geometry: { type: 'Point', coordinates: last },
        },
      ],
    };
  }, [id, geometry, legs, failedLegs]);

  const visibility = route.visible ? 'visible' : 'none';
  const k = hidden ? 0 : 1;
  const w = style.width;

  return (
    <Source id={elementSourceId(id)} type="geojson" data={data}>
      <Layer
        id={elementLayerId(id, 'casing')}
        type="line"
        beforeId={beforeId}
        filter={isLine}
        layout={{ visibility, 'line-join': 'round', 'line-cap': 'round' }}
        paint={{
          'line-color': '#ffffff',
          'line-width': w + 4,
          'line-opacity': style.casing ? style.opacity * k : 0,
        }}
      />
      <Layer
        id={elementLayerId(id, 'halo')}
        type="line"
        beforeId={beforeId}
        filter={isLine}
        layout={{ visibility, 'line-join': 'round', 'line-cap': 'round' }}
        paint={{
          'line-color': '#1976d2',
          'line-width': w + 8,
          'line-opacity': selected && !hidden ? 0.35 : 0,
          'line-blur': 2,
        }}
      />
      <Layer
        id={elementLayerId(id, 'line')}
        type="line"
        beforeId={beforeId}
        filter={isOkLine}
        layout={{ visibility, 'line-join': 'round', 'line-cap': style.dash ? 'butt' : 'round' }}
        paint={{
          'line-color': style.color,
          'line-width': w,
          'line-opacity': style.opacity * k,
          ...(style.dash ? { 'line-dasharray': [2, 1.5] } : {}),
        }}
      />
      <Layer
        id={elementLayerId(id, 'failed')}
        type="line"
        beforeId={beforeId}
        filter={isFailedLine}
        layout={{ visibility }}
        paint={{
          'line-color': '#ef6c00',
          'line-width': Math.max(3, w - 1),
          'line-opacity': k,
          'line-dasharray': [1, 1.5],
        }}
      />
      <Layer
        id={elementLayerId(id, 'arrows')}
        type="symbol"
        beforeId={beforeId}
        filter={isLine}
        layout={{
          visibility: style.arrows.enabled ? visibility : 'none',
          'symbol-placement': 'line',
          'symbol-spacing': style.arrows.spacing,
          'icon-image': ARROW_IMAGE,
          // The chevron is 24 px: scale it with the line width.
          'icon-size': Math.max(0.6, (w / 5) * style.arrows.size),
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'map',
          'icon-keep-upright': false,
        }}
        paint={{
          // Chevrons sit on top of the line: contrast with its color.
          'icon-color': isLightColor(style.color) ? '#212121' : '#ffffff',
          'icon-opacity': style.opacity * k,
        }}
      />
      <Layer
        id={elementLayerId(id, 'arrow-end')}
        type="symbol"
        beforeId={beforeId}
        filter={isEnd}
        layout={{
          visibility: style.arrows.enabled ? visibility : 'none',
          'icon-image': ARROW_HEAD_IMAGE,
          'icon-size': Math.max(0.6, (w / 6) * style.arrows.size),
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
        paint={{
          'icon-color': style.color,
          'icon-halo-color': '#ffffff',
          'icon-halo-width': style.casing ? 1.5 : 0,
          'icon-opacity': style.opacity * k,
        }}
      />
    </Source>
  );
});
