'use client';

import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  LinearProgress,
  Radio,
  RadioGroup,
  Stack,
} from '@mui/material';
import { useLocale, useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import { useEditorUi } from '@/stores/editor-ui';
import { toProject, useProjectStore } from '@/stores/project';
import { downloadBlob, slugify } from '@/utils/download';
import { useExportUi } from '../stores/export-ui';
import { buildPdf } from '../lib/pdf';
import { canvasToBlob, renderMapImage, type ImageFormat } from '../lib/render-image';
import type { Labels } from '../lib/export-data';

/** Let React paint the deselection before capturing the canvas. */
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export function ExportDialog({ mapId = 'main' }: { mapId?: string }) {
  const t = useTranslations('export');
  const tTypes = useTranslations('elements.types');
  const tProfiles = useTranslations('routes.profiles');
  const tNotes = useTranslations('notes');
  const tProject = useTranslations('project');
  const locale = useLocale();
  const maps = useMap();
  const { open, close } = useExportUi();

  const [format, setFormat] = useState<ImageFormat>('png');
  const [ratio, setRatio] = useState(2);
  const [includeTitle, setIncludeTitle] = useState(true);
  const [includeLegend, setIncludeLegend] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [paper, setPaper] = useState<'a4' | 'a3'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const labels: Labels = {
    zone: tTypes('zone'),
    route: tTypes('route'),
    note: tTypes('note'),
    profiles: { foot: tProfiles('foot'), bike: tProfiles('bike'), car: tProfiles('car') },
  };

  const run = async () => {
    const map = maps[mapId]?.getMap();
    if (!map || !open) return;
    setBusy(true);
    setError(null);
    // Selection halos and edit handles must not end up in the export.
    const ui = useEditorUi.getState();
    const { selectedId } = ui;
    ui.select(null, { reveal: false });
    try {
      await nextFrame();
      const project = toProject(useProjectStore.getState());
      const title = project.name || tProject('untitled');
      const subtitle = [project.eventDate, project.author].filter(Boolean).join(' · ') || undefined;
      const base = `${slugify(project.name)}`;
      if (open === 'image') {
        const canvas = await renderMapImage(map, project, {
          pixelRatio: ratio,
          includeTitle,
          includeLegend,
          includeNotes,
          title,
          subtitle,
          legendHeading: t('legend'),
          emptyNoteTitle: tNotes('untitled'),
          labels,
          locale,
        });
        downloadBlob(
          await canvasToBlob(canvas, format),
          `${base}.${format === 'jpeg' ? 'jpg' : format}`,
        );
      } else {
        const canvas = await renderMapImage(map, project, {
          pixelRatio: 2,
          includeTitle: false,
          includeLegend: false,
          includeNotes,
          title,
          legendHeading: t('legend'),
          emptyNoteTitle: tNotes('untitled'),
          labels,
          locale,
        });
        const blob = await buildPdf(project, canvas, {
          paper,
          orientation,
          includeNotes,
          labels,
          locale,
          text: {
            untitled: tProject('untitled'),
            legend: t('legend'),
            routes: t('routes'),
            notes: t('notes'),
            generated: t('generated', { date: new Date().toLocaleDateString(locale) }),
            page: (n, total) => t('page', { n, total }),
            eventDate: tProject('eventDate'),
            author: tProject('author'),
          },
        });
        downloadBlob(blob, `${base}.pdf`);
      }
      close();
    } catch (e) {
      console.error(e);
      setError(t('failed'));
    } finally {
      ui.select(selectedId, { reveal: false });
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!open} onClose={busy ? undefined : close} fullWidth maxWidth="xs">
      <DialogTitle>{open === 'pdf' ? t('pdfTitle') : t('imageTitle')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {open === 'image' ? (
            <>
              <FormControl>
                <FormLabel>{t('format')}</FormLabel>
                <RadioGroup
                  row
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ImageFormat)}
                >
                  <FormControlLabel value="png" control={<Radio size="small" />} label="PNG" />
                  <FormControlLabel value="jpeg" control={<Radio size="small" />} label="JPEG" />
                  <FormControlLabel value="webp" control={<Radio size="small" />} label="WebP" />
                </RadioGroup>
              </FormControl>
              <FormControl>
                <FormLabel>{t('resolution')}</FormLabel>
                <RadioGroup row value={ratio} onChange={(e) => setRatio(Number(e.target.value))}>
                  {[1, 2, 3].map((r) => (
                    <FormControlLabel
                      key={r}
                      value={r}
                      control={<Radio size="small" />}
                      label={`${r}×`}
                    />
                  ))}
                </RadioGroup>
              </FormControl>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={includeTitle}
                      onChange={(e) => setIncludeTitle(e.target.checked)}
                    />
                  }
                  label={t('includeTitle')}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={includeLegend}
                      onChange={(e) => setIncludeLegend(e.target.checked)}
                    />
                  }
                  label={t('includeLegend')}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={includeNotes}
                      onChange={(e) => setIncludeNotes(e.target.checked)}
                    />
                  }
                  label={t('includeNotes')}
                />
              </FormGroup>
            </>
          ) : (
            <>
              <FormControl>
                <FormLabel>{t('paper')}</FormLabel>
                <RadioGroup
                  row
                  value={paper}
                  onChange={(e) => setPaper(e.target.value as 'a4' | 'a3')}
                >
                  <FormControlLabel value="a4" control={<Radio size="small" />} label="A4" />
                  <FormControlLabel value="a3" control={<Radio size="small" />} label="A3" />
                </RadioGroup>
              </FormControl>
              <FormControl>
                <FormLabel>{t('orientation')}</FormLabel>
                <RadioGroup
                  row
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                >
                  <FormControlLabel
                    value="portrait"
                    control={<Radio size="small" />}
                    label={t('portrait')}
                  />
                  <FormControlLabel
                    value="landscape"
                    control={<Radio size="small" />}
                    label={t('landscape')}
                  />
                </RadioGroup>
              </FormControl>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={includeNotes}
                    onChange={(e) => setIncludeNotes(e.target.checked)}
                  />
                }
                label={t('includeNotes')}
              />
            </>
          )}
          <Alert severity="info" variant="outlined">
            {t('viewHint')}
          </Alert>
          {busy && <LinearProgress aria-label={t('working')} />}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy}>
          {t('cancel')}
        </Button>
        <Button variant="contained" onClick={run} disabled={busy}>
          {t('export')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
