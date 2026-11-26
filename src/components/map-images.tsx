'use client';

import { useEffect } from 'react';
import { useMap } from '@vis.gl/react-maplibre';
import { registerArrowImages } from '@/lib/map-images';

/** Provides the shared icons (route arrows, connector heads). Render once inside <Map>. */
export function MapImages() {
  const { current } = useMap();
  useEffect(() => {
    const map = current?.getMap();
    if (!map) return;
    return registerArrowImages(map);
  }, [current]);
  return null;
}
