'use client';

import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { temporal } from 'zundo';
import { createEmptyProject } from './defaults';
import { migrate } from './migrate';
import type { Basemap, HiddenPoi, MapElement, PoiCategory, Project, View } from './schema';
import { createId } from '@/utils/id';

/** Project without the camera: the part that undo/redo tracks. */
export type ProjectDoc = Omit<Project, 'view'>;

export type ElementPatch<T extends MapElement = MapElement> =
  Partial<Omit<T, 'id' | 'type'>> | ((el: T) => T);

export interface ProjectState {
  doc: ProjectDoc;
  view: View;
  /** True when the document changed after the last JSON export/import. */
  unexported: boolean;

  setView: (view: View) => void;
  setMeta: (
    meta: Partial<Pick<ProjectDoc, 'name' | 'description' | 'author' | 'eventDate'>>,
  ) => void;
  setBasemap: (basemap: Basemap) => void;
  setDimBasemap: (dim: boolean) => void;
  setSatelliteLabels: (show: boolean) => void;
  setPoi: (category: PoiCategory, visible: boolean) => void;
  /** Hide (or show again) individual POIs. */
  setPoisHidden: (pois: HiddenPoi[], hidden: boolean) => void;

  addElement: (element: MapElement, index?: number) => void;
  updateElement: <T extends MapElement>(id: string, patch: ElementPatch<T>) => void;
  removeElement: (id: string) => void;
  moveElement: (id: string, toIndex: number) => void;
  duplicateElement: (id: string) => string | undefined;

  replaceProject: (project: Project) => void;
  newProject: () => void;
  markExported: () => void;
}

export const STORAGE_KEY = 'event-map-editor:project';

export function toProject(state: Pick<ProjectState, 'doc' | 'view'>): Project {
  return { ...state.doc, view: state.view };
}

function splitProject(project: Project): Pick<ProjectState, 'doc' | 'view'> {
  const { view, ...doc } = project;
  return { doc, view };
}

// ---------------------------------------------------------------------------
// Storage: debounced localStorage with quota error reporting
// ---------------------------------------------------------------------------

export type PersistStatus = { ok: true } | { ok: false; reason: 'quota' | 'unavailable' };
type PersistListener = (status: PersistStatus) => void;
const persistListeners = new Set<PersistListener>();
export function onPersistStatus(listener: PersistListener): () => void {
  persistListeners.add(listener);
  return () => persistListeners.delete(listener);
}
function emitPersist(status: PersistStatus) {
  persistListeners.forEach((l) => l(status));
}

export const AUTOSAVE_DEBOUNCE_MS = 500;

export function createDebouncedStorage(
  getBackend: () => Storage | undefined,
  delay = AUTOSAVE_DEBOUNCE_MS,
): StateStorage & { flush: () => void } {
  let pending: { key: string; value: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const write = () => {
    timer = null;
    if (!pending) return;
    const { key, value } = pending;
    pending = null;
    const backend = getBackend();
    if (!backend) return emitPersist({ ok: false, reason: 'unavailable' });
    try {
      backend.setItem(key, value);
      emitPersist({ ok: true });
    } catch (e) {
      const quota =
        e instanceof DOMException &&
        (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
      emitPersist({ ok: false, reason: quota ? 'quota' : 'unavailable' });
    }
  };

  return {
    getItem: (key) => {
      try {
        return getBackend()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      pending = { key, value };
      if (timer) clearTimeout(timer);
      timer = setTimeout(write, delay);
    },
    removeItem: (key) => {
      try {
        getBackend()?.removeItem(key);
      } catch {
        /* ignore */
      }
    },
    flush: () => {
      if (timer) clearTimeout(timer);
      write();
    },
  };
}

/** Swap localStorage for sessionStorage here to make work disappear when the browser closes. */
export const projectStorage = createDebouncedStorage(() =>
  typeof window === 'undefined' ? undefined : window.localStorage,
);

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const HISTORY_COALESCE_MS = 400;

const touch = (doc: ProjectDoc): ProjectDoc => ({ ...doc, updatedAt: new Date().toISOString() });

export const useProjectStore = create<ProjectState>()(
  persist(
    temporal(
      (set, get) => {
        const editDoc = (fn: (doc: ProjectDoc) => ProjectDoc) =>
          set((s) => ({ doc: touch(fn(s.doc)), unexported: true }));
        const editElements = (fn: (els: MapElement[]) => MapElement[]) =>
          editDoc((d) => ({ ...d, elements: fn(d.elements) }));

        return {
          ...splitProject(createEmptyProject()),
          unexported: false,

          setView: (view) => set({ view }),
          setMeta: (meta) => editDoc((d) => ({ ...d, ...meta })),
          setBasemap: (basemap) => editDoc((d) => ({ ...d, basemap })),
          setDimBasemap: (dimBasemap) => editDoc((d) => ({ ...d, dimBasemap })),
          setSatelliteLabels: (satelliteLabels) => editDoc((d) => ({ ...d, satelliteLabels })),
          setPoi: (category, visible) =>
            editDoc((d) => ({ ...d, poi: { ...d.poi, [category]: visible } })),

          setPoisHidden: (pois, hidden) =>
            editDoc((d) => {
              const ids = new Set(pois.map((p) => p.id));
              const rest = d.hiddenPois.filter((p) => !ids.has(p.id));
              return { ...d, hiddenPois: hidden ? [...rest, ...pois] : rest };
            }),

          addElement: (element, index) =>
            editElements((els) => {
              const copy = els.slice();
              copy.splice(index ?? copy.length, 0, element);
              return copy;
            }),
          updateElement: (id, patch) =>
            editElements((els) =>
              els.map((el) => {
                if (el.id !== id) return el;
                return typeof patch === 'function'
                  ? (patch as unknown as (e: MapElement) => MapElement)(el)
                  : ({ ...el, ...patch } as MapElement);
              }),
            ),
          removeElement: (id) =>
            editElements((els) =>
              els
                .filter((el) => el.id !== id)
                // Notes pointing at the removed element lose their connector.
                .map((el) =>
                  el.type === 'note' &&
                  el.target &&
                  'elementId' in el.target &&
                  el.target.elementId === id
                    ? { ...el, target: undefined }
                    : el,
                ),
            ),
          moveElement: (id, toIndex) =>
            editElements((els) => {
              const from = els.findIndex((e) => e.id === id);
              if (from < 0) return els;
              const copy = els.slice();
              const [item] = copy.splice(from, 1);
              copy.splice(Math.max(0, Math.min(toIndex, copy.length)), 0, item);
              return copy;
            }),
          duplicateElement: (id) => {
            const els = get().doc.elements;
            const index = els.findIndex((e) => e.id === id);
            if (index < 0) return undefined;
            const src = els[index];
            const copy = structuredClone(src);
            copy.id = createId(src.type);
            if (src.name) copy.name = `${src.name} (2)`;
            get().addElement(copy, index + 1);
            return copy.id;
          },

          replaceProject: (project) => set({ ...splitProject(project), unexported: false }),
          newProject: () => set({ ...splitProject(createEmptyProject()), unexported: false }),
          markExported: () => set({ unexported: false }),
        };
      },
      {
        // Only the document is undoable, never the camera.
        partialize: (s) => ({ doc: s.doc }),
        equality: (a, b) => a.doc === b.doc,
        limit: 200,
        // Coalesce bursts (slider drags, vertex drags, typing) into one undo step:
        // only the first change of a burst records the state before it.
        handleSet: (handleSet) => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          return (pastState, replace, currentState, delta) => {
            if (!timer) {
              (handleSet as (...a: unknown[]) => void)(pastState, replace, currentState, delta);
            }
            clearTimeout(timer);
            timer = setTimeout(() => (timer = undefined), HISTORY_COALESCE_MS);
          };
        },
      },
    ),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => projectStorage),
      partialize: (s) => ({ doc: s.doc, view: s.view, unexported: s.unexported }),
      merge: (persisted, current) => {
        const p = persisted as Partial<ProjectState> | undefined;
        if (!p?.doc || !p.view) return current;
        try {
          const project = migrate({ ...p.doc, view: p.view });
          return { ...current, ...splitProject(project), unexported: !!p.unexported };
        } catch (e) {
          console.warn('Discarding invalid saved project', e);
          return current;
        }
      },
    },
  ),
);

export const useTemporalStore = useProjectStore.temporal;

export const selectElements = (s: ProjectState) => s.doc.elements;
export const selectElementById = (id: string | null | undefined) => (s: ProjectState) =>
  id ? s.doc.elements.find((e) => e.id === id) : undefined;

// Loading the saved project must not be an undoable step.
useProjectStore.temporal.getState().clear();
useProjectStore.persist.onFinishHydration(() => useProjectStore.temporal.getState().clear());
