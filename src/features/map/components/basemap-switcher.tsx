'use client';

import { FormControlLabel, Stack, Switch, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTranslations } from 'next-intl';
import { AVAILABLE_BASEMAPS, effectiveBasemap } from '@/config/basemaps';
import { useProjectStore, type Basemap } from '@/stores/project';

export function BasemapSwitcher() {
  const t = useTranslations('map');
  const basemap = useProjectStore((s) => effectiveBasemap(s.doc.basemap));
  const labels = useProjectStore((s) => s.doc.satelliteLabels);
  const setLabels = useProjectStore((s) => s.setSatelliteLabels);
  const dim = useProjectStore((s) => s.doc.dimBasemap);
  const setBasemap = useProjectStore((s) => s.setBasemap);
  const setDim = useProjectStore((s) => s.setDimBasemap);

  return (
    <Stack spacing={1}>
      <ToggleButtonGroup
        size="small"
        sx={{ flexWrap: 'wrap' }}
        exclusive
        value={basemap}
        onChange={(_, v: Basemap | null) => v && setBasemap(v)}
        aria-label={t('basemap')}
      >
        {AVAILABLE_BASEMAPS.map((b) => (
          <ToggleButton key={b} value={b}>
            {t(`basemaps.${b}`)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {basemap === 'satellite' && (
        <FormControlLabel
          control={
            <Switch size="small" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
          }
          label={t('satelliteLabels')}
        />
      )}
      <FormControlLabel
        control={<Switch size="small" checked={dim} onChange={(e) => setDim(e.target.checked)} />}
        label={t('dimBasemap')}
      />
    </Stack>
  );
}
