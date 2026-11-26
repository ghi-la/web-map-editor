'use client';

import { ProjectImportError, toProject, useProjectStore } from '@/stores/project';
import { downloadBlob } from '@/utils/download';
import { useProjectFileUi } from '../stores/project-file-ui';
import { projectFileName, readProjectFile, serializeProject } from './project-file';

export function exportProjectJson() {
  const project = toProject(useProjectStore.getState());
  downloadBlob(
    new Blob([serializeProject(project)], { type: 'application/json' }),
    projectFileName(project.name),
  );
  useProjectStore.getState().markExported();
}

/** Validate a dropped/picked file and ask for confirmation before replacing the project. */
export async function importProjectFile(file: File) {
  const ui = useProjectFileUi.getState();
  try {
    const project = await readProjectFile(file);
    ui.open({ kind: 'confirmImport', project, fileName: file.name });
  } catch (e) {
    ui.open({
      kind: 'importError',
      reason: e instanceof ProjectImportError ? e.message : 'invalid',
      issues: e instanceof ProjectImportError ? e.issues : [],
    });
  }
}
