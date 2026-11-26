'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { StyleSpecification } from 'maplibre-gl';
import { basemapStyleUrl } from '@/config/basemaps';
import type { Basemap } from '@/stores/project';
import { buildEditorStyle } from '../lib/build-style';

export function useBasemapStyle(basemap: Basemap) {
  return useQuery({
    queryKey: ['basemap-style', basemap],
    queryFn: async ({ signal }) => {
      const res = await fetch(basemapStyleUrl(basemap), { signal });
      if (!res.ok) throw new Error(`Style ${basemap}: HTTP ${res.status}`);
      return buildEditorStyle((await res.json()) as StyleSpecification);
    },
    staleTime: Infinity,
    gcTime: Infinity,
    placeholderData: keepPreviousData,
  });
}
