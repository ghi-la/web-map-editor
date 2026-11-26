'use client';

import { Checkbox, FormControlLabel, FormGroup } from '@mui/material';
import { useTranslations } from 'next-intl';
import { POI_CATEGORIES, useProjectStore } from '@/stores/project';

export function PoiToggles() {
  const t = useTranslations('poi');
  const poi = useProjectStore((s) => s.doc.poi);
  const setPoi = useProjectStore((s) => s.setPoi);
  return (
    <FormGroup aria-label={t('title')}>
      {POI_CATEGORIES.map((c) => (
        <FormControlLabel
          key={c}
          control={
            <Checkbox
              size="small"
              checked={!!poi[c]}
              onChange={(e) => setPoi(c, e.target.checked)}
            />
          }
          label={t(`categories.${c}`)}
        />
      ))}
    </FormGroup>
  );
}
