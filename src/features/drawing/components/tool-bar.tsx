'use client';

import { useState, type ReactElement } from 'react';
import {
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  ToggleButton,
  Tooltip,
} from '@mui/material';
import NearMeIcon from '@mui/icons-material/NearMe';
import PentagonOutlinedIcon from '@mui/icons-material/PentagonOutlined';
import GestureIcon from '@mui/icons-material/Gesture';
import CropSquareIcon from '@mui/icons-material/CropSquare';
import CircleOutlinedIcon from '@mui/icons-material/CircleOutlined';
import TouchAppIcon from '@mui/icons-material/TouchApp';
import TimelineIcon from '@mui/icons-material/Timeline';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined';
import { useTranslations } from 'next-intl';
import { useEditorUi, type Tool } from '@/stores/editor-ui';

type ZoneMode = Extract<Tool, { kind: 'zone' }>['mode'];
type RouteMode = Extract<Tool, { kind: 'route' }>['mode'];

export const ZONE_MODES: { mode: ZoneMode; icon: ReactElement }[] = [
  { mode: 'polygon', icon: <PentagonOutlinedIcon /> },
  { mode: 'freehand', icon: <GestureIcon /> },
  { mode: 'rectangle', icon: <CropSquareIcon /> },
  { mode: 'circle', icon: <CircleOutlinedIcon /> },
  { mode: 'osm', icon: <TouchAppIcon /> },
];
export const ROUTE_MODES: { mode: RouteMode; icon: ReactElement }[] = [
  { mode: 'snapped', icon: <DirectionsWalkIcon /> },
  { mode: 'polyline', icon: <TimelineIcon /> },
  { mode: 'freehand', icon: <GestureIcon /> },
];

export function ToolBar() {
  const t = useTranslations('tools');
  const tool = useEditorUi((s) => s.tool);
  const setTool = useEditorUi((s) => s.setTool);
  const [lastZone, setLastZone] = useState<ZoneMode>('polygon');
  const [lastRoute, setLastRoute] = useState<RouteMode>('snapped');
  const [menu, setMenu] = useState<{ kind: 'zone' | 'route'; anchor: HTMLElement } | null>(null);

  const zoneIcon = ZONE_MODES.find(
    (m) => m.mode === (tool.kind === 'zone' ? tool.mode : lastZone),
  )!.icon;
  const routeIcon = ROUTE_MODES.find(
    (m) => m.mode === (tool.kind === 'route' ? tool.mode : lastRoute),
  )!.icon;

  const button = (
    key: string,
    label: string,
    selected: boolean,
    icon: ReactElement,
    onClick: (el: HTMLElement) => void,
    hasMenu = false,
  ) => (
    <Tooltip key={key} title={label} placement="right">
      <ToggleButton
        value={key}
        selected={selected}
        aria-label={label}
        aria-haspopup={hasMenu ? 'menu' : undefined}
        onClick={(e) => onClick(e.currentTarget)}
        sx={{ border: 0, borderRadius: 1, position: 'relative' }}
      >
        {icon}
        {hasMenu && (
          <span
            aria-hidden
            style={{
              position: 'absolute',
              right: 3,
              bottom: 3,
              borderLeft: '4px solid transparent',
              borderBottom: '4px solid currentColor',
            }}
          />
        )}
      </ToggleButton>
    </Tooltip>
  );

  return (
    <Paper
      elevation={3}
      role="toolbar"
      aria-orientation="vertical"
      aria-label={t('label')}
      sx={{
        position: 'absolute',
        top: 12,
        left: 12,
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        p: 0.5,
        gap: 0.5,
      }}
    >
      {button('select', `${t('select')} (V)`, tool.kind === 'select', <NearMeIcon />, () =>
        setTool({ kind: 'select' }),
      )}
      <Divider />
      {button(
        'zone',
        `${t('zone')} (Z)`,
        tool.kind === 'zone',
        zoneIcon,
        (anchor) => setMenu({ kind: 'zone', anchor }),
        true,
      )}
      {button(
        'route',
        `${t('route')} (R)`,
        tool.kind === 'route',
        routeIcon,
        (anchor) => setMenu({ kind: 'route', anchor }),
        true,
      )}
      {button('note', `${t('note')} (N)`, tool.kind === 'note', <StickyNote2OutlinedIcon />, () =>
        setTool({ kind: 'note' }),
      )}

      <Menu
        open={!!menu}
        anchorEl={menu?.anchor}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        {menu?.kind === 'zone' &&
          ZONE_MODES.map(({ mode, icon }) => (
            <MenuItem
              key={mode}
              selected={tool.kind === 'zone' && tool.mode === mode}
              onClick={() => {
                setLastZone(mode);
                setTool({ kind: 'zone', mode });
                setMenu(null);
              }}
            >
              <ListItemIcon>{icon}</ListItemIcon>
              <ListItemText primary={t(`zoneModes.${mode}`)} secondary={t(`zoneHints.${mode}`)} />
            </MenuItem>
          ))}
        {menu?.kind === 'route' &&
          ROUTE_MODES.map(({ mode, icon }) => (
            <MenuItem
              key={mode}
              selected={tool.kind === 'route' && tool.mode === mode}
              onClick={() => {
                setLastRoute(mode);
                setTool({ kind: 'route', mode });
                setMenu(null);
              }}
            >
              <ListItemIcon>{icon}</ListItemIcon>
              <ListItemText primary={t(`routeModes.${mode}`)} secondary={t(`routeHints.${mode}`)} />
            </MenuItem>
          ))}
      </Menu>
    </Paper>
  );
}
