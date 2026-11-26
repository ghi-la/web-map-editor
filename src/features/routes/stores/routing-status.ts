'use client';

import { create } from 'zustand';

/** Ephemeral routing state (not persisted, not undoable). */
interface RoutingStatus {
  /** Legs explicitly queued for recomputation, by route id (e.g. after a profile change). */
  queued: Record<string, number[]>;
  /** In-flight request count per route id. */
  pending: Record<string, number>;
  queue: (routeId: string, legs: number[]) => void;
  take: (routeId: string) => number[];
  setPending: (routeId: string, delta: number) => void;
}

export const useRoutingStatus = create<RoutingStatus>()((set, get) => ({
  queued: {},
  pending: {},
  queue: (routeId, legs) =>
    set((s) => ({
      queued: { ...s.queued, [routeId]: [...new Set([...(s.queued[routeId] ?? []), ...legs])] },
    })),
  take: (routeId) => {
    const legs = get().queued[routeId] ?? [];
    if (legs.length) {
      set((s) => {
        const rest = { ...s.queued };
        delete rest[routeId];
        return { queued: rest };
      });
    }
    return legs;
  },
  setPending: (routeId, delta) =>
    set((s) => ({
      pending: { ...s.pending, [routeId]: Math.max(0, (s.pending[routeId] ?? 0) + delta) },
    })),
}));
