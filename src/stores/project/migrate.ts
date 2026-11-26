import { type z } from 'zod';
import { CURRENT_SCHEMA_VERSION, ProjectSchema, type Project } from './schema';

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * migrations[n] upgrades a document from schemaVersion n to n+1.
 * Add an entry here every time CURRENT_SCHEMA_VERSION is bumped.
 */
const migrations: Record<number, Migration> = {};

export class ProjectImportError extends Error {
  constructor(
    message: string,
    readonly issues: string[] = [],
  ) {
    super(message);
    this.name = 'ProjectImportError';
  }
}

export function migrate(raw: unknown): Project {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ProjectImportError('notAProject');
  }
  let doc = raw as Record<string, unknown>;
  const version = doc.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new ProjectImportError('missingVersion');
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new ProjectImportError('newerVersion');
  }
  for (let v = version; v < CURRENT_SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) throw new ProjectImportError('missingVersion');
    doc = { ...step(doc), schemaVersion: v + 1 };
  }
  const parsed = ProjectSchema.safeParse(doc);
  if (!parsed.success) {
    throw new ProjectImportError('invalid', formatIssues(parsed.error));
  }
  return parsed.data;
}

export function formatIssues(error: z.ZodError, max = 8): string[] {
  const lines = error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
  return lines.length > max ? [...lines.slice(0, max), `… +${lines.length - max}`] : lines;
}
