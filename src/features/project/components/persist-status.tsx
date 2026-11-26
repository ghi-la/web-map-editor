'use client';

import { useEffect, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { useTranslations } from 'next-intl';
import {
  onPersistStatus,
  projectStorage,
  useProjectStore,
  type PersistStatus,
} from '@/stores/project';

/** Surfaces autosave failures and warns before leaving with unexported changes. */
export function PersistStatus() {
  const t = useTranslations('project.storage');
  const [status, setStatus] = useState<PersistStatus>({ ok: true });

  useEffect(() => onPersistStatus(setStatus), []);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      projectStorage.flush();
      if (useProjectStore.getState().unexported && useProjectStore.getState().doc.elements.length) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  return (
    <Snackbar open={!status.ok} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert severity="error" variant="filled">
        {!status.ok && (status.reason === 'quota' ? t('quota') : t('unavailable'))}
      </Alert>
    </Snackbar>
  );
}
