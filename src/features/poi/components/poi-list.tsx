'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import type { LngLatBounds, Map as MlMap } from 'maplibre-gl';
import { OMT_SOURCE, POI_LAYER_PREFIX } from '@/config/poi-categories';
import { useProjectStore, type HiddenPoi } from '@/stores/project';

const MAX_ROWS = 300;

/** POIs currently drawn on the map (only placed symbols: what the user actually sees). */
function renderedPois(map: MlMap): HiddenPoi[] {
  const layers = map
    .getStyle()
    .layers.map((l) => l.id)
    .filter((id) => id.startsWith(POI_LAYER_PREFIX) && id !== `${POI_LAYER_PREFIX}housenumbers`);
  const seen = new Map<number, HiddenPoi>();
  for (const f of map.queryRenderedFeatures({ layers })) {
    if (typeof f.id !== 'number' || seen.has(f.id) || f.geometry.type !== 'Point') continue;
    const p = f.properties ?? {};
    seen.set(f.id, {
      id: f.id,
      name: typeof p.name === 'string' ? p.name : undefined,
      kind: String(p.subclass ?? p.class ?? ''),
      lngLat: [f.geometry.coordinates[0], f.geometry.coordinates[1]],
    });
  }
  return [...seen.values()];
}

/**
 * Every POI of the loaded tiles inside the view, including those the map does not draw because
 * they collide with others (they would pop up once their neighbours are hidden).
 */
function allPoisIn(map: MlMap, bounds: LngLatBounds): HiddenPoi[] {
  const seen = new Map<number, HiddenPoi>();
  for (const f of map.querySourceFeatures(OMT_SOURCE, { sourceLayer: 'poi' })) {
    if (typeof f.id !== 'number' || seen.has(f.id) || f.geometry.type !== 'Point') continue;
    const [lng, lat] = f.geometry.coordinates;
    if (!bounds.contains([lng, lat])) continue;
    const p = f.properties ?? {};
    seen.set(f.id, {
      id: f.id,
      name: typeof p.name === 'string' ? p.name : undefined,
      kind: String(p.subclass ?? p.class ?? ''),
      lngLat: [lng, lat],
    });
  }
  return [...seen.values()];
}

/** Per-POI visibility for the visible area, with show/hide all. */
export function PoiList({ mapId = 'main' }: { mapId?: string }) {
  const t = useTranslations('poi.list');
  const maps = useMap();
  const hidden = useProjectStore((s) => s.doc.hiddenPois);
  const setHidden = useProjectStore((s) => s.setPoisHidden);
  const [shown, setShown] = useState<HiddenPoi[]>([]);
  const [bounds, setBounds] = useState<LngLatBounds | null>(null);

  useEffect(() => {
    const map = maps[mapId]?.getMap();
    if (!map) return;
    const update = () => {
      try {
        setShown(renderedPois(map));
        setBounds(map.getBounds());
      } catch {
        /* style reloading */
      }
    };
    update();
    // idle = after any pan/zoom/style change has finished rendering.
    map.on('idle', update);
    return () => {
      map.off('idle', update);
    };
  }, [maps, mapId]);

  const hiddenIds = useMemo(() => new Set(hidden.map((p) => p.id)), [hidden]);
  const rows = useMemo(() => {
    const inView = hidden.filter((p) => bounds?.contains(p.lngLat));
    const all = new Map<number, HiddenPoi>();
    for (const p of [...shown, ...inView]) all.set(p.id, p);
    // Named points first (alphabetical), then unnamed ones by kind.
    return [...all.values()].sort(
      (a, b) =>
        Number(!a.name) - Number(!b.name) || (a.name ?? a.kind).localeCompare(b.name ?? b.kind),
    );
  }, [shown, hidden, bounds]);
  const outside = hidden.length - rows.filter((r) => hiddenIds.has(r.id)).length;
  const label = (p: HiddenPoi) => p.name ?? kindLabel(p.kind);

  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        {t('summary', {
          count: rows.length,
          hidden: rows.filter((r) => hiddenIds.has(r.id)).length,
        })}
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          variant="outlined"
          disabled={!rows.length}
          onClick={() => setHidden(rows, false)}
        >
          {t('showAll')}
        </Button>
        <Button
          size="small"
          variant="outlined"
          disabled={!rows.length}
          onClick={() => {
            const map = maps[mapId]?.getMap();
            setHidden(map ? [...rows, ...allPoisIn(map, map.getBounds())] : rows, true);
          }}
        >
          {t('hideAll')}
        </Button>
      </Stack>
      {rows.length > 0 && (
        <Box
          sx={{
            maxHeight: 320,
            overflowY: 'auto',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
          }}
        >
          <List dense disablePadding aria-label={t('label')}>
            {rows.slice(0, MAX_ROWS).map((p) => {
              const visible = !hiddenIds.has(p.id);
              return (
                <ListItem key={p.id} disablePadding>
                  <ListItemButton
                    onClick={() => setHidden([p], visible)}
                    onDoubleClick={() => maps[mapId]?.easeTo({ center: p.lngLat, duration: 600 })}
                    sx={{ py: 0 }}
                  >
                    <ListItemIcon sx={{ minWidth: 32 }}>
                      <Checkbox
                        edge="start"
                        size="small"
                        checked={visible}
                        tabIndex={-1}
                        disableRipple
                        slotProps={{ input: { 'aria-label': label(p) } }}
                      />
                    </ListItemIcon>
                    <ListItemText
                      primary={label(p)}
                      secondary={p.name ? kindLabel(p.kind) : undefined}
                      slotProps={{ primary: { noWrap: true, sx: { opacity: visible ? 1 : 0.5 } } }}
                    />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        </Box>
      )}
      {outside > 0 && (
        <Button size="small" onClick={() => setHidden(hidden, false)}>
          {t('restoreAll', { count: hidden.length })}
        </Button>
      )}
    </Stack>
  );
}

/** "drinking_water" -> "Drinking water" (OpenMapTiles classes are English identifiers). */
function kindLabel(kind: string): string {
  const s = kind.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
