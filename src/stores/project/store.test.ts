import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDebouncedStorage,
  HISTORY_COALESCE_MS,
  onPersistStatus,
  toProject,
  useProjectStore,
} from './store';
import {
  createEmptyProject,
  DEFAULT_NOTE_STYLE,
  DEFAULT_ZONE_LABEL,
  DEFAULT_ZONE_STYLE,
} from './defaults';
import type { Note, Zone } from './schema';

const zone = (id: string): Zone => ({
  id,
  type: 'zone',
  visible: true,
  locked: false,
  origin: 'polygon',
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ],
  },
  style: DEFAULT_ZONE_STYLE,
  label: DEFAULT_ZONE_LABEL,
});

const reset = () => {
  useProjectStore.getState().replaceProject(createEmptyProject());
  vi.advanceTimersByTime(HISTORY_COALESCE_MS * 2);
  useProjectStore.temporal.getState().clear();
};

describe('project store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    reset();
  });
  afterEach(() => vi.useRealTimers());

  it('adds, reorders, duplicates and removes elements', () => {
    const s = () => useProjectStore.getState();
    s().addElement(zone('a'));
    s().addElement(zone('b'));
    s().addElement(zone('c'));
    s().moveElement('c', 0);
    expect(s().doc.elements.map((e) => e.id)).toEqual(['c', 'a', 'b']);
    const copy = s().duplicateElement('a');
    expect(s().doc.elements.map((e) => e.id)).toEqual(['c', 'a', copy, 'b']);
    s().removeElement('a');
    expect(s().doc.elements).toHaveLength(3);
    expect(s().unexported).toBe(true);
  });

  it('detaches notes from removed targets', () => {
    const s = () => useProjectStore.getState();
    const note: Note = {
      id: 'n',
      type: 'note',
      visible: true,
      locked: false,
      title: 't',
      body: '',
      position: [0, 0],
      target: { elementId: 'a' },
      style: DEFAULT_NOTE_STYLE,
    };
    s().addElement(zone('a'));
    s().addElement(note);
    s().removeElement('a');
    expect((s().doc.elements[0] as Note).target).toBeUndefined();
  });

  it('tracks document edits in undo history but not camera moves', () => {
    const s = () => useProjectStore.getState();
    const temporal = () => useProjectStore.temporal.getState();
    s().addElement(zone('a'));
    s().setView({ center: [10, 45], zoom: 12, bearing: 0, pitch: 0 });
    expect(temporal().pastStates).toHaveLength(1);
    temporal().undo();
    expect(s().doc.elements).toHaveLength(0);
    expect(s().view.center).toEqual([10, 45]);
    temporal().redo();
    expect(s().doc.elements).toHaveLength(1);
  });

  it('coalesces bursts of edits into a single undo step', () => {
    const s = () => useProjectStore.getState();
    const temporal = () => useProjectStore.temporal.getState();
    s().addElement(zone('a'));
    vi.advanceTimersByTime(HISTORY_COALESCE_MS * 2);
    for (let i = 1; i <= 10; i++) {
      s().updateElement<Zone>('a', (z) => ({ ...z, style: { ...z.style, fillOpacity: i / 10 } }));
      vi.advanceTimersByTime(50);
    }
    expect(temporal().pastStates).toHaveLength(2);
    temporal().undo();
    expect((s().doc.elements[0] as Zone).style.fillOpacity).toBe(DEFAULT_ZONE_STYLE.fillOpacity);
  });

  it('rebuilds a full project with toProject', () => {
    const p = toProject(useProjectStore.getState());
    expect(p.view).toBeDefined();
    expect(p.schemaVersion).toBe(1);
  });
});

describe('createDebouncedStorage', () => {
  it('debounces writes and reports quota errors', () => {
    vi.useFakeTimers();
    const setItem = vi.fn();
    const backend = { getItem: vi.fn(), setItem, removeItem: vi.fn() } as unknown as Storage;
    const storage = createDebouncedStorage(() => backend, 500);
    storage.setItem('k', '1');
    storage.setItem('k', '2');
    vi.advanceTimersByTime(499);
    expect(setItem).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(setItem).toHaveBeenCalledExactlyOnceWith('k', '2');

    const statuses: unknown[] = [];
    const off = onPersistStatus((s) => statuses.push(s));
    setItem.mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    storage.setItem('k', '3');
    storage.flush();
    expect(statuses).toEqual([{ ok: false, reason: 'quota' }]);
    off();
    vi.useRealTimers();
  });
});
