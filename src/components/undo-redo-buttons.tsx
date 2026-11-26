'use client';

import { IconButton, Tooltip } from '@mui/material';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import { useTranslations } from 'next-intl';
import { useStore } from 'zustand';
import { useProjectStore } from '@/stores/project';

export function UndoRedoButtons() {
  const t = useTranslations('common');
  const canUndo = useStore(useProjectStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useProjectStore.temporal, (s) => s.futureStates.length > 0);
  const { undo, redo } = useProjectStore.temporal.getState();
  return (
    <>
      <Tooltip title={`${t('undo')} (Ctrl+Z)`}>
        <span>
          <IconButton
            color="inherit"
            size="small"
            disabled={!canUndo}
            onClick={() => undo()}
            aria-label={t('undo')}
          >
            <UndoIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={`${t('redo')} (Ctrl+Shift+Z)`}>
        <span>
          <IconButton
            color="inherit"
            size="small"
            disabled={!canRedo}
            onClick={() => redo()}
            aria-label={t('redo')}
          >
            <RedoIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    </>
  );
}
