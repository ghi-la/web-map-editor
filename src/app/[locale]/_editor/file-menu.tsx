'use client';

import { useState } from 'react';
import { Button, Divider, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import EditNoteIcon from '@mui/icons-material/EditNote';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import DataObjectIcon from '@mui/icons-material/DataObject';
import { useTranslations } from 'next-intl';
import { toGeoJSON, useExportUi } from '@/features/export';
import { exportProjectJson, useProjectFileUi } from '@/features/project';
import { toProject, useProjectStore } from '@/stores/project';
import { downloadBlob, slugify } from '@/utils/download';

export function FileMenu() {
  const t = useTranslations('fileMenu');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const projectUi = useProjectFileUi.getState();
  const exportUi = useExportUi.getState();
  const item = (key: string, icon: React.ReactNode, onClick: () => void, hint?: string) => (
    <MenuItem
      key={key}
      onClick={() => {
        setAnchor(null);
        onClick();
      }}
    >
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText primary={t(key as never)} secondary={hint} />
    </MenuItem>
  );

  return (
    <>
      <Button
        color="inherit"
        endIcon={<ArrowDropDownIcon />}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
      >
        {t('label')}
      </Button>
      <Menu open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}>
        {item('new', <NoteAddOutlinedIcon fontSize="small" />, () =>
          projectUi.open({ kind: 'new' }),
        )}
        {item(
          'open',
          <FolderOpenOutlinedIcon fontSize="small" />,
          () => projectUi.pickFile(),
          t('openHint'),
        )}
        {item('saveJson', <SaveAltIcon fontSize="small" />, exportProjectJson, t('saveJsonHint'))}
        {item('details', <EditNoteIcon fontSize="small" />, () =>
          projectUi.open({ kind: 'details' }),
        )}
        <Divider />
        {item('exportImage', <ImageOutlinedIcon fontSize="small" />, () => exportUi.show('image'))}
        {item('exportPdf', <PictureAsPdfOutlinedIcon fontSize="small" />, () =>
          exportUi.show('pdf'),
        )}
        {item('exportGeojson', <DataObjectIcon fontSize="small" />, () => {
          const project = toProject(useProjectStore.getState());
          downloadBlob(
            new Blob([JSON.stringify(toGeoJSON(project))], { type: 'application/geo+json' }),
            `${slugify(project.name)}.geojson`,
          );
        })}
      </Menu>
    </>
  );
}
