'use client';

import { create } from 'zustand';
import type { Project } from '@/stores/project';

type Dialog =
  | { kind: 'new' }
  | { kind: 'details' }
  | { kind: 'confirmImport'; project: Project; fileName: string }
  | { kind: 'importError'; reason: string; issues: string[] };

interface ProjectFileUi {
  dialog: Dialog | null;
  /** Incremented to ask the hidden file input to open. */
  pickRequest: number;
  open: (d: Dialog) => void;
  close: () => void;
  pickFile: () => void;
}

export const useProjectFileUi = create<ProjectFileUi>()((set) => ({
  dialog: null,
  pickRequest: 0,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null }),
  pickFile: () => set((s) => ({ pickRequest: s.pickRequest + 1 })),
}));
