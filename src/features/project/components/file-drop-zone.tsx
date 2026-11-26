'use client';

import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { useTranslations } from 'next-intl';
import { importProjectFile } from '../lib/project-actions';

/** Accepts a project JSON dropped anywhere on its children (the map). */
export function FileDropZone({ children }: { children: ReactNode }) {
  const t = useTranslations('project.import');
  const [over, setOver] = useState(false);
  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes('Files');
  return (
    <Box
      sx={{ position: 'relative', height: '100%' }}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setOver(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) void importProjectFile(file);
      }}
    >
      {children}
      {over && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 10,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(25,118,210,0.15)',
            border: '3px dashed',
            borderColor: 'primary.main',
            pointerEvents: 'none',
          }}
        >
          <Typography
            variant="h6"
            sx={{ bgcolor: 'background.paper', px: 2, py: 1, borderRadius: 1 }}
          >
            {t('drop')}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
