'use client';

import { memo, useEffect, useRef } from 'react';
import { Box, InputBase, Typography } from '@mui/material';
import { useTranslations } from 'next-intl';
import { Marker } from '@vis.gl/react-maplibre';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type Note } from '@/stores/project';
import { useNoteDrag } from '../stores/note-drag';

type Props = { note: Note; selected: boolean; editing: boolean; scale: number };

export const NoteCard = memo(function NoteCard({ note, selected, editing, scale }: Props) {
  const t = useTranslations('notes');
  const update = useProjectStore((s) => s.updateElement);
  const setDrag = useNoteDrag((s) => s.set);
  const dragPos = useNoteDrag((s) => s.positions[note.id]);
  const pos = dragPos ?? note.position;
  const { style } = note;
  const empty = !note.title && !note.body;
  const titleRef = useRef<HTMLInputElement>(null);

  // autoFocus is not enough: the map canvas grabs focus after the click that created the note.
  useEffect(() => {
    if (!editing) return;
    const id = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [editing]);

  const stopEditingOnEscape = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      useEditorUi.getState().setEditing(null);
    }
  };

  return (
    <Marker
      longitude={pos[0]}
      latitude={pos[1]}
      anchor="center"
      draggable={!editing && !note.locked}
      onDrag={(e) => setDrag(note.id, [e.lngLat.lng, e.lngLat.lat])}
      onDragEnd={(e) => {
        update<Note>(note.id, { position: [e.lngLat.lng, e.lngLat.lat] });
        setDrag(note.id, null);
      }}
      style={{ zIndex: selected ? 2 : 1 }}
    >
      <Box
        data-note-id={note.id}
        role="group"
        aria-label={note.title || t('untitled')}
        onClick={(e) => {
          e.stopPropagation();
          const ui = useEditorUi.getState();
          if (ui.tool.kind !== 'select') return;
          ui.select(note.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!note.locked) useEditorUi.getState().setEditing(note.id);
        }}
        sx={{
          width: style.width,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          bgcolor: style.background,
          color: style.textColor,
          borderRadius: 1,
          px: 1.5,
          py: 1,
          boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
          outline: selected ? '2px solid #1976d2' : 'none',
          outlineOffset: 2,
          cursor: editing ? 'text' : note.locked ? 'default' : 'grab',
          fontSize: 13,
          lineHeight: 1.35,
          userSelect: editing ? 'text' : 'none',
          wordBreak: 'break-word',
        }}
      >
        {editing ? (
          <>
            <InputBase
              inputRef={titleRef}
              fullWidth
              placeholder={t('titlePlaceholder')}
              value={note.title}
              onChange={(e) => update<Note>(note.id, { title: e.target.value })}
              onKeyDown={stopEditingOnEscape}
              inputProps={{ 'aria-label': t('title'), maxLength: 200 }}
              sx={{ color: 'inherit', fontWeight: 700, fontSize: 14, p: 0 }}
            />
            <InputBase
              fullWidth
              multiline
              minRows={2}
              placeholder={t('bodyPlaceholder')}
              value={note.body}
              onChange={(e) => update<Note>(note.id, { body: e.target.value })}
              onKeyDown={stopEditingOnEscape}
              inputProps={{ 'aria-label': t('body'), maxLength: 5000 }}
              sx={{ color: 'inherit', fontSize: 13, p: 0 }}
            />
          </>
        ) : (
          <>
            {(note.title || empty) && (
              <Typography
                component="div"
                sx={{
                  fontWeight: 700,
                  fontSize: 14,
                  fontStyle: empty ? 'italic' : 'normal',
                  opacity: empty ? 0.6 : 1,
                }}
              >
                {note.title || t('untitled')}
              </Typography>
            )}
            {note.body && (
              <Typography component="div" sx={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>
                {note.body}
              </Typography>
            )}
          </>
        )}
      </Box>
    </Marker>
  );
});
