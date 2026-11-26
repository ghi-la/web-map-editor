'use client';

import { setPaintIfChanged, useMapStyleEffect } from '@/hooks/use-map-style-effect';
import { useProjectStore } from '@/stores/project';
import { VEIL_LAYER, VEIL_OPACITY } from '../lib/build-style';

/** Applies the "dim basemap" option to the veil layer inserted by buildEditorStyle. */
export function BasemapVeil() {
  const dim = useProjectStore((s) => s.doc.dimBasemap);
  useMapStyleEffect(
    (map) => setPaintIfChanged(map, VEIL_LAYER, 'fill-opacity', dim ? VEIL_OPACITY : 0),
    [dim],
  );
  return null;
}
