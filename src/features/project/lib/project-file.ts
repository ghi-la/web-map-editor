import { migrate, ProjectImportError, type Project } from '@/stores/project';
import { slugify } from '@/utils/download';

export const PROJECT_FILE_EXT = '.eventmap.json';
export const MAX_PROJECT_FILE_BYTES = 20 * 1024 * 1024;

export function projectFileName(name: string): string {
  return `${slugify(name)}${PROJECT_FILE_EXT}`;
}

export function serializeProject(project: Project): string {
  return JSON.stringify(project, null, 2);
}

/** Parse, migrate and validate a project file. Throws ProjectImportError with a reason code. */
export function parseProjectFile(text: string): Project {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ProjectImportError('invalidJson');
  }
  return migrate(raw);
}

export async function readProjectFile(file: File): Promise<Project> {
  if (file.size > MAX_PROJECT_FILE_BYTES) throw new ProjectImportError('tooLarge');
  return parseProjectFile(await file.text());
}
