'use client';

import { Box, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import { useTranslations } from 'next-intl';
import { NoteProperties } from '@/features/notes';
import { RouteProperties } from '@/features/routes';
import { ZoneProperties } from '@/features/zones';
import { useEditorUi } from '@/stores/editor-ui';
import { selectElementById, useProjectStore } from '@/stores/project';

export function PropertiesPanel() {
  const t = useTranslations('elements');
  const selectedId = useEditorUi((s) => s.selectedId);
  const el = useProjectStore(selectElementById(selectedId));
  const update = useProjectStore((s) => s.updateElement);

  if (!el) {
    return (
      <Box sx={{ p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {t('noSelection')}
        </Typography>
      </Box>
    );
  }

  const ui = useEditorUi.getState();
  return (
    <Box sx={{ p: 2 }}>
      <Stack direction="row" spacing={0.5} sx={{ mb: 2, alignItems: 'center' }}>
        {el.type === 'note' ? (
          // A note's title is its name (edited below).
          <Typography variant="subtitle2" sx={{ flex: 1 }}>
            {t('types.note')}
          </Typography>
        ) : (
          <TextField
            size="small"
            label={t('name')}
            placeholder={t(`types.${el.type}`)}
            value={el.name ?? ''}
            onChange={(e) => update(el.id, { name: e.target.value || undefined })}
            sx={{ flex: 1 }}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
        )}
        <Tooltip title={el.visible ? t('hide') : t('show')}>
          <IconButton
            size="small"
            onClick={() => update(el.id, { visible: !el.visible })}
            aria-pressed={!el.visible}
          >
            {el.visible ? (
              <VisibilityIcon fontSize="small" />
            ) : (
              <VisibilityOffIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
        <Tooltip title={el.locked ? t('unlock') : t('lock')}>
          <IconButton
            size="small"
            aria-pressed={el.locked}
            onClick={() => {
              update(el.id, { locked: !el.locked });
              if (!el.locked) ui.setEditing(null);
            }}
          >
            {el.locked ? <LockIcon fontSize="small" /> : <LockOpenIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
        <Tooltip title={t('duplicate')}>
          <IconButton
            size="small"
            onClick={() => {
              const id = useProjectStore.getState().duplicateElement(el.id);
              if (id) ui.select(id);
            }}
          >
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={t('delete')}>
          <span>
            <IconButton
              size="small"
              disabled={el.locked}
              onClick={() => {
                ui.select(null);
                useProjectStore.getState().removeElement(el.id);
              }}
            >
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {el.type === 'zone' && <ZoneProperties zone={el} />}
      {el.type === 'route' && <RouteProperties route={el} />}
      {el.type === 'note' && <NoteProperties note={el} />}
    </Box>
  );
}
