'use client';

import { useState, type ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { useTranslations } from 'next-intl';
import {
  Map,
  NavigationControl,
  ScaleControl,
  type ViewStateChangeEvent,
} from '@vis.gl/react-maplibre';
import { configureMaplibre } from '@/lib/maplibre';
import { useProjectStore } from '@/stores/project';
import { useBasemapStyle } from '../hooks/use-basemap-style';
import { BasemapVeil } from './basemap-veil';
import { SatelliteLabelsSync } from './satellite-labels-sync';
import { POI_STYLE_LAYER_IDS } from '@/config/poi-categories';

export const MAIN_MAP_ID = 'main';

configureMaplibre();

type MapCanvasProps = {
  children?: ReactNode;
  cursor?: string;
  interactiveLayerIds?: string[];
  onClick?: React.ComponentProps<typeof Map>['onClick'];
  onMouseMove?: React.ComponentProps<typeof Map>['onMouseMove'];
  onMouseLeave?: React.ComponentProps<typeof Map>['onMouseLeave'];
  doubleClickZoom?: boolean;
};

export function MapCanvas({ children, ...rest }: MapCanvasProps) {
  const t = useTranslations('map');
  const basemap = useProjectStore((s) => s.doc.basemap);
  const setView = useProjectStore((s) => s.setView);
  // The camera is uncontrolled: we only read the persisted view once, at mount.
  const [initialView] = useState(() => useProjectStore.getState().view);
  const style = useBasemapStyle(basemap);

  const onMoveEnd = (e: ViewStateChangeEvent) => {
    const { longitude, latitude, zoom, bearing, pitch } = e.viewState;
    setView({ center: [longitude, latitude], zoom, bearing, pitch });
  };

  if (style.isError && !style.data) {
    return (
      <Box sx={{ p: 4 }}>
        <Alert
          severity="error"
          action={<Button onClick={() => style.refetch()}>{t('retry')}</Button>}
        >
          {t('styleError')}
        </Alert>
      </Box>
    );
  }
  if (!style.data) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', height: '100%' }}>
        <CircularProgress aria-label={t('loading')} />
      </Box>
    );
  }

  return (
    <Map
      id={MAIN_MAP_ID}
      initialViewState={{
        longitude: initialView.center[0],
        latitude: initialView.center[1],
        zoom: initialView.zoom,
        bearing: initialView.bearing,
        pitch: initialView.pitch,
      }}
      mapStyle={style.data}
      onMoveEnd={onMoveEnd}
      onLoad={(e) => {
        // Debug/E2E handle: dev server, or builds made for E2E (NEXT_PUBLIC_E2E=1) only.
        if (process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_E2E === '1') {
          (window as unknown as { __evMap?: unknown }).__evMap = e.target;
        }
      }}
      style={{ width: '100%', height: '100%' }}
      attributionControl={{ compact: false }}
      {...rest}
    >
      <NavigationControl position="bottom-right" visualizePitch />
      <ScaleControl position="bottom-left" />
      <BasemapVeil />
      <SatelliteLabelsSync managed={POI_STYLE_LAYER_IDS} />
      {children}
    </Map>
  );
}
