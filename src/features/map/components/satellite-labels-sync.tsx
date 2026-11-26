'use client';

import { effectiveBasemap } from '@/config/basemaps';
import { setLayoutIfChanged, useMapStyleEffect } from '@/hooks/use-map-style-effect';
import { useProjectStore } from '@/stores/project';
import { OMT_SOURCE } from '@/config/poi-categories';

/**
 * Over satellite imagery, the "labels" switch hides the base style's labels that are not
 * controlled by a POI category (cities, water names, road shields…). Render inside <Map>.
 */
export function SatelliteLabelsSync({ managed }: { managed: ReadonlySet<string> }) {
  const satellite = useProjectStore((s) => effectiveBasemap(s.doc.basemap) === 'satellite');
  const show = useProjectStore((s) => s.doc.satelliteLabels);
  useMapStyleEffect(
    (map) => {
      if (!satellite) return;
      // Layer metadata is not reliable here: a runtime basemap switch applies the style as a
      // diff, which keeps the old metadata. Base labels = vector symbol layers that aren't ours.
      for (const layer of map.getStyle().layers) {
        if (layer.type !== 'symbol' || !('source' in layer) || layer.source !== OMT_SOURCE)
          continue;
        if (layer.id.startsWith('ev-') || managed.has(layer.id)) continue;
        setLayoutIfChanged(map, layer.id, 'visibility', show ? 'visible' : 'none');
      }
    },
    [satellite, show, managed],
  );
  return null;
}
