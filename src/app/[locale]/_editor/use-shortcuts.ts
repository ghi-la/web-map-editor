'use client';

import { useEffect } from 'react';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore } from '@/stores/project';

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isTyping(e.target)) return;
      const ui = useEditorUi.getState();
      const temporal = useProjectStore.temporal.getState();
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) temporal.redo();
        else temporal.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        temporal.redo();
        return;
      }
      if (mod || e.altKey) return;

      switch (key) {
        case 'escape':
          if (ui.tool.kind !== 'select') ui.setTool({ kind: 'select' });
          else if (ui.editingId) ui.setEditing(null);
          else ui.select(null);
          break;
        case 'delete':
        case 'backspace': {
          const id = ui.selectedId;
          const el = useProjectStore.getState().doc.elements.find((x) => x.id === id);
          if (el && !el.locked) {
            e.preventDefault();
            ui.select(null);
            useProjectStore.getState().removeElement(el.id);
          }
          break;
        }
        case 'v':
          ui.setTool({ kind: 'select' });
          break;
        case 'z':
          ui.setTool({ kind: 'zone', mode: ui.tool.kind === 'zone' ? ui.tool.mode : 'polygon' });
          break;
        case 'r':
          ui.setTool({ kind: 'route', mode: ui.tool.kind === 'route' ? ui.tool.mode : 'snapped' });
          break;
        case 'n':
          ui.setTool({ kind: 'note' });
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
