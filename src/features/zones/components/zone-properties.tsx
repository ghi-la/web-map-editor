'use client';

import { FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { useTranslations } from 'next-intl';
import { ColorField } from '@/components/color-field';
import { LabeledSlider } from '@/components/labeled-slider';
import { useProjectStore, type Zone } from '@/stores/project';

export function ZoneProperties({ zone }: { zone: Zone }) {
  const t = useTranslations('zones');
  const update = useProjectStore((s) => s.updateElement);
  const setStyle = (patch: Partial<Zone['style']>) =>
    update<Zone>(zone.id, (z) => ({ ...z, style: { ...z.style, ...patch } }));
  const setLabel = (patch: Partial<Zone['label']>) =>
    update<Zone>(zone.id, (z) => ({ ...z, label: { ...z.label, ...patch } }));
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const disabled = zone.locked;

  return (
    <Stack
      spacing={1.5}
      sx={{ opacity: disabled ? 0.6 : 1, pointerEvents: disabled ? 'none' : 'auto' }}
    >
      {zone.osmRef && (
        <Typography variant="caption" color="text.secondary">
          OSM {zone.osmRef.type}/{zone.osmRef.id}
        </Typography>
      )}
      <Typography variant="subtitle2">{t('fill')}</Typography>
      <ColorField
        label={t('fillColor')}
        value={zone.style.fillColor}
        onChange={(fillColor) => setStyle({ fillColor })}
      />
      <LabeledSlider
        label={t('fillOpacity')}
        value={zone.style.fillOpacity}
        min={0}
        max={1}
        step={0.05}
        format={pct}
        onChange={(fillOpacity) => setStyle({ fillOpacity })}
      />
      <Typography variant="subtitle2">{t('stroke')}</Typography>
      <ColorField
        label={t('strokeColor')}
        value={zone.style.strokeColor}
        onChange={(strokeColor) => setStyle({ strokeColor })}
      />
      <LabeledSlider
        label={t('strokeWidth')}
        value={zone.style.strokeWidth}
        min={0}
        max={12}
        step={0.5}
        format={(v) => `${v}px`}
        onChange={(strokeWidth) => setStyle({ strokeWidth })}
      />
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={!!zone.style.strokeDash}
            onChange={(e) => setStyle({ strokeDash: e.target.checked })}
          />
        }
        label={t('dashed')}
      />
      <Typography variant="subtitle2">{t('label')}</Typography>
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={zone.label.show}
            onChange={(e) => setLabel({ show: e.target.checked })}
          />
        }
        label={t('showLabel')}
      />
      {zone.label.show && (
        <>
          <ColorField
            label={t('labelColor')}
            value={zone.label.color}
            onChange={(color) => setLabel({ color })}
          />
          <LabeledSlider
            label={t('labelSize')}
            value={zone.label.size}
            min={8}
            max={36}
            format={(v) => `${v}px`}
            onChange={(size) => setLabel({ size })}
          />
        </>
      )}
    </Stack>
  );
}
