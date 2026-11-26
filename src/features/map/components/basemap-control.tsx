'use client';

import { useState } from 'react';
import {
  Box,
  ButtonBase,
  ClickAwayListener,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import LayersIcon from '@mui/icons-material/LayersOutlined';
import { useTranslations } from 'next-intl';
import { AVAILABLE_BASEMAPS, SATELLITE, effectiveBasemap } from '@/config/basemaps';
import { useProjectStore, type Basemap } from '@/stores/project';

const TILE = 64;
const OPTION = 56;

/** Slippy-map tile containing a point, for the satellite thumbnail. */
function tileUrl(template: string, [lng, lat]: [number, number], zoom: number): string {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return template.replace('{z}', String(zoom)).replace('{x}', String(x)).replace('{y}', String(y));
}

// Stylised previews of the vector styles: water, a park and a few roads on the land colour.
const SKETCH: Record<
  Exclude<Basemap, 'satellite'>,
  { land: string; water: string; park: string; road: string; major: string }
> = {
  liberty: {
    land: '#f8f4f0',
    water: '#a0c8f0',
    park: '#cde8b0',
    road: '#ffffff',
    major: '#f7c873',
  },
  positron: {
    land: '#f2f3f0',
    water: '#cad2d3',
    park: '#e6e9e0',
    road: '#ffffff',
    major: '#e0e0e0',
  },
  bright: { land: '#f8f4f0', water: '#73b6e6', park: '#c3e6a4', road: '#ffffff', major: '#fdb94a' },
};

function useThumbnail(basemap: Basemap): string {
  const center = useProjectStore((s) => s.view.center);
  if (basemap === 'satellite') {
    const img = SATELLITE
      ? `url("${tileUrl(SATELLITE.tiles, center, Math.min(14, SATELLITE.maxzoom))}") center / cover, `
      : '';
    return `${img}linear-gradient(135deg, #3d5a2a, #6b7d4a 50%, #2f4a5a)`;
  }
  const c = SKETCH[basemap];
  return [
    `linear-gradient(32deg, transparent 46%, ${c.major} 46%, ${c.major} 54%, transparent 54%)`,
    `linear-gradient(90deg, transparent 62%, ${c.road} 62%, ${c.road} 67%, transparent 67%)`,
    `linear-gradient(0deg, transparent 30%, ${c.road} 30%, ${c.road} 34%, transparent 34%)`,
    `radial-gradient(circle at 22% 24%, ${c.park} 0 22%, transparent 23%)`,
    `linear-gradient(160deg, transparent 70%, ${c.water} 70%)`,
    c.land,
  ].join(', ');
}

function Thumb({ basemap, size }: { basemap: Basemap; size: number }) {
  const background = useThumbnail(basemap);
  return (
    <Box
      aria-hidden
      sx={{ width: size, height: size, borderRadius: 1, background, flexShrink: 0 }}
    />
  );
}

/** Basemap picker floating on the map: a thumbnail that expands into the options. */
export function BasemapControl() {
  const t = useTranslations('map');
  const [open, setOpen] = useState(false);
  const basemap = useProjectStore((s) => effectiveBasemap(s.doc.basemap));
  const labels = useProjectStore((s) => s.doc.satelliteLabels);
  const dim = useProjectStore((s) => s.doc.dimBasemap);
  const setBasemap = useProjectStore((s) => s.setBasemap);
  const setLabels = useProjectStore((s) => s.setSatelliteLabels);
  const setDim = useProjectStore((s) => s.setDimBasemap);

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box
        sx={{
          position: 'absolute',
          // Above MapLibre's scale bar.
          bottom: 40,
          left: 12,
          zIndex: 2,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 1,
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation();
            e.preventDefault();
            setOpen(false);
          }
        }}
      >
        <Paper elevation={3} sx={{ p: 0.5, borderRadius: 1.5 }}>
          <ButtonBase
            onClick={() => setOpen(!open)}
            aria-label={t('basemap')}
            aria-expanded={open}
            aria-controls="basemap-options"
            sx={{ position: 'relative', borderRadius: 1, overflow: 'hidden' }}
          >
            <Thumb basemap={basemap} size={TILE} />
            <Box
              sx={{
                position: 'absolute',
                inset: 'auto 0 0 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.25,
                py: 0.25,
                color: '#fff',
                fontSize: 11,
                fontWeight: 500,
                background: 'linear-gradient(transparent, rgba(0,0,0,0.65))',
              }}
            >
              <LayersIcon sx={{ fontSize: 14 }} />
              {t('layers')}
            </Box>
          </ButtonBase>
        </Paper>
        {open && (
          <Paper
            id="basemap-options"
            role="group"
            aria-label={t('basemap')}
            elevation={3}
            sx={{ p: 1.5, borderRadius: 1.5, maxWidth: 'calc(100vw - 120px)' }}
          >
            <Typography variant="overline" component="h2" color="text.secondary">
              {t('basemap')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              value={basemap}
              onChange={(_, v: Basemap | null) => v && setBasemap(v)}
              aria-label={t('basemap')}
              sx={{ flexWrap: 'wrap', gap: 1, '& .MuiToggleButtonGroup-grouped': { border: 0 } }}
            >
              {AVAILABLE_BASEMAPS.map((b) => (
                <ToggleButton
                  key={b}
                  value={b}
                  sx={{
                    flexDirection: 'column',
                    gap: 0.5,
                    p: 0.5,
                    borderRadius: '8px !important',
                    textTransform: 'none',
                    fontSize: 12,
                    lineHeight: 1.2,
                    '& > div': { outline: '2px solid transparent', outlineOffset: 1 },
                    '&.Mui-selected': { bgcolor: 'transparent', color: 'primary.main' },
                    '&.Mui-selected > div': { outlineColor: (th) => th.palette.primary.main },
                  }}
                >
                  <Thumb basemap={b} size={OPTION} />
                  {t(`basemaps.${b}`)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Stack sx={{ mt: 1 }}>
              {basemap === 'satellite' && (
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={labels}
                      onChange={(e) => setLabels(e.target.checked)}
                    />
                  }
                  label={t('satelliteLabels')}
                  slotProps={{ typography: { variant: 'body2' } }}
                />
              )}
              <FormControlLabel
                control={
                  <Switch size="small" checked={dim} onChange={(e) => setDim(e.target.checked)} />
                }
                label={t('dimBasemap')}
                slotProps={{ typography: { variant: 'body2' } }}
              />
            </Stack>
          </Paper>
        )}
      </Box>
    </ClickAwayListener>
  );
}
