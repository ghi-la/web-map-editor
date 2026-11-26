'use client';

import { create } from 'zustand';

export type ExportKind = 'image' | 'pdf';

export const useExportUi = create<{
  open: ExportKind | null;
  show: (k: ExportKind) => void;
  close: () => void;
}>()((set) => ({
  open: null,
  show: (open) => set({ open }),
  close: () => set({ open: null }),
}));
