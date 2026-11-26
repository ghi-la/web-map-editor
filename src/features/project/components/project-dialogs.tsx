'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import { useEditorUi } from '@/stores/editor-ui';
import { createEmptyProject, useProjectStore, type Project } from '@/stores/project';
import { useProjectFileUi } from '../stores/project-file-ui';
import { exportProjectJson, importProjectFile } from '../lib/project-actions';
import { PROJECT_FILE_EXT } from '../lib/project-file';

/** All project-level dialogs + the hidden file input. Render once inside <MapProvider>. */
export function ProjectDialogs({ mapId = 'main' }: { mapId?: string }) {
  const t = useTranslations('project');
  const maps = useMap();
  const { dialog, close, pickRequest } = useProjectFileUi();
  const inputRef = useRef<HTMLInputElement>(null);
  const hasElements = useProjectStore((s) => s.doc.elements.length > 0);
  const unexported = useProjectStore((s) => s.unexported);

  useEffect(() => {
    if (pickRequest) inputRef.current?.click();
  }, [pickRequest]);

  const load = (project: Project) => {
    const ui = useEditorUi.getState();
    ui.setTool({ kind: 'select' });
    ui.select(null);
    useProjectStore.getState().replaceProject(project);
    const { center, zoom, bearing, pitch } = project.view;
    maps[mapId]?.jumpTo({ center, zoom, bearing, pitch });
    close();
  };

  const startNew = () => {
    // Keep the camera where it is: a new event map is usually nearby.
    const view = useProjectStore.getState().view;
    load(createEmptyProject({ view }));
  };

  const losing = hasElements && unexported;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={`${PROJECT_FILE_EXT},.json,application/json`}
        hidden
        data-testid="project-file-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void importProjectFile(file);
        }}
      />

      <Dialog open={dialog?.kind === 'new'} onClose={close} maxWidth="xs" fullWidth>
        <DialogTitle>{t('new.title')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            {losing && <Alert severity="warning">{t('new.unsaved')}</Alert>}
            <Alert severity="info">{t('storage.warning')}</Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          {losing && <Button onClick={exportProjectJson}>{t('saveJson')}</Button>}
          <Box sx={{ flex: 1 }} />
          <Button onClick={close}>{t('cancel')}</Button>
          <Button variant="contained" onClick={startNew}>
            {t('new.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog?.kind === 'confirmImport'} onClose={close} maxWidth="xs" fullWidth>
        <DialogTitle>{t('import.title')}</DialogTitle>
        <DialogContent>
          {dialog?.kind === 'confirmImport' && (
            <DialogContentText component="div">
              <Typography gutterBottom>
                {t('import.summary', {
                  name: dialog.project.name || t('untitled'),
                  count: dialog.project.elements.length,
                })}
              </Typography>
              {hasElements && <Alert severity="warning">{t('import.replace')}</Alert>}
            </DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>{t('cancel')}</Button>
          <Button
            variant="contained"
            onClick={() => dialog?.kind === 'confirmImport' && load(dialog.project)}
          >
            {t('import.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog?.kind === 'importError'} onClose={close} maxWidth="sm" fullWidth>
        <DialogTitle>{t('import.errorTitle')}</DialogTitle>
        <DialogContent>
          {dialog?.kind === 'importError' && (
            <>
              <DialogContentText gutterBottom>
                {t.has(`import.errors.${dialog.reason}` as never)
                  ? t(`import.errors.${dialog.reason}` as never)
                  : t('import.errors.invalid')}
              </DialogContentText>
              {dialog.issues.length > 0 && (
                <Box
                  component="ul"
                  sx={{
                    fontFamily: 'monospace',
                    fontSize: 12,
                    color: 'text.secondary',
                    pl: 2,
                    my: 0,
                  }}
                >
                  {dialog.issues.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>{t('close')}</Button>
        </DialogActions>
      </Dialog>

      {dialog?.kind === 'details' && <DetailsDialog onClose={close} />}
    </>
  );
}

function DetailsDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('project');
  const doc = useProjectStore.getState().doc;
  const [form, setForm] = useState({
    name: doc.name,
    eventDate: doc.eventDate ?? '',
    author: doc.author ?? '',
    description: doc.description ?? '',
  });
  const save = () => {
    useProjectStore.getState().setMeta({
      name: form.name.trim(),
      eventDate: form.eventDate.trim() || undefined,
      author: form.author.trim() || undefined,
      description: form.description.trim() || undefined,
    });
    onClose();
  };
  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('details.title')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label={t('name')}
            {...field('name')}
            slotProps={{ htmlInput: { maxLength: 200 } }}
            autoFocus
          />
          <TextField
            label={t('eventDate')}
            placeholder={t('details.datePlaceholder')}
            {...field('eventDate')}
            slotProps={{ htmlInput: { maxLength: 40 } }}
          />
          <TextField
            label={t('author')}
            {...field('author')}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            label={t('description')}
            {...field('description')}
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: 5000 } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('cancel')}</Button>
        <Button variant="contained" onClick={save}>
          {t('details.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
