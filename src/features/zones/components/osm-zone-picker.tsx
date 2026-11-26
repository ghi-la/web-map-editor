'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Snackbar,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Layer, Source, useMap } from '@vis.gl/react-maplibre';
import type { MapMouseEvent } from 'maplibre-gl';
import type { MultiPolygon, Polygon } from 'geojson';
import { apiGet } from '@/lib/api-client';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore } from '@/stores/project';
import { OsmCandidatesResponseSchema, type OsmCandidate } from '@/types/api';
import { createZone, nextZoneColor } from '../lib/zone-factory';
import { formatArea, kindKey, tileFootprintAt } from '../lib/osm';

type PickState =
  | { status: 'idle' }
  | { status: 'loading'; x: number; y: number }
  | { status: 'choose'; x: number; y: number; candidates: OsmCandidate[] }
  | { status: 'empty' | 'error'; footprint: Polygon | MultiPolygon | null };

const PREVIEW_SOURCE = 'ev-osm-preview';

export function OsmZonePicker({ active }: { active: boolean }) {
  const t = useTranslations('zones.osm');
  const { current } = useMap();
  const queryClient = useQueryClient();
  const [state, setState] = useState<PickState>({ status: 'idle' });
  const [preview, setPreview] = useState<Polygon | MultiPolygon | null>(null);

  const addZone = (
    geometry: Polygon | MultiPolygon,
    extra: { name?: string; osmRef?: Parameters<typeof createZone>[0]['osmRef'] },
  ) => {
    const store = useProjectStore.getState();
    const zones = store.doc.elements.filter((e) => e.type === 'zone').length;
    const zone = createZone({ geometry, origin: 'osm', color: nextZoneColor(zones), ...extra });
    store.addElement(zone);
    const ui = useEditorUi.getState();
    ui.markDrawFinished();
    ui.setTool({ kind: 'select' });
    ui.select(zone.id);
    setPreview(null);
    setState({ status: 'idle' });
  };

  const pickCandidate = (c: OsmCandidate) =>
    addZone(c.geometry, {
      name: c.name,
      osmRef: { type: c.osmType, id: c.osmId, tags: c.tags },
    });

  const onMapClick = useEffectEvent(async (e: MapMouseEvent) => {
    if (state.status === 'loading') return;
    const footprint = tileFootprintAt(e.target, e.point);
    setPreview(footprint);
    setState({ status: 'loading', x: e.point.x, y: e.point.y });
    const lat = Math.round(e.lngLat.lat * 1e5) / 1e5;
    const lon = Math.round(e.lngLat.lng * 1e5) / 1e5;
    try {
      const { candidates } = await queryClient.fetchQuery({
        queryKey: ['overpass', lat, lon],
        queryFn: ({ signal }) =>
          apiGet('/api/overpass', { lat, lon }, OsmCandidatesResponseSchema, signal),
        staleTime: Infinity,
        retry: 1,
      });
      if (candidates.length === 0) {
        setState({ status: 'empty', footprint });
      } else if (candidates.length === 1) {
        pickCandidate(candidates[0]);
      } else {
        setPreview(candidates[0].geometry);
        setState({ status: 'choose', x: e.point.x, y: e.point.y, candidates });
      }
    } catch {
      setState({ status: 'error', footprint });
    }
  });

  useEffect(() => {
    const map = current?.getMap();
    if (!map || !active) return;
    const handler = (e: MapMouseEvent) => void onMapClick(e);
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [current, active]);

  // Leaving the tool cancels any pending pick.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) {
      setState({ status: 'idle' });
      setPreview(null);
    }
  }

  const previewData = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: preview ? [{ type: 'Feature', properties: {}, geometry: preview }] : [],
    }),
    [preview],
  );

  const container = current?.getContainer();
  const rect = container?.getBoundingClientRect();
  const closeMenu = () => {
    setState({ status: 'idle' });
    setPreview(null);
  };

  return (
    <>
      <Source id={PREVIEW_SOURCE} type="geojson" data={previewData}>
        <Layer
          id={`${PREVIEW_SOURCE}-fill`}
          type="fill"
          paint={{ 'fill-color': '#1976d2', 'fill-opacity': 0.2 }}
        />
        <Layer
          id={`${PREVIEW_SOURCE}-line`}
          type="line"
          paint={{ 'line-color': '#1976d2', 'line-width': 2.5, 'line-dasharray': [2, 1] }}
        />
      </Source>

      {state.status === 'loading' && (
        <Box
          role="status"
          aria-label={t('loading')}
          sx={{
            position: 'absolute',
            left: state.x - 14,
            top: state.y - 14,
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          <CircularProgress size={28} />
        </Box>
      )}

      <Menu
        open={state.status === 'choose' && !!rect}
        onClose={closeMenu}
        anchorReference="anchorPosition"
        anchorPosition={
          state.status === 'choose' && rect
            ? { top: rect.top + state.y, left: rect.left + state.x }
            : undefined
        }
        slotProps={{ list: { dense: true, 'aria-label': t('choose') } }}
      >
        <ListSubheader>{t('choose')}</ListSubheader>
        {state.status === 'choose' &&
          state.candidates.map((c) => (
            <MenuItem
              key={`${c.osmType}${c.osmId}`}
              onClick={() => pickCandidate(c)}
              onMouseEnter={() => setPreview(c.geometry)}
              onFocus={() => setPreview(c.geometry)}
            >
              <ListItemText
                primary={c.name ?? t(`kinds.${kindKey(c.kind)}`)}
                secondary={`${c.name ? `${t(`kinds.${kindKey(c.kind)}`)} · ` : ''}${formatArea(c.areaM2)}`}
              />
            </MenuItem>
          ))}
      </Menu>

      <Snackbar
        open={state.status === 'empty' || state.status === 'error'}
        onClose={(_, reason) => reason !== 'clickaway' && closeMenu()}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={state.status === 'error' ? 'warning' : 'info'}
          onClose={closeMenu}
          action={
            (state.status === 'empty' || state.status === 'error') && state.footprint ? (
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  const fp = 'footprint' in state ? state.footprint : null;
                  if (fp) addZone(fp, {});
                }}
              >
                {t('useFootprint')}
              </Button>
            ) : undefined
          }
        >
          {state.status === 'error' ? t('error') : t('empty')}
        </Alert>
      </Snackbar>
    </>
  );
}
