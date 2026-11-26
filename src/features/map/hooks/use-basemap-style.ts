'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { StyleSpecification } from 'maplibre-gl';
import { basemapStyleUrl, effectiveBasemap, SATELLITE } from '@/config/basemaps';
import type { Basemap } from '@/stores/project';
import { buildEditorStyle } from '../lib/build-style';

export function useBasemapStyle(requested: Basemap) {
  const locale = useLocale();
  const basemap = effectiveBasemap(requested);
  return useQuery({
    queryKey: ['basemap-style', basemap, locale],
    queryFn: async ({ signal }) => {
      const res = await fetch(basemapStyleUrl(basemap), { signal });
      if (!res.ok) throw new Error(`Style ${basemap}: HTTP ${res.status}`);
      const style = (await res.json()) as StyleSpecification;
      return buildEditorStyle(
        style,
        locale,
        basemap === 'satellite' ? (SATELLITE ?? undefined) : undefined,
      );
    },
    staleTime: Infinity,
    gcTime: Infinity,
    placeholderData: keepPreviousData,
  });
}
