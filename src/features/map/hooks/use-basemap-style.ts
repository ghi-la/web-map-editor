'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { StyleSpecification } from 'maplibre-gl';
import { basemapStyleUrl } from '@/config/basemaps';
import type { Basemap } from '@/stores/project';
import { buildEditorStyle } from '../lib/build-style';

export function useBasemapStyle(basemap: Basemap) {
  const locale = useLocale();
  return useQuery({
    queryKey: ['basemap-style', basemap, locale],
    queryFn: async ({ signal }) => {
      const res = await fetch(basemapStyleUrl(basemap), { signal });
      if (!res.ok) throw new Error(`Style ${basemap}: HTTP ${res.status}`);
      return buildEditorStyle((await res.json()) as StyleSpecification, locale);
    },
    staleTime: Infinity,
    gcTime: Infinity,
    placeholderData: keepPreviousData,
  });
}
