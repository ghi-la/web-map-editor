'use client';

import { InputBase } from '@mui/material';
import { useTranslations } from 'next-intl';
import { useProjectStore } from '@/stores/project';

export function ProjectTitle() {
  const t = useTranslations('project');
  const name = useProjectStore((s) => s.doc.name);
  const setMeta = useProjectStore((s) => s.setMeta);
  return (
    <InputBase
      value={name}
      placeholder={t('untitled')}
      onChange={(e) => setMeta({ name: e.target.value })}
      inputProps={{ 'aria-label': t('name'), maxLength: 200 }}
      sx={{
        color: 'inherit',
        fontWeight: 600,
        minWidth: 120,
        maxWidth: 280,
        px: 1,
        borderRadius: 1,
        '&:hover, &.Mui-focused': { bgcolor: 'rgba(255,255,255,0.12)' },
      }}
    />
  );
}
