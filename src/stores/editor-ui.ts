'use client';

import { create } from 'zustand';

/**
 * Tools available in the left toolbar. Zone/route tools carry their sub-mode.
 */
export type Tool =
  | { kind: 'select' }
  | { kind: 'zone'; mode: 'polygon' | 'freehand' | 'rectangle' | 'circle' | 'osm' }
  | { kind: 'route'; mode: 'polyline' | 'freehand' | 'snapped' }
  | { kind: 'note' };

export interface EditorUiState {
  tool: Tool;
  selectedId: string | null;
  /** Element being edited with vertex handles (Terra Draw select / waypoint editing). */
  editingId: string | null;
  rightPanelOpen: boolean;
  /** Timestamp of the last drawing completion: the click that finished it must not (de)select. */
  lastDrawFinishedAt: number;
  markDrawFinished: () => void;
  setTool: (tool: Tool) => void;
  select: (id: string | null) => void;
  setEditing: (id: string | null) => void;
  setRightPanelOpen: (open: boolean) => void;
}

export const useEditorUi = create<EditorUiState>()((set) => ({
  tool: { kind: 'select' },
  selectedId: null,
  editingId: null,
  rightPanelOpen: false,
  lastDrawFinishedAt: 0,
  markDrawFinished: () => set({ lastDrawFinishedAt: Date.now() }),
  setTool: (tool) => set({ tool, editingId: null }),
  select: (selectedId) =>
    set((s) => ({ selectedId, editingId: s.editingId === selectedId ? s.editingId : null })),
  setEditing: (editingId) => set({ editingId }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
}));

export const isTool = <K extends Tool['kind']>(
  tool: Tool,
  kind: K,
): tool is Extract<Tool, { kind: K }> => tool.kind === kind;
