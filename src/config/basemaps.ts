import { clientEnv } from '@/config/env.client';
import type { Basemap } from '@/stores/project';

export function basemapStyleUrl(basemap: Basemap): string {
  return clientEnv.NEXT_PUBLIC_BASEMAP_STYLE_URL.replace('{name}', basemap);
}

export const ATTRIBUTION_TEXT = '© OpenStreetMap contributors · © OpenFreeMap · © OpenMapTiles';
