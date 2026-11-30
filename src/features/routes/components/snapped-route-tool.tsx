'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { Marker, useMap } from '@vis.gl/react-maplibre';
import type { MapMouseEvent } from 'maplibre-gl';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type LngLat, type Route, type RouteProfile } from '@/stores/project';
import { snapToStreet } from '../api/routing-client';
import { createRoute } from '../lib/route-ops';
import { appendWaypoint, straightLeg } from '../lib/waypoints';
import { WaypointDot } from './waypoint-dot';

type Props = { active: boolean; color: string; profile: RouteProfile };

/**
 * "Follow streets" drawing: each click adds a waypoint snapped to the street network and the
 * leg from the previous one is routed by RoutingSync. Esc or double-click finishes.
 * With `extendId` on the tool, clicks add stops at the end of that existing route.
 */
export function SnappedRouteTool({ active, color, profile }: Props) {
  const { current } = useMap();
  const qc = useQueryClient();
  const [first, setFirst] = useState<LngLat | null>(null);
  const [snapping, setSnapping] = useState(false);
  const draftId = useRef<string | null>(null);
  const lastClick = useRef<{ x: number; y: number; t: number } | null>(null);
  const extendId = useEditorUi((s) =>
    s.tool.kind === 'route' && s.tool.mode === 'snapped' ? s.tool.extendId : undefined,
  );

  // Starting/stopping the tool resets the draft.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    setFirst(null);
  }
  // Extending an existing route: every click appends to it, like a route being drawn.
  useEffect(() => {
    draftId.current = active ? (extendId ?? null) : null;
  }, [active, extendId]);
  // The route being extended was deleted (or undone away): stop instead of starting a new one.
  const extendGone = useProjectStore(
    (s) => !!extendId && !s.doc.elements.some((x) => x.id === extendId),
  );
  useEffect(() => {
    if (active && extendGone) useEditorUi.getState().setTool({ kind: 'select' });
  }, [active, extendGone]);

  const onClick = useEffectEvent(async (e: MapMouseEvent) => {
    // Ignore the second click of a double-click (it finishes the route instead).
    const prev = lastClick.current;
    lastClick.current = { x: e.point.x, y: e.point.y, t: Date.now() };
    if (prev && Date.now() - prev.t < 350 && Math.hypot(prev.x - e.point.x, prev.y - e.point.y) < 6)
      return;

    setSnapping(true);
    const p = await snapToStreet(qc, profile, [e.lngLat.lng, e.lngLat.lat]);
    setSnapping(false);
    const store = useProjectStore.getState();
    const ui = useEditorUi.getState();

    const draft = draftId.current
      ? store.doc.elements.find((x): x is Route => x.id === draftId.current && x.type === 'route')
      : undefined;
    if (draft) {
      store.updateElement<Route>(draft.id, (r) => appendWaypoint(r, p).route);
      return;
    }
    if (!first) {
      setFirst(p);
      return;
    }
    const route = createRoute({
      mode: 'snapped',
      profile,
      color,
      waypoints: [first, p],
      legs: [straightLeg(first, p)],
      geometry: straightLeg(first, p),
    });
    store.addElement(route);
    draftId.current = route.id;
    setFirst(null);
    ui.select(route.id);
  });

  const onDblClick = useEffectEvent(() => {
    const ui = useEditorUi.getState();
    ui.markDrawFinished();
    ui.setTool({ kind: 'select' });
    if (draftId.current) ui.select(draftId.current);
  });

  useEffect(() => {
    const map = current?.getMap();
    if (!map || !active) return;
    const click = (e: MapMouseEvent) => void onClick(e);
    const dbl = (e: MapMouseEvent) => {
      e.preventDefault();
      onDblClick();
    };
    map.on('click', click);
    map.on('dblclick', dbl);
    return () => {
      map.off('click', click);
      map.off('dblclick', dbl);
    };
  }, [current, active]);

  return (
    <>
      {active && first && (
        <Marker longitude={first[0]} latitude={first[1]} anchor="center">
          <WaypointDot role="start" color={color} />
        </Marker>
      )}
      {active && snapping && (
        <Box
          sx={{
            position: 'absolute',
            top: 56,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 3,
          }}
        >
          <CircularProgress size={20} />
        </Box>
      )}
    </>
  );
}
