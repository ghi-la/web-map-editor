'use client';

import { Alert, Collapse } from '@mui/material';
import { useTranslations } from 'next-intl';
import { useLocalFlag } from '@/hooks/use-local-flag';

export function StorageBanner() {
  const t = useTranslations('project.storage');
  const [dismissed, setDismissed] = useLocalFlag('event-map-editor:storage-banner-dismissed');
  return (
    <Collapse in={!dismissed}>
      <Alert severity="info" onClose={() => setDismissed(true)} sx={{ borderRadius: 0 }}>
        {t('warning')}
      </Alert>
    </Collapse>
  );
}
