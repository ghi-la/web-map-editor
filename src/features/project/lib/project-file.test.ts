import { describe, expect, it } from 'vitest';
import { createEmptyProject, ProjectImportError } from '@/stores/project';
import { parseProjectFile, projectFileName, serializeProject } from './project-file';

describe('project file', () => {
  it('round-trips a project', () => {
    const p = createEmptyProject({ name: 'Notte Bianca' });
    expect(parseProjectFile(serializeProject(p))).toEqual(p);
    expect(projectFileName(p.name)).toBe('notte-bianca.eventmap.json');
  });

  it('reports invalid JSON with a reason code', () => {
    try {
      parseProjectFile('{nope');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ProjectImportError);
      expect((e as Error).message).toBe('invalidJson');
    }
  });
});
