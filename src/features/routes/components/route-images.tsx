'use client';

import { useEffect } from 'react';
import { useMap } from '@vis.gl/react-maplibre';
import { registerArrowImages } from '../lib/arrow-images';

/** Provides the arrow icons used by route layers. Render once inside <Map>. */
export function RouteImages() {
  const { current } = useMap();
  useEffect(() => {
    const map = current?.getMap();
    if (!map) return;
    return registerArrowImages(map);
  }, [current]);
  return null;
}
