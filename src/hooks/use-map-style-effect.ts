'use client';

import { useEffect, useEffectEvent } from 'react';
import type { Map as MlMap } from 'maplibre-gl';
import { useMap } from '@vis.gl/react-maplibre';

/**
 * Run an imperative style mutation now, whenever deps change, and again after every
 * style reload (basemap switch), which wipes runtime changes.
 * Must be used inside <Map>.
 */
export function useMapStyleEffect(apply: (map: MlMap) => void, deps: unknown[]) {
  const { current } = useMap();
  const applyLatest = useEffectEvent((map: MlMap) => apply(map));

  useEffect(() => {
    const map = current?.getMap();
    if (!map) return;
    // isStyleLoaded() also waits for every tile (slow with raster imagery): instead apply as soon
    // as the style exists, and again on each style change. Setters are idempotent.
    const run = () => {
      try {
        if (map.getStyle()) applyLatest(map);
      } catch {
        /* style not parsed yet: styledata will call us again */
      }
    };
    run();
    map.on('styledata', run);
    return () => {
      map.off('styledata', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, ...deps]);
}

/** Set a layout property only when it differs (avoids redundant style events). */
export function setLayoutIfChanged(map: MlMap, layerId: string, prop: string, value: unknown) {
  if (!map.getLayer(layerId)) return;
  if (map.getLayoutProperty(layerId, prop as never) !== value) {
    map.setLayoutProperty(layerId, prop as never, value as never);
  }
}

export function setPaintIfChanged(map: MlMap, layerId: string, prop: string, value: unknown) {
  if (!map.getLayer(layerId)) return;
  if (map.getPaintProperty(layerId, prop as never) !== value) {
    map.setPaintProperty(layerId, prop as never, value as never);
  }
}

/** Run `cb` once the current style is fully loaded (now, or after a style switch). */
export function whenStyleReady(map: MlMap, cb: () => void): () => void {
  if (map.isStyleLoaded()) {
    cb();
    return () => {};
  }
  let done = false;
  const check = () => {
    if (done || !map.isStyleLoaded()) return;
    done = true;
    off();
    cb();
  };
  const off = () => {
    map.off('styledata', check);
    map.off('idle', check);
  };
  map.on('styledata', check);
  map.on('idle', check);
  return () => {
    done = true;
    off();
  };
}
