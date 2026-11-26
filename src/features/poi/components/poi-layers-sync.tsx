'use client';

import type { FilterSpecification } from 'maplibre-gl';
import { effectiveBasemap } from '@/config/basemaps';
import { POI_CATEGORY_DEFS, poiLayerIds } from '@/config/poi-categories';
import { setLayoutIfChanged, useMapStyleEffect } from '@/hooks/use-map-style-effect';
import { POI_CATEGORIES, useProjectStore } from '@/stores/project';

/** Mirrors the project's POI toggles (categories and single hidden POIs) onto the map. */
export function PoiLayersSync() {
  const poi = useProjectStore((s) => s.doc.poi);
  const hiddenPois = useProjectStore((s) => s.doc.hiddenPois);
  // "No labels" over satellite hides POIs too: a clean photo.
  const hideAll = useProjectStore(
    (s) => effectiveBasemap(s.doc.basemap) === 'satellite' && !s.doc.satelliteLabels,
  );
  useMapStyleEffect(
    (map) => {
      const ids = hiddenPois.map((p) => p.id);
      for (const category of POI_CATEGORIES) {
        const visibility = poi[category] && !hideAll ? 'visible' : 'none';
        for (const id of poiLayerIds(category))
          setLayoutIfChanged(map, id, 'visibility', visibility);

        const def = POI_CATEGORY_DEFS[category];
        if (def.kind !== 'custom') continue;
        for (const layer of def.layers) {
          if (!map.getLayer(layer.id) || !('filter' in layer) || !layer.filter) continue;
          const filter = (
            ids.length
              ? ['all', layer.filter, ['!', ['in', ['id'], ['literal', ids]]]]
              : layer.filter
          ) as FilterSpecification;
          if (JSON.stringify(map.getFilter(layer.id)) !== JSON.stringify(filter)) {
            map.setFilter(layer.id, filter);
          }
        }
      }
    },
    [poi, hideAll, hiddenPois],
  );
  return null;
}
