'use client';

import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

/** A boolean UI preference stored in localStorage (e.g. "banner dismissed"). */
export function useLocalFlag(key: string, initial = false): [boolean, (v: boolean) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => {
      try {
        const raw = window.localStorage.getItem(key);
        return raw === null ? initial : raw === '1';
      } catch {
        return initial;
      }
    },
    () => initial,
  );
  const set = useCallback(
    (v: boolean) => {
      try {
        window.localStorage.setItem(key, v ? '1' : '0');
      } catch {
        /* storage unavailable: keep in-memory behaviour */
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, set];
}
