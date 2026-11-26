'use client';

import { useEffect } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useProjectStore, type LngLat, type Route } from '@/stores/project';
import { fetchLeg } from '../api/routing-client';
import { useRoutingStatus } from '../stores/routing-status';
import { applyLegResult, normalizeLegs, unroutedLegs } from '../lib/waypoints';

const inFlight = new Set<string>();

/**
 * Applies results without creating undo steps: undoing an edit restores the full previous
 * document, and redoing it brings back placeholder legs that this component routes again
 * (cached, so instant).
 */
function untracked(fn: () => void) {
  const temporal = useProjectStore.temporal.getState();
  const wasTracking = temporal.isTracking;
  if (wasTracking) temporal.pause();
  try {
    fn();
  } finally {
    if (wasTracking) temporal.resume();
  }
}

function routeLeg(qc: QueryClient, route: Route, i: number) {
  const profile = route.profile ?? 'foot';
  const wps = route.waypoints ?? [];
  const a = wps[i] as LngLat | undefined;
  const b = wps[i + 1] as LngLat | undefined;
  if (!a || !b) return;
  const key = `${route.id}|${profile}|${a}|${b}`;
  if (inFlight.has(key)) return;
  inFlight.add(key);
  const status = useRoutingStatus.getState();
  status.setPending(route.id, 1);
  fetchLeg(qc, profile, a, b)
    .then((res) => res.legs[0] ?? null)
    .catch(() => null)
    .then((leg) => {
      untracked(() =>
        useProjectStore.getState().updateElement<Route>(route.id, (r) => {
          if (r.type !== 'route' || (r.profile ?? 'foot') !== profile) return r;
          return applyLegResult(r, a, b, leg) ?? r;
        }),
      );
    })
    .finally(() => {
      inFlight.delete(key);
      useRoutingStatus.getState().setPending(route.id, -1);
    });
}

function sync(qc: QueryClient) {
  const { doc, updateElement } = useProjectStore.getState();
  for (const el of doc.elements) {
    if (el.type !== 'route' || el.mode !== 'snapped') continue;
    let route = el;
    const normalized = normalizeLegs(route);
    if (normalized.route !== route) {
      untracked(() => updateElement(route.id, () => normalized.route));
      route = normalized.route;
    }
    const legs = new Set([...unroutedLegs(route), ...useRoutingStatus.getState().take(route.id)]);
    for (const i of legs) routeLeg(qc, route, i);
  }
}

/** Watches snapped routes and computes every leg that needs routing. Render once. */
export function RoutingSync() {
  const qc = useQueryClient();
  useEffect(() => {
    sync(qc);
    const unsubDoc = useProjectStore.subscribe((s, prev) => {
      if (s.doc.elements !== prev.doc.elements) sync(qc);
    });
    const unsubQueue = useRoutingStatus.subscribe((s, prev) => {
      if (s.queued !== prev.queued && Object.keys(s.queued).length) sync(qc);
    });
    return () => {
      unsubDoc();
      unsubQueue();
    };
  }, [qc]);
  return null;
}
