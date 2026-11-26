'use client';

import {
  Alert,
  Button,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslations } from 'next-intl';
import { ROUTE_PROFILES } from '@/config/routing';
import { useProjectStore, type Route, type RouteProfile } from '@/stores/project';
import { reverseRoute } from '../lib/route-ops';
import { removeWaypoint } from '../lib/waypoints';
import { useRoutingStatus } from '../stores/routing-status';

const ICONS: Record<RouteProfile, React.ReactElement> = {
  foot: <DirectionsWalkIcon fontSize="small" />,
  bike: <DirectionsBikeIcon fontSize="small" />,
  car: <DirectionsCarIcon fontSize="small" />,
};

const allLegs = (r: Route) => (r.legs ?? []).map((_, i) => i);

/** Reverse a snapped route; by car one-way streets require routing every leg again. */
export function reverseSnappedRoute(route: Route) {
  useProjectStore.getState().updateElement<Route>(route.id, reverseRoute);
  if (route.profile === 'car') useRoutingStatus.getState().queue(route.id, allLegs(route));
}

export function RoutingControls({ route }: { route: Route }) {
  const t = useTranslations('routes');
  const update = useProjectStore((s) => s.updateElement);
  const pending = useRoutingStatus((s) => s.pending[route.id] ?? 0);
  const queue = useRoutingStatus((s) => s.queue);
  const wps = route.waypoints ?? [];
  const failed = route.failedLegs ?? [];

  const setProfile = (profile: RouteProfile) => {
    update<Route>(route.id, (r) => ({ ...r, profile }));
    queue(route.id, allLegs(route));
  };

  const retry = () => {
    update<Route>(route.id, (r) => ({ ...r, failedLegs: undefined }));
    queue(route.id, failed);
  };

  return (
    <Stack spacing={1.5}>
      <div>
        <Typography variant="subtitle2" gutterBottom>
          {t('profile')}
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          fullWidth
          value={route.profile ?? 'foot'}
          onChange={(_, v: RouteProfile | null) => v && setProfile(v)}
          aria-label={t('profile')}
        >
          {ROUTE_PROFILES.map((p) => (
            <ToggleButton key={p} value={p} aria-label={t(`profiles.${p}`)}>
              {ICONS[p]}
              <Typography variant="caption" sx={{ ml: 0.5 }}>
                {t(`profiles.${p}`)}
              </Typography>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>

      {pending > 0 && (
        <div role="status" aria-label={t('computing')}>
          <Typography variant="caption" color="text.secondary">
            {t('computing')}
          </Typography>
          <LinearProgress />
        </div>
      )}

      {failed.length > 0 && pending === 0 && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={retry}>
              {t('retry')}
            </Button>
          }
        >
          {t('failed', { count: failed.length })}
        </Alert>
      )}

      <div>
        <Typography variant="subtitle2">{t('waypoints.title', { count: wps.length })}</Typography>
        <Typography variant="caption" color="text.secondary">
          {t('waypoints.editHint')}
        </Typography>
        <List dense disablePadding>
          {wps.map((w, i) => (
            <ListItem
              key={i}
              disableGutters
              secondaryAction={
                wps.length > 2 && !route.locked ? (
                  <Tooltip title={t('waypoints.remove')}>
                    <IconButton
                      edge="end"
                      size="small"
                      aria-label={`${t('waypoints.remove')} ${i + 1}`}
                      onClick={() => {
                        const edit = removeWaypoint(route, i);
                        if (edit) update<Route>(route.id, () => edit.route);
                      }}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                ) : undefined
              }
            >
              <ListItemText
                primary={
                  i === 0
                    ? t('waypoints.start')
                    : i === wps.length - 1
                      ? t('waypoints.end')
                      : t('waypoints.via', { n: i })
                }
                secondary={`${w[1].toFixed(5)}, ${w[0].toFixed(5)}`}
              />
            </ListItem>
          ))}
        </List>
      </div>
    </Stack>
  );
}
