'use client';

import { useRef, useState } from 'react';
import {
  Box,
  IconButton,
  InputBase,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  Tooltip,
  Typography,
} from '@mui/material';
import PentagonOutlinedIcon from '@mui/icons-material/PentagonOutlined';
import TimelineIcon from '@mui/icons-material/Timeline';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import { useLocale, useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type MapElement } from '@/stores/project';
import { displayName, elementBounds } from '../lib/element-bounds';

function TypeIcon({ el }: { el: MapElement }) {
  const color =
    el.type === 'zone'
      ? el.style.fillColor
      : el.type === 'route'
        ? el.style.color
        : el.style.background;
  const sx = { color, filter: el.type === 'note' ? 'drop-shadow(0 0 1px #000)' : undefined };
  if (el.type === 'zone') return <PentagonOutlinedIcon fontSize="small" sx={sx} />;
  if (el.type === 'route')
    return el.mode === 'snapped' ? (
      <DirectionsWalkIcon fontSize="small" sx={sx} />
    ) : (
      <TimelineIcon fontSize="small" sx={sx} />
    );
  return <StickyNote2OutlinedIcon fontSize="small" sx={sx} />;
}

/** Element list, topmost first (like layer stacks in drawing tools). */
export function LayersPanel({ mapId = 'main' }: { mapId?: string }) {
  const t = useTranslations('elements');
  const locale = useLocale();
  const maps = useMap();
  const elements = useProjectStore((s) => s.doc.elements);
  const { updateElement, moveElement } = useProjectStore.getState();
  const selectedId = useEditorUi((s) => s.selectedId);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const originalName = useRef<string>('');
  // Cleared on Enter/Escape so the blur fired by unmounting the input does not commit again.
  const renameActive = useRef(false);

  const ordered = elements.map((el, index) => ({ el, index })).reverse();
  const n = elements.length;

  if (n === 0) {
    return (
      <Box sx={{ p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {t('empty')}
        </Typography>
      </Box>
    );
  }

  const zoomTo = (el: MapElement) => {
    const [w, s, e, nn] = elementBounds(el);
    maps[mapId]?.fitBounds(
      [
        [w, s],
        [e, nn],
      ],
      { padding: 80, maxZoom: 18, duration: 800 },
    );
  };

  // Renaming applies live while typing; Escape puts the original name back.
  const setName = (el: MapElement, value: string | undefined) =>
    updateElement<MapElement>(el.id, (x) =>
      x.type === 'note' ? { ...x, title: value ?? '' } : { ...x, name: value },
    );
  const startRename = (el: MapElement) => {
    originalName.current = el.type === 'note' ? el.title : (el.name ?? '');
    renameActive.current = true;
    setRenaming(el.id);
  };
  const finishRename = (el: MapElement, value: string) => {
    if (!renameActive.current) return;
    renameActive.current = false;
    setName(el, value.trim() || undefined);
    setRenaming(null);
  };
  const cancelRename = (el: MapElement) => {
    if (!renameActive.current) return;
    renameActive.current = false;
    setName(el, originalName.current || undefined);
    setRenaming(null);
  };

  return (
    <List dense disablePadding aria-label={t('listLabel')}>
      {ordered.map(({ el, index }) => {
        const name = displayName(el, t(`types.${el.type}`), locale);
        const selected = el.id === selectedId;
        return (
          <ListItem
            key={el.id}
            disablePadding
            draggable={renaming !== el.id}
            onDragStart={(e) => {
              setDragId(el.id);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', el.id);
            }}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              const rect = e.currentTarget.getBoundingClientRect();
              const above = e.clientY < rect.top + rect.height / 2;
              // Visual "above" means higher in the stack: a larger array index.
              setDropIndex(above ? index + 1 : index);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragId !== null && dropIndex !== null) {
                const from = elements.findIndex((x) => x.id === dragId);
                moveElement(dragId, from < dropIndex ? dropIndex - 1 : dropIndex);
              }
              setDragId(null);
              setDropIndex(null);
            }}
            onDragEnd={() => {
              setDragId(null);
              setDropIndex(null);
            }}
            sx={{
              borderTop: dropIndex === index + 1 && dragId ? '2px solid' : '2px solid transparent',
              borderBottom: dropIndex === index && dragId ? '2px solid' : '2px solid transparent',
              borderColor: 'primary.main',
              opacity: dragId === el.id ? 0.5 : el.visible ? 1 : 0.55,
              '& .row-actions': { opacity: selected ? 1 : 0 },
              '&:hover .row-actions, &:focus-within .row-actions': { opacity: 1 },
            }}
          >
            <ListItemButton
              selected={selected}
              onClick={() => useEditorUi.getState().select(el.id, { reveal: false })}
              onDoubleClick={() => zoomTo(el)}
              sx={{ pr: 0.5, gap: 0.5 }}
            >
              <DragIndicatorIcon
                fontSize="small"
                sx={{ color: 'text.disabled', cursor: 'grab' }}
                aria-hidden
              />
              <ListItemIcon sx={{ minWidth: 28 }}>
                <TypeIcon el={el} />
              </ListItemIcon>
              {renaming === el.id ? (
                <InputBase
                  autoFocus
                  value={el.type === 'note' ? el.title : (el.name ?? '')}
                  placeholder={t(`types.${el.type}`)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setName(el, e.target.value || undefined)}
                  onBlur={(e) => finishRename(el, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') finishRename(el, (e.target as HTMLInputElement).value);
                    if (e.key === 'Escape') cancelRename(el);
                    e.stopPropagation();
                  }}
                  inputProps={{ 'aria-label': t('name') }}
                  sx={{ flex: 1, fontSize: 14 }}
                />
              ) : (
                <Typography
                  variant="body2"
                  noWrap
                  sx={{ flex: 1 }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    startRename(el);
                  }}
                  title={t('renameHint')}
                >
                  {name}
                </Typography>
              )}
              <Box className="row-actions" sx={{ display: 'flex', transition: 'opacity .15s' }}>
                <Tooltip title={t('moveUp')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={index === n - 1}
                      aria-label={`${t('moveUp')}: ${name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveElement(el.id, index + 1);
                      }}
                    >
                      <KeyboardArrowUpIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t('moveDown')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={index === 0}
                      aria-label={`${t('moveDown')}: ${name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveElement(el.id, index - 1);
                      }}
                    >
                      <KeyboardArrowDownIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t('zoomTo')}>
                  <IconButton
                    size="small"
                    aria-label={`${t('zoomTo')}: ${name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      zoomTo(el);
                    }}
                  >
                    <CenterFocusStrongIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              <Tooltip title={el.locked ? t('unlock') : t('lock')}>
                <IconButton
                  size="small"
                  aria-label={`${el.locked ? t('unlock') : t('lock')}: ${name}`}
                  aria-pressed={el.locked}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateElement(el.id, { locked: !el.locked });
                    if (!el.locked) useEditorUi.getState().setEditing(null);
                  }}
                >
                  {el.locked ? (
                    <LockIcon fontSize="small" />
                  ) : (
                    <LockOpenIcon fontSize="small" sx={{ opacity: 0.4 }} />
                  )}
                </IconButton>
              </Tooltip>
              <Tooltip title={el.visible ? t('hide') : t('show')}>
                <IconButton
                  size="small"
                  aria-label={`${el.visible ? t('hide') : t('show')}: ${name}`}
                  aria-pressed={!el.visible}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateElement(el.id, { visible: !el.visible });
                  }}
                >
                  {el.visible ? (
                    <VisibilityIcon fontSize="small" />
                  ) : (
                    <VisibilityOffIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
            </ListItemButton>
          </ListItem>
        );
      })}
    </List>
  );
}
