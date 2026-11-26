'use client';

import { poiLayerIds } from '@/config/poi-categories';
import { setLayoutIfChanged, useMapStyleEffect } from '@/hooks/use-map-style-effect';
import { POI_CATEGORIES, useProjectStore } from '@/stores/project';

/** Mirrors the project's POI toggles onto the map layers. Render inside <Map>. */
export function PoiLayersSync() {
  const poi = useProjectStore((s) => s.doc.poi);
  useMapStyleEffect(
    (map) => {
      for (const category of POI_CATEGORIES) {
        const visibility = poi[category] ? 'visible' : 'none';
        for (const id of poiLayerIds(category))
          setLayoutIfChanged(map, id, 'visibility', visibility);
      }
    },
    [poi],
  );
  return null;
}
