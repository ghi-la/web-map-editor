'use client';

import { create } from 'zustand';
import type { LngLat } from '@/stores/project';

/** Live positions of notes being dragged, so connectors follow before the drop is committed. */
export const useNoteDrag = create<{
  positions: Record<string, LngLat>;
  set: (id: string, p: LngLat | null) => void;
}>()((set) => ({
  positions: {},
  set: (id, p) =>
    set((s) => {
      const positions = { ...s.positions };
      if (p) positions[id] = p;
      else delete positions[id];
      return { positions };
    }),
}));
