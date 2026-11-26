'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { useTranslations } from 'next-intl';
import { Layer, Source, useMap } from '@vis.gl/react-maplibre';
import type { MapMouseEvent } from 'maplibre-gl';
import type { Polygon } from 'geojson';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore } from '@/stores/project';
import { createZone, nextZoneColor } from '../lib/zone-factory';
import { areaAt, fullGeometry, MIN_BUILDING_ZOOM } from '../lib/osm';

const PREVIEW_SOURCE = 'ev-area-preview';

/**
 * "Highlight building or area": hover shows the outline under the pointer, a click turns it into
 * a zone (name and color editable like any zone). Uses only the map's vector tiles: instant,
 * no external service. Render inside <Map>.
 */
export function OsmZonePicker({ active }: { active: boolean }) {
  const t = useTranslations('zones.osm');
  const { current } = useMap();
  const [preview, setPreview] = useState<Polygon | null>(null);
  const [message, setMessage] = useState<'empty' | 'zoomIn' | null>(null);

  const onMove = useEffectEvent((e: MapMouseEvent) => {
    const hit = areaAt(e.target, e.point);
    setPreview(hit?.part ?? null);
    e.target.getCanvas().style.cursor = hit ? 'pointer' : 'crosshair';
  });

  const onClick = useEffectEvent((e: MapMouseEvent) => {
    const map = e.target;
    const hit = areaAt(map, e.point);
    if (!hit) {
      setMessage(map.getZoom() < MIN_BUILDING_ZOOM ? 'zoomIn' : 'empty');
      return;
    }
    const store = useProjectStore.getState();
    const zones = store.doc.elements.filter((x) => x.type === 'zone').length;
    const zone = createZone({
      geometry: fullGeometry(map, hit),
      origin: 'osm',
      color: nextZoneColor(zones),
      name: hit.name,
    });
    store.addElement(zone);
    const ui = useEditorUi.getState();
    ui.markDrawFinished();
    ui.setTool({ kind: 'select' });
    ui.select(zone.id);
    setPreview(null);
  });

  useEffect(() => {
    const map = current?.getMap();
    if (!map || !active) return;
    let frame = 0;
    const move = (e: MapMouseEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => onMove(e));
    };
    const click = (e: MapMouseEvent) => onClick(e);
    const leave = () => setPreview(null);
    map.on('mousemove', move);
    map.on('click', click);
    map.on('mouseout', leave);
    return () => {
      cancelAnimationFrame(frame);
      map.off('mousemove', move);
      map.off('click', click);
      map.off('mouseout', leave);
      setPreview(null);
    };
  }, [current, active]);

  const data = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: preview && active ? [{ type: 'Feature', properties: {}, geometry: preview }] : [],
    }),
    [preview, active],
  );

  return (
    <>
      <Source id={PREVIEW_SOURCE} type="geojson" data={data}>
        <Layer
          id={`${PREVIEW_SOURCE}-fill`}
          type="fill"
          paint={{ 'fill-color': '#1976d2', 'fill-opacity': 0.25 }}
        />
        <Layer
          id={`${PREVIEW_SOURCE}-line`}
          type="line"
          paint={{ 'line-color': '#1976d2', 'line-width': 2.5, 'line-dasharray': [2, 1] }}
        />
      </Source>
      <Snackbar
        open={!!message}
        autoHideDuration={4000}
        onClose={() => setMessage(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="info" onClose={() => setMessage(null)}>
          {message && t(message)}
        </Alert>
      </Snackbar>
    </>
  );
}
