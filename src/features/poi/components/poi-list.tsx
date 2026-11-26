'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Box,
  Button,
  Checkbox,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import type { LngLatBounds, Map as MlMap } from 'maplibre-gl';
import { OMT_SOURCE, POI_LAYER_PREFIX } from '@/config/poi-categories';
import { useProjectStore, type HiddenPoi } from '@/stores/project';

const MAX_ROWS = 300;

/** Case- and accent-insensitive form for matching ("Città" ~ "citta"). */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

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
  const [query, setQuery] = useState('');
  const q = fold(query.trim());
  const matches = useMemo(
    () => (q ? rows.filter((p) => fold(`${p.name ?? ''} ${kindLabel(p.kind)}`).includes(q)) : rows),
    [rows, q],
  );
  const visibleRows = matches.slice(0, MAX_ROWS);
  const outside = hidden.length - rows.filter((r) => hiddenIds.has(r.id)).length;
  const label = (p: HiddenPoi) => p.name ?? kindLabel(p.kind);

  // Roving focus: a single row is in the tab order, arrows move between rows.
  const [active, setActive] = useState(0);
  const activeIndex = Math.min(active, Math.max(visibleRows.length - 1, 0));
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const focusRow = (i: number) => {
    const rowsEls = listRef.current?.querySelectorAll<HTMLElement>('[data-poi-row]');
    if (!rowsEls?.length) return;
    const next = Math.max(0, Math.min(i, rowsEls.length - 1));
    setActive(next);
    rowsEls[next].focus();
    rowsEls[next].scrollIntoView({ block: 'nearest' });
  };
  const onListKey = (e: KeyboardEvent, i: number, p: HiddenPoi) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusRow(i + 1),
      ArrowUp: () => (i === 0 ? searchRef.current?.focus() : focusRow(i - 1)),
      Home: () => focusRow(0),
      End: () => focusRow(visibleRows.length - 1),
      PageDown: () => focusRow(i + 10),
      PageUp: () => focusRow(i - 10),
      // ButtonBase already toggles on Enter/Space; "z" zooms like a double-click.
      z: () => maps[mapId]?.easeTo({ center: p.lngLat, duration: 600 }),
    };
    const action = keys[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  };
  // When filtering, the bulk actions apply to the matches only.
  const bulk = q ? matches : rows;

  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        {t('summary', {
          count: rows.length,
          hidden: rows.filter((r) => hiddenIds.has(r.id)).length,
        })}
      </Typography>
      {rows.length > 0 && (
        <TextField
          size="small"
          type="search"
          placeholder={t('search')}
          value={query}
          inputRef={searchRef}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && visibleRows.length) {
              e.preventDefault();
              focusRow(0);
            } else if (e.key === 'Enter' && visibleRows.length === 1) {
              // A single match: Enter toggles it straight from the search box.
              e.preventDefault();
              setHidden([visibleRows[0]], !hiddenIds.has(visibleRows[0].id));
            } else if (e.key === 'Escape' && query) {
              e.stopPropagation();
              setQuery('');
            }
          }}
          slotProps={{
            htmlInput: { 'aria-label': t('search'), 'aria-controls': 'poi-list' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      )}
      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          variant="outlined"
          disabled={!bulk.length}
          onClick={() => setHidden(bulk, false)}
        >
          {t('showAll')}
        </Button>
        <Button
          size="small"
          variant="outlined"
          disabled={!bulk.length}
          onClick={() => {
            const map = maps[mapId]?.getMap();
            setHidden(map && !q ? [...rows, ...allPoisIn(map, map.getBounds())] : bulk, true);
          }}
        >
          {t('hideAll')}
        </Button>
      </Stack>
      {q && (
        <Typography variant="caption" color="text.secondary" role="status">
          {t('matches', { count: matches.length })}
        </Typography>
      )}
      {visibleRows.length > 0 && (
        <Box
          sx={{
            maxHeight: 320,
            overflowY: 'auto',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
          }}
        >
          <List id="poi-list" ref={listRef} dense disablePadding aria-label={t('label')}>
            {visibleRows.map((p, i) => {
              const visible = !hiddenIds.has(p.id);
              return (
                <ListItem key={p.id} disablePadding>
                  <ListItemButton
                    data-poi-row
                    tabIndex={i === activeIndex ? 0 : -1}
                    role="checkbox"
                    aria-checked={visible}
                    onFocus={() => setActive(i)}
                    onKeyDown={(e) => onListKey(e, i, p)}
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
                        slotProps={{ input: { 'aria-hidden': true } }}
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
