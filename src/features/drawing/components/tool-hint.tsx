'use client';

import { Paper, Typography } from '@mui/material';
import { useTranslations } from 'next-intl';
import { useEditorUi } from '@/stores/editor-ui';

/** Short instruction for the active tool, shown at the top of the map. */
export function ToolHint() {
  const t = useTranslations('tools');
  const tool = useEditorUi((s) => s.tool);
  const text =
    tool.kind === 'zone'
      ? t(`zoneHints.${tool.mode}`)
      : tool.kind === 'route'
        ? t(tool.extendId ? 'routeHints.extend' : `routeHints.${tool.mode}`)
        : tool.kind === 'note'
          ? t('noteHint')
          : null;
  if (!text) return null;
  return (
    <Paper
      elevation={2}
      role="status"
      sx={{
        position: 'absolute',
        top: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 2,
        px: 2,
        py: 0.75,
        maxWidth: '70%',
      }}
    >
      <Typography variant="body2">
        {text} · <strong>Esc</strong> {t('toCancel')}
      </Typography>
    </Paper>
  );
}
