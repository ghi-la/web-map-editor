import { describe, expect, it } from 'vitest';
import { createEmptyProject } from './defaults';
import { migrate, ProjectImportError } from './migrate';

describe('migrate', () => {
  it('accepts a valid current-version project', () => {
    const p = createEmptyProject({ name: 'Festa' });
    expect(migrate(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('rejects non-objects and missing versions', () => {
    expect(() => migrate(null)).toThrow(ProjectImportError);
    expect(() => migrate([])).toThrow(/notAProject/);
    expect(() => migrate({ name: 'x' })).toThrow(/missingVersion/);
  });

  it('rejects documents from a newer app version', () => {
    expect(() => migrate({ ...createEmptyProject(), schemaVersion: 99 })).toThrow(/newerVersion/);
  });

  it('reports readable issues for invalid content', () => {
    const bad = {
      ...createEmptyProject(),
      view: { center: [500, 0], zoom: 3, bearing: 0, pitch: 0 },
    };
    try {
      migrate(bad);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ProjectImportError);
      expect((e as ProjectImportError).issues.join('\n')).toMatch(/view\.center\.0/);
    }
  });

  it('fills missing POI categories', () => {
    const raw = { ...JSON.parse(JSON.stringify(createEmptyProject())), poi: { food: true } };
    const p = migrate(raw);
    expect(p.poi.food).toBe(true);
    expect(p.poi.museums).toBe(false);
  });

  it('split categories inherit the setting of the one they came from', () => {
    const raw = {
      ...JSON.parse(JSON.stringify(createEmptyProject())),
      poi: { attractions: true, services: false },
    };
    const p = migrate(raw);
    expect(p.poi.monuments).toBe(true);
    expect(p.poi.parking).toBe(false);
    // Once saved separately, each keeps its own value.
    const split = migrate({ ...raw, poi: { attractions: true, monuments: false, services: true } });
    expect(split.poi.monuments).toBe(false);
    expect(split.poi.parking).toBe(true);
  });

  it('applies defaults for optional flags', () => {
    const raw = JSON.parse(JSON.stringify(createEmptyProject()));
    delete raw.dimBasemap;
    expect(migrate(raw).dimBasemap).toBe(false);
  });
});
