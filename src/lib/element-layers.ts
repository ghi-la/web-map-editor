import type { MapElement } from '@/stores/project';

/**
 * Every element owns MapLibre layers named `el-<id>-<part>`. The first part listed here is the
 * bottom-most layer of the element and is the anchor used to stack the next element below it.
 * Elements are stacked in array order (index 0 = bottom) under ANCHOR_TOP_LAYER, which keeps
 * them below the drawing tools.
 */
export const ANCHOR_TOP_LAYER = 'ev-anchor-top';
export const ANCHOR_TOP_SOURCE = 'ev-anchor-top';

const PARTS: Record<MapElement['type'], readonly string[]> = {
  zone: ['fill', 'halo', 'line', 'label'],
  route: ['casing', 'halo', 'line', 'failed', 'arrows', 'arrow-end'],
  note: ['connector', 'connector-head'],
};

export const elementSourceId = (id: string) => `el-${id}`;
export const elementLayerId = (id: string, part: string) => `el-${id}-${part}`;

export function elementLayerIds(el: Pick<MapElement, 'id' | 'type'>): string[] {
  return PARTS[el.type].map((p) => elementLayerId(el.id, p));
}

export function firstLayerId(el: Pick<MapElement, 'id' | 'type'>): string {
  return elementLayerId(el.id, PARTS[el.type][0]);
}

/** The layer each element must be inserted below, so that array order = z-order. */
export function beforeIdFor(elements: readonly MapElement[], index: number): string {
  const next = elements[index + 1];
  return next ? firstLayerId(next) : ANCHOR_TOP_LAYER;
}

/** Layers that can be clicked to select an element (labels/arrows excluded). */
export function hitLayerIds(el: Pick<MapElement, 'id' | 'type'>): string[] {
  switch (el.type) {
    case 'zone':
      return [elementLayerId(el.id, 'fill'), elementLayerId(el.id, 'line')];
    case 'route':
      return [elementLayerId(el.id, 'casing'), elementLayerId(el.id, 'line')];
    case 'note':
      return [elementLayerId(el.id, 'connector')];
  }
}

/** Extract the element id from a rendered feature's layer id. */
export function elementIdFromLayerId(layerId: string): string | null {
  const m =
    /^el-(.+)-(fill|halo|line|label|casing|failed|arrows|arrow-end|connector|connector-head)$/.exec(
      layerId,
    );
  return m ? m[1] : null;
}
