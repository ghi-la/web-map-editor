'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Map as MlMap } from 'maplibre-gl';
import type { Route } from '@/stores/project';
import { autoName, placesOnMap, type Place } from '../lib/nearby-places';
import { waypointNamesOf } from '../lib/waypoints';

/**
 * Automatic names found so far, by position. Tiles are dropped when zooming out or panning
 * away; remembering what was found keeps names from flickering back to "Waypoint n".
 */
const autoNameCache = new Map<string, string>();
const posKey = (p: readonly number[]) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;

/** Named places of the loaded basemap tiles, refreshed whenever the map settles. */
export function useMapPlaces(map: MlMap | undefined): Place[] {
  const [places, setPlaces] = useState<Place[]>([]);
  useEffect(() => {
    if (!map) return;
    const update = () => {
      try {
        setPlaces(placesOnMap(map));
      } catch {
        /* style reloading */
      }
    };
    update();
    map.on('idle', update);
    return () => {
      map.off('idle', update);
    };
  }, [map]);
  return places;
}

export type WaypointLabel = {
  /** What to show: custom name, else nearest place, else start/end/"Waypoint n". */
  name: string;
  /** Start / End / Waypoint n. */
  role: string;
  custom: boolean;
  /** The name comes from a nearby place or the user (not the generic role). */
  named: boolean;
};

export function useWaypointLabels(route: Route, places: Place[]): WaypointLabel[] {
  const t = useTranslations('routes.waypoints');
  return useMemo(() => {
    const wps = route.waypoints ?? [];
    const custom = waypointNamesOf(route);
    return wps.map((w, i) => {
      const role = i === 0 ? t('start') : i === wps.length - 1 ? t('end') : t('via', { n: i });
      const key = posKey(w);
      const found = autoName(places, w);
      if (found) autoNameCache.set(key, found);
      const auto = found ?? autoNameCache.get(key);
      const name = custom[i] ?? auto;
      return { name: name ?? role, role, custom: !!custom[i], named: !!name };
    });
  }, [route, places, t]);
}
