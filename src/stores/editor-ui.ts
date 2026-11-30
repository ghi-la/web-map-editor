'use client';

import { create } from 'zustand';

/**
 * Tools available in the left toolbar. Zone/route tools carry their sub-mode.
 */
export type Tool =
  | { kind: 'select' }
  | { kind: 'zone'; mode: 'polygon' | 'freehand' | 'rectangle' | 'circle' | 'osm' }
  | {
      kind: 'route';
      mode: 'polyline' | 'freehand' | 'snapped';
      /** Snapped mode only: append the clicked stops to this existing route. */
      extendId?: string;
    }
  | { kind: 'note' };

export type PanelTab = 'layers' | 'properties' | 'map';

export interface SelectOptions {
  /**
   * Bring the selection forward: open the side panel on "Properties" (default true). Pass false
   * when selecting from a list the user is working in, or when restoring a selection.
   */
  reveal?: boolean;
}

export interface EditorUiState {
  tool: Tool;
  selectedId: string | null;
  /** Element being edited with vertex handles (Terra Draw select / waypoint editing). */
  editingId: string | null;
  /** null = automatic (open on wide screens, closed on small ones) until the user chooses. */
  rightPanelOpen: boolean | null;
  panelTab: PanelTab;
  /** Timestamp of the last drawing completion: the click that finished it must not (de)select. */
  lastDrawFinishedAt: number;
  markDrawFinished: () => void;
  setTool: (tool: Tool) => void;
  select: (id: string | null, opts?: SelectOptions) => void;
  setEditing: (id: string | null) => void;
  setRightPanelOpen: (open: boolean) => void;
  setPanelTab: (tab: PanelTab) => void;
}

export const useEditorUi = create<EditorUiState>()((set) => ({
  tool: { kind: 'select' },
  selectedId: null,
  editingId: null,
  rightPanelOpen: null,
  panelTab: 'map',
  lastDrawFinishedAt: 0,
  markDrawFinished: () => set({ lastDrawFinishedAt: Date.now() }),
  setTool: (tool) => set({ tool, editingId: null }),
  select: (selectedId, { reveal = true } = {}) =>
    set((s) => ({
      selectedId,
      editingId: s.editingId === selectedId ? s.editingId : null,
      ...(!reveal
        ? {}
        : selectedId
          ? { panelTab: 'properties' as const, rightPanelOpen: true }
          : s.panelTab === 'properties'
            ? { panelTab: 'map' as const }
            : {}),
    })),
  setEditing: (editingId) => set({ editingId }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  setPanelTab: (panelTab) => set({ panelTab }),
}));

export const isTool = <K extends Tool['kind']>(
  tool: Tool,
  kind: K,
): tool is Extract<Tool, { kind: K }> => tool.kind === kind;
