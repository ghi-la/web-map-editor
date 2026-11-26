'use client';

import type { ReactNode } from 'react';
import { Box, Button, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { useLocale, useTranslations } from 'next-intl';
import { ColorField } from '@/components/color-field';
import { LabeledSlider } from '@/components/labeled-slider';
import { ROUTE_PROFILES } from '@/config/routing';
import { useProjectStore, type Route } from '@/stores/project';
import {
  estimateMinutes,
  formatDistance,
  formatDuration,
  reverseRoute,
  routeLengthKm,
} from '../lib/route-ops';

type Props = {
  route: Route;
  /** Extra controls for snapped routes (profile, waypoints), injected by the routing UI. */
  routingSlot?: ReactNode;
  /** Override for reversing (snapped car routes need recomputation). */
  onReverse?: () => void;
};

export function RouteProperties({ route, routingSlot, onReverse }: Props) {
  const t = useTranslations('routes');
  const locale = useLocale();
  const update = useProjectStore((s) => s.updateElement);
  const setStyle = (patch: Partial<Route['style']>) =>
    update<Route>(route.id, (r) => ({ ...r, style: { ...r.style, ...patch } }));
  const setArrows = (patch: Partial<Route['style']['arrows']>) =>
    update<Route>(route.id, (r) => ({
      ...r,
      style: { ...r.style, arrows: { ...r.style.arrows, ...patch } },
    }));

  const km = routeLengthKm(route.geometry);
  const profiles = route.profile ? [route.profile] : ROUTE_PROFILES;
  const disabled = route.locked;

  return (
    <Stack spacing={1.5}>
      <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1.5 }} aria-live="polite">
        <Typography variant="body2">
          <strong>{t('length')}:</strong> {formatDistance(km, locale)}
        </Typography>
        {profiles.map((p) => (
          <Typography key={p} variant="body2" color="text.secondary">
            {t(`profiles.${p}`)}: ~{formatDuration(estimateMinutes(km, p))}
          </Typography>
        ))}
      </Box>

      <Box sx={{ opacity: disabled ? 0.6 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
        <Stack spacing={1.5}>
          {routingSlot}
          <Button
            variant="outlined"
            size="small"
            startIcon={<SwapHorizIcon />}
            onClick={() => (onReverse ? onReverse() : update<Route>(route.id, reverseRoute))}
          >
            {t('reverse')}
          </Button>

          <Typography variant="subtitle2">{t('line')}</Typography>
          <ColorField
            label={t('color')}
            value={route.style.color}
            onChange={(color) => setStyle({ color })}
          />
          <LabeledSlider
            label={t('width')}
            value={route.style.width}
            min={1}
            max={16}
            format={(v) => `${v}px`}
            onChange={(width) => setStyle({ width })}
          />
          <LabeledSlider
            label={t('opacity')}
            value={route.style.opacity}
            min={0.1}
            max={1}
            step={0.05}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(opacity) => setStyle({ opacity })}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={!!route.style.dash}
                onChange={(e) => setStyle({ dash: e.target.checked })}
              />
            }
            label={t('dashed')}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={!!route.style.casing}
                onChange={(e) => setStyle({ casing: e.target.checked })}
              />
            }
            label={t('casing')}
          />

          <Typography variant="subtitle2">{t('arrows')}</Typography>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={route.style.arrows.enabled}
                onChange={(e) => setArrows({ enabled: e.target.checked })}
              />
            }
            label={t('showArrows')}
          />
          {route.style.arrows.enabled && (
            <>
              <LabeledSlider
                label={t('arrowSpacing')}
                value={route.style.arrows.spacing}
                min={30}
                max={400}
                step={10}
                format={(v) => `${v}px`}
                onChange={(spacing) => setArrows({ spacing })}
              />
              <LabeledSlider
                label={t('arrowSize')}
                value={route.style.arrows.size}
                min={0.5}
                max={2.5}
                step={0.1}
                format={(v) => `×${v.toFixed(1)}`}
                onChange={(size) => setArrows({ size })}
              />
            </>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}
