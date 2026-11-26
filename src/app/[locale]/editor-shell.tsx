'use client';

import dynamic from 'next/dynamic';
import { Box, CircularProgress } from '@mui/material';

// MapLibre/WebGL and localStorage are browser-only: the whole editor is client-rendered.
const Editor = dynamic(() => import('./_editor/editor').then((m) => m.Editor), {
  ssr: false,
  loading: () => (
    <Box sx={{ display: 'grid', placeItems: 'center', height: '100dvh' }}>
      <CircularProgress />
    </Box>
  ),
});

export function EditorShell() {
  return <Editor />;
}
