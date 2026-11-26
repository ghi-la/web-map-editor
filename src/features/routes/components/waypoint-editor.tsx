'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Layer, Marker, Source, useMap } from '@vis.gl/react-maplibre';
import type { MapLayerMouseEvent, MapMouseEvent } from 'maplibre-gl';
import { elementLayerId } from '@/lib/element-layers';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type LngLat, type Route } from '@/stores/project';
import { snapToStreet } from '../api/routing-client';
import { insertWaypoint, legIndexAt, moveWaypoint, removeWaypoint } from '../lib/waypoints';
import { WaypointDot } from './waypoint-dot';
import { useMapPlaces, useWaypointLabels } from '../hooks/use-waypoint-names';

const PREVIEW = 'ev-waypoint-preview';

type Drag =
  { kind: 'move'; index: number; at: LngLat } | { kind: 'insert'; leg: number; at: LngLat };

/** Waypoint handles for the selected snapped route: drag to move, drag the line to insert. */
export function WaypointEditor({ route }: { route: Route }) {
  const t = useTranslations('routes.waypoints');
  const { current } = useMap();
  const qc = useQueryClient();
  const [drag, setDrag] = useState<Drag | null>(null);
  const wps = useMemo(() => route.waypoints ?? [], [route.waypoints]);
  const profile = route.profile ?? 'foot';
  const editable = !route.locked && route.visible;
  const labels = useWaypointLabels(route, useMapPlaces(current?.getMap()));

  const commitMove = async (index: number, raw: LngLat) => {
    const p = await snapToStreet(qc, profile, raw);
    setDrag(null);
    useProjectStore
      .getState()
      .updateElement<Route>(route.id, (r) => moveWaypoint(r, index, p).route);
  };

  const remove = (index: number) => {
    const edit = removeWaypoint(route, index);
    if (edit) useProjectStore.getState().updateElement<Route>(route.id, () => edit.route);
  };

  // Drag on the route line inserts a waypoint in that leg.
  const onLineDown = useEffectEvent((e: MapLayerMouseEvent) => {
    if (!editable || useEditorUi.getState().tool.kind !== 'select') return;
    // Grabbing a waypoint marker drags the marker, not the line underneath.
    if ((e.originalEvent.target as HTMLElement | null)?.closest('.maplibregl-marker')) return;
    const map = e.target;
    e.preventDefault(); // no map panning for this gesture
    const start = e.point;
    const leg = legIndexAt(route, [e.lngLat.lng, e.lngLat.lat]);
    let moved = false;
    const onMove = (ev: MapMouseEvent) => {
      if (!moved && Math.hypot(ev.point.x - start.x, ev.point.y - start.y) < 4) return;
      moved = true;
      setDrag({ kind: 'insert', leg, at: [ev.lngLat.lng, ev.lngLat.lat] });
    };
    const onUp = async (ev: MapMouseEvent) => {
      map.off('mousemove', onMove);
      if (!moved) return;
      useEditorUi.getState().markDrawFinished(); // the release must not change the selection
      const p = await snapToStreet(qc, profile, [ev.lngLat.lng, ev.lngLat.lat]);
      setDrag(null);
      useProjectStore
        .getState()
        .updateElement<Route>(route.id, (r) => insertWaypoint(r, leg, p).route);
    };
    map.on('mousemove', onMove);
    map.once('mouseup', (ev) => void onUp(ev));
  });

  useEffect(() => {
    const map = current?.getMap();
    if (!map) return;
    const layers = [elementLayerId(route.id, 'line'), elementLayerId(route.id, 'casing')];
    const handler = (e: MapLayerMouseEvent) => onLineDown(e);
    map.on('mousedown', layers, handler);
    return () => {
      map.off('mousedown', layers, handler);
    };
  }, [current, route.id]);

  const preview = useMemo<GeoJSON.FeatureCollection>(() => {
    if (!drag) return { type: 'FeatureCollection', features: [] };
    const neighbours =
      drag.kind === 'move'
        ? [wps[drag.index - 1], wps[drag.index + 1]]
        : [wps[drag.leg], wps[drag.leg + 1]];
    return {
      type: 'FeatureCollection',
      features: neighbours
        .filter((n): n is LngLat => !!n)
        .map((n) => ({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [n, drag.at] },
        })),
    };
  }, [drag, wps]);

  if (!route.visible) return null;

  return (
    <>
      <Source id={PREVIEW} type="geojson" data={preview}>
        <Layer
          id={PREVIEW}
          type="line"
          paint={{
            'line-color': route.style.color,
            'line-width': 3,
            'line-dasharray': [1.5, 1.5],
            'line-opacity': 0.9,
          }}
        />
      </Source>
      {drag?.kind === 'insert' && (
        <Marker longitude={drag.at[0]} latitude={drag.at[1]} anchor="center">
          <WaypointDot role="via" color={route.style.color} dragging />
        </Marker>
      )}
      {wps.map((w, i) => {
        const role = i === 0 ? 'start' : i === wps.length - 1 ? 'end' : 'via';
        const { name, role: roleLabel, named } = labels[i] ?? { name: '', role: '', named: false };
        const label = named ? `${roleLabel}: ${name}` : name;
        // Controlled marker: follow the drag, then the snapped result.
        const pos = drag?.kind === 'move' && drag.index === i ? drag.at : w;
        return (
          <Marker
            key={`${route.id}-${i}`}
            longitude={pos[0]}
            latitude={pos[1]}
            anchor="center"
            draggable={editable}
            onDrag={(e) => setDrag({ kind: 'move', index: i, at: [e.lngLat.lng, e.lngLat.lat] })}
            onDragEnd={(e) => void commitMove(i, [e.lngLat.lng, e.lngLat.lat])}
          >
            <div
              role="button"
              aria-label={`${label}. ${t('hint')}`}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (editable) remove(i);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                if (editable) remove(i);
              }}
            >
              <WaypointDot
                role={role}
                color={route.style.color}
                label={`${label} — ${t('hint')}`}
                dragging={drag?.kind === 'move' && drag.index === i}
              />
            </div>
          </Marker>
        );
      })}
    </>
  );
}
