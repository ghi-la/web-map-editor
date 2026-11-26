'use client';

import { FormControlLabel, Stack, Switch, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTranslations } from 'next-intl';
import { BASEMAPS, useProjectStore, type Basemap } from '@/stores/project';

export function BasemapSwitcher() {
  const t = useTranslations('map');
  const basemap = useProjectStore((s) => s.doc.basemap);
  const dim = useProjectStore((s) => s.doc.dimBasemap);
  const setBasemap = useProjectStore((s) => s.setBasemap);
  const setDim = useProjectStore((s) => s.setDimBasemap);

  return (
    <Stack spacing={1}>
      <ToggleButtonGroup
        size="small"
        exclusive
        value={basemap}
        onChange={(_, v: Basemap | null) => v && setBasemap(v)}
        aria-label={t('basemap')}
      >
        {BASEMAPS.map((b) => (
          <ToggleButton key={b} value={b}>
            {t(`basemaps.${b}`)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <FormControlLabel
        control={<Switch size="small" checked={dim} onChange={(e) => setDim(e.target.checked)} />}
        label={t('dimBasemap')}
      />
    </Stack>
  );
}
