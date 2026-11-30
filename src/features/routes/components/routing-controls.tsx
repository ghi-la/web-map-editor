'use client';

import {
  Alert,
  Button,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import AddLocationAltIcon from '@mui/icons-material/AddLocationAlt';
import CheckIcon from '@mui/icons-material/Check';
import { useTranslations } from 'next-intl';
import { ROUTE_PROFILES } from '@/config/routing';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type Route, type RouteProfile } from '@/stores/project';
import { reverseRoute } from '../lib/route-ops';
import { useRoutingStatus } from '../stores/routing-status';
import { WaypointList } from './waypoint-list';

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
  const extending = useEditorUi(
    (s) => s.tool.kind === 'route' && s.tool.mode === 'snapped' && s.tool.extendId === route.id,
  );
  const toggleExtend = () =>
    useEditorUi
      .getState()
      .setTool(
        extending ? { kind: 'select' } : { kind: 'route', mode: 'snapped', extendId: route.id },
      );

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
        <WaypointList route={route} />
        <Button
          size="small"
          fullWidth
          variant={extending ? 'contained' : 'outlined'}
          startIcon={extending ? <CheckIcon /> : <AddLocationAltIcon />}
          disabled={(route.locked || !route.visible) && !extending}
          aria-pressed={extending}
          onClick={toggleExtend}
          sx={{ mt: 1 }}
        >
          {t(extending ? 'waypoints.addDone' : 'waypoints.add')}
        </Button>
        {extending && (
          <Typography variant="caption" color="text.secondary" role="status">
            {t('waypoints.addHelp')}
          </Typography>
        )}
      </div>
    </Stack>
  );
}
