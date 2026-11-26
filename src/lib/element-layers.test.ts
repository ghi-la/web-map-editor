import { describe, expect, it } from 'vitest';
import type { MapElement } from '@/stores/project';
import {
  ANCHOR_TOP_LAYER,
  beforeIdFor,
  elementIdFromLayerId,
  firstLayerId,
} from './element-layers';

const els = [
  { id: 'a', type: 'zone' },
  { id: 'b_1', type: 'route' },
  { id: 'c', type: 'note' },
] as MapElement[];

describe('element layers', () => {
  it('stacks each element below the next one', () => {
    expect(beforeIdFor(els, 0)).toBe('el-b_1-casing');
    expect(beforeIdFor(els, 1)).toBe('el-c-connector');
    expect(beforeIdFor(els, 2)).toBe(ANCHOR_TOP_LAYER);
    expect(firstLayerId(els[0])).toBe('el-a-fill');
  });

  it('parses element ids from layer ids', () => {
    expect(elementIdFromLayerId('el-zone_abc-fill')).toBe('zone_abc');
    expect(elementIdFromLayerId('el-n-connector-head')).toBe('n');
    expect(elementIdFromLayerId('poi_r1')).toBeNull();
  });
});
