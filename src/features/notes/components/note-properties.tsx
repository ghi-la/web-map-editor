'use client';

import { Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import { useTranslations } from 'next-intl';
import { ColorField } from '@/components/color-field';
import { LabeledSlider } from '@/components/labeled-slider';
import { useProjectStore, type Note } from '@/stores/project';

export function NoteProperties({ note }: { note: Note }) {
  const t = useTranslations('notes');
  const tEl = useTranslations('elements.types');
  const update = useProjectStore((s) => s.updateElement);
  const targetId = note.target && 'elementId' in note.target ? note.target.elementId : null;
  const target = useProjectStore((s) =>
    targetId ? s.doc.elements.find((e) => e.id === targetId) : undefined,
  );
  const setStyle = (patch: Partial<Note['style']>) =>
    update<Note>(note.id, (n) => ({ ...n, style: { ...n.style, ...patch } }));
  const disabled = note.locked;

  return (
    <Stack
      spacing={1.5}
      sx={{ opacity: disabled ? 0.6 : 1, pointerEvents: disabled ? 'none' : 'auto' }}
    >
      <TextField
        size="small"
        label={t('title')}
        value={note.title}
        onChange={(e) => update<Note>(note.id, { title: e.target.value })}
        slotProps={{ htmlInput: { maxLength: 200 } }}
      />
      <TextField
        size="small"
        label={t('body')}
        value={note.body}
        multiline
        minRows={3}
        onChange={(e) => update<Note>(note.id, { body: e.target.value })}
        slotProps={{ htmlInput: { maxLength: 5000 } }}
      />

      <Typography variant="subtitle2">{t('connector')}</Typography>
      <Typography variant="body2" color="text.secondary">
        {!note.target
          ? t('noTarget')
          : 'lngLat' in note.target
            ? t('targetPoint')
            : t('targetElement', { name: target?.name || (target ? tEl(target.type) : '?') })}
      </Typography>
      {note.target && (
        <Button
          size="small"
          variant="outlined"
          startIcon={<LinkOffIcon />}
          onClick={() => update<Note>(note.id, { target: undefined })}
        >
          {t('unlink')}
        </Button>
      )}

      <Typography variant="subtitle2">{t('style')}</Typography>
      <ColorField
        label={t('background')}
        value={note.style.background}
        onChange={(background) => setStyle({ background })}
      />
      <ColorField
        label={t('textColor')}
        value={note.style.textColor}
        onChange={(textColor) => setStyle({ textColor })}
      />
      <ColorField
        label={t('connectorColor')}
        value={note.style.connectorColor}
        onChange={(connectorColor) => setStyle({ connectorColor })}
      />
      <LabeledSlider
        label={t('width')}
        value={note.style.width}
        min={100}
        max={480}
        step={10}
        format={(v) => `${v}px`}
        onChange={(width) => setStyle({ width })}
      />
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={!!note.style.scaleWithZoom}
            onChange={(e) => setStyle({ scaleWithZoom: e.target.checked })}
          />
        }
        label={t('scaleWithZoom')}
      />
    </Stack>
  );
}
