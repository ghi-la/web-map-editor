'use client';

import { useRef, useState } from 'react';
import {
  Autocomplete,
  Box,
  IconButton,
  List,
  ListItem,
  ListItemText,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import EditIcon from '@mui/icons-material/Edit';
import { useLocale, useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import { useProjectStore, type Route } from '@/stores/project';
import { useMapPlaces, useWaypointLabels } from '../hooks/use-waypoint-names';
import { nearbyPlaces, type NearbyPlace } from '../lib/nearby-places';
import { formatDistance } from '../lib/route-ops';
import { removeWaypoint, renameWaypoint, reorderWaypoint } from '../lib/waypoints';

/** "drinking_water" -> "Drinking water" (OpenMapTiles classes are English identifiers). */
const kindLabel = (kind: string) => {
  const s = kind.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Waypoints of a snapped route: reorder (drag or arrow keys on the handle), rename, remove. */
export function WaypointList({ route, mapId = 'main' }: { route: Route; mapId?: string }) {
  const t = useTranslations('routes.waypoints');
  const locale = useLocale();
  const maps = useMap();
  const map = maps[mapId]?.getMap();
  const places = useMapPlaces(map);
  const labels = useWaypointLabels(route, places);
  const wps = route.waypoints ?? [];
  const editable = !route.locked;
  const update = (fn: (r: Route) => Route) =>
    useProjectStore.getState().updateElement<Route>(route.id, fn);

  const [dragFrom, setDragFrom] = useState<number | null>(null);
  /** Insertion slot: 0 = before the first row, n = after the last. */
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= wps.length || from === to) return;
    update((r) => reorderWaypoint(r, from, to).route);
  };
  const rename = (i: number, name: string | null) => {
    update((r) => renameWaypoint(r, i, name));
    setEditing(null);
  };

  return (
    <List dense disablePadding aria-label={t('listLabel')}>
      {wps.map((w, i) => {
        const label = labels[i];
        const dragging = dragFrom !== null;
        return (
          <ListItem
            key={`${i}-${w[0]}-${w[1]}`}
            disableGutters
            draggable={editable && editing !== i}
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(i));
            }}
            onDragOver={(e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              const rect = e.currentTarget.getBoundingClientRect();
              setDropSlot(e.clientY < rect.top + rect.height / 2 ? i : i + 1);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null && dropSlot !== null) {
                move(dragFrom, dropSlot > dragFrom ? dropSlot - 1 : dropSlot);
              }
              setDragFrom(null);
              setDropSlot(null);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDropSlot(null);
            }}
            sx={{
              gap: 0.5,
              alignItems: 'center',
              borderTop: '2px solid transparent',
              borderBottom: '2px solid transparent',
              ...(dragging && dropSlot === i && { borderTopColor: 'primary.main' }),
              ...(dragging &&
                dropSlot === i + 1 &&
                i === wps.length - 1 && { borderBottomColor: 'primary.main' }),
              opacity: dragFrom === i ? 0.5 : 1,
              '& .row-actions': { opacity: 0 },
              '&:hover .row-actions, &:focus-within .row-actions': { opacity: 1 },
            }}
          >
            {editable && (
              <Tooltip title={t('reorderHint')}>
                <IconButton
                  size="small"
                  aria-label={`${t('reorder')}: ${label.name}`}
                  aria-keyshortcuts="ArrowUp ArrowDown"
                  onKeyDown={(e) => {
                    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : null;
                    if (to === null || to < 0 || to >= wps.length) return;
                    e.preventDefault();
                    move(i, to);
                    // Keep the focus on the handle of the moved waypoint.
                    const list = e.currentTarget.closest('ul');
                    requestAnimationFrame(() =>
                      list?.querySelectorAll<HTMLElement>('[aria-keyshortcuts]')[to]?.focus(),
                    );
                  }}
                  sx={{ cursor: 'grab', color: 'text.disabled', ml: -0.75 }}
                >
                  <DragIndicatorIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {editing === i ? (
              <NameEditor
                initial={label.custom ? label.name : ''}
                placeholder={label.name}
                options={nearbyPlaces(places, w)}
                locale={locale}
                onCommit={(name) => rename(i, name)}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <ListItemText
                sx={{ minWidth: 0, cursor: editable ? 'text' : undefined }}
                onDoubleClick={() => editable && setEditing(i)}
                primary={label.name}
                secondary={label.named ? label.role : `${w[1].toFixed(5)}, ${w[0].toFixed(5)}`}
                slotProps={{ primary: { noWrap: true, title: label.name } }}
              />
            )}
            {editable && editing !== i && (
              <Box className="row-actions" sx={{ display: 'flex', transition: 'opacity .15s' }}>
                <Tooltip title={t('rename')}>
                  <IconButton
                    size="small"
                    aria-label={`${t('rename')}: ${label.name}`}
                    onClick={() => setEditing(i)}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            )}
            {editable && wps.length > 2 && editing !== i && (
              <Tooltip title={t('remove')}>
                <IconButton
                  size="small"
                  aria-label={`${t('remove')} ${i + 1}`}
                  onClick={() => {
                    const edit = removeWaypoint(route, i);
                    if (edit) update(() => edit.route);
                  }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </ListItem>
        );
      })}
    </List>
  );
}

/**
 * Free text or one of the named places around the waypoint (nearest first). An empty value
 * goes back to the automatic name.
 */
function NameEditor({
  initial,
  placeholder,
  options,
  locale,
  onCommit,
  onCancel,
}: {
  initial: string;
  placeholder: string;
  options: NearbyPlace[];
  locale: string;
  onCommit: (name: string | null) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('routes.waypoints');
  const [input, setInput] = useState(initial);
  // The blur fired by unmounting after Enter/selection/Escape must not commit again.
  const done = useRef(false);
  const commit = (name: string | null) => {
    if (done.current) return;
    done.current = true;
    onCommit(name);
  };

  return (
    <Autocomplete<NearbyPlace, false, false, true>
      freeSolo
      openOnFocus
      autoHighlight={false}
      size="small"
      fullWidth
      options={options}
      inputValue={input}
      onInputChange={(_, v) => setInput(v)}
      getOptionLabel={(o) => (typeof o === 'string' ? o : o.name)}
      getOptionKey={(o) => (typeof o === 'string' ? o : `${o.name}|${o.lngLat}`)}
      onChange={(_, v) => commit(typeof v === 'string' ? v : (v?.name ?? null))}
      noOptionsText={t('noPlaces')}
      renderOption={({ key, ...props }, o) => (
        <li key={key} {...props}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" noWrap>
              {o.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {kindLabel(o.kind)} · {formatDistance(o.distance / 1000, locale)}
            </Typography>
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          autoFocus
          placeholder={placeholder}
          helperText={t('renameHelp')}
          onBlur={() => commit(input)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              done.current = true;
              onCancel();
            }
          }}
          slotProps={{
            ...params.slotProps,
            htmlInput: { ...params.slotProps.htmlInput, 'aria-label': t('name') },
          }}
        />
      )}
    />
  );
}
