'use client';

import { useEffect, useState } from 'react';
import { useMap } from '@vis.gl/react-maplibre';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore, type Note } from '@/stores/project';
import { noteScale } from '../lib/notes';
import { NoteCard } from './note-card';

/** HTML cards of all visible notes. Render inside <Map>. */
export function NoteMarkers() {
  const { current } = useMap();
  const elements = useProjectStore((s) => s.doc.elements);
  const selectedId = useEditorUi((s) => s.selectedId);
  const editingId = useEditorUi((s) => s.editingId);
  const notes = elements.filter((e): e is Note => e.type === 'note' && e.visible);
  const scaling = notes.some((n) => n.style.scaleWithZoom);
  const [zoom, setZoom] = useState(() => current?.getZoom() ?? 0);

  useEffect(() => {
    const map = current?.getMap();
    if (!map || !scaling) return;
    const onZoom = () => setZoom(map.getZoom());
    onZoom();
    map.on('zoom', onZoom);
    return () => {
      map.off('zoom', onZoom);
    };
  }, [current, scaling]);

  return (
    <>
      {notes.map((n) => (
        <NoteCard
          key={n.id}
          note={n}
          selected={n.id === selectedId}
          editing={n.id === editingId}
          scale={noteScale(n, zoom)}
        />
      ))}
    </>
  );
}
