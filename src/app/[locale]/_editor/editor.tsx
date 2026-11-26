'use client';

import { AppBar, Box, Divider, Drawer, Toolbar, Typography } from '@mui/material';
import MapIcon from '@mui/icons-material/Map';
import { useTranslations } from 'next-intl';
import { MapProvider } from '@vis.gl/react-maplibre';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { MapImages } from '@/components/map-images';
import { UndoRedoButtons } from '@/components/undo-redo-buttons';
import { ToolBar, ToolHint } from '@/features/drawing';
import { MapCanvas } from '@/features/map';
import { NoteMarkers, NoteTool } from '@/features/notes';
import { PoiLayersSync } from '@/features/poi';
import {
  RoutingSync,
  SelectedRouteWaypoints,
  SnappedRouteTool,
  nextRouteColor,
} from '@/features/routes';
import { ExportDialog } from '@/features/export';
import {
  FileDropZone,
  PersistStatus,
  ProjectDialogs,
  ProjectTitle,
  StorageBanner,
} from '@/features/project';
import { SearchBox } from '@/features/search';
import { OsmZonePicker } from '@/features/zones';
import { useEditorUi } from '@/stores/editor-ui';
import { useProjectStore } from '@/stores/project';
import { DrawingBridge } from './drawing-bridge';
import { FileMenu } from './file-menu';
import { ElementLayers } from './element-layers';
import { SidePanel } from './side-panel';
import { useMapInteractions } from './use-map-interactions';
import { useShortcuts } from './use-shortcuts';

const PANEL_WIDTH = 320;

export function Editor() {
  const t = useTranslations();
  const interactions = useMapInteractions();
  const basemap = useProjectStore((s) => s.doc.basemap);
  const osmPicking = useEditorUi((s) => s.tool.kind === 'zone' && s.tool.mode === 'osm');
  const noting = useEditorUi((s) => s.tool.kind === 'note');
  const snappedDrawing = useEditorUi((s) => s.tool.kind === 'route' && s.tool.mode === 'snapped');
  const routeCount = useProjectStore(
    (s) => s.doc.elements.filter((e) => e.type === 'route').length,
  );
  useShortcuts();

  return (
    <MapProvider>
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
        <AppBar position="static" elevation={1}>
          <Toolbar variant="dense" sx={{ gap: 1.5 }}>
            <MapIcon aria-hidden />
            <Typography
              variant="subtitle1"
              component="h1"
              sx={{ display: { xs: 'none', md: 'block' }, whiteSpace: 'nowrap' }}
            >
              {t('app.title')}
            </Typography>
            <Divider
              orientation="vertical"
              flexItem
              sx={{ borderColor: 'rgba(255,255,255,0.3)' }}
            />
            <FileMenu />
            <ProjectTitle />
            <UndoRedoButtons />
            <Box sx={{ flex: 1 }} />
            <Box sx={{ bgcolor: 'background.paper', borderRadius: 1 }}>
              <SearchBox />
            </Box>
            <LocaleSwitcher />
          </Toolbar>
        </AppBar>
        <StorageBanner />
        <Box sx={{ flex: 1, display: 'flex', minHeight: 0 }}>
          <Box component="main" sx={{ flex: 1, position: 'relative', minWidth: 0 }}>
            <ToolBar />
            <ToolHint />
            <FileDropZone>
              <MapCanvas {...interactions}>
                <PoiLayersSync />
                <MapImages />
                <ElementLayers />
                {/* Terra Draw must be re-created when the style (basemap) is replaced. */}
                <DrawingBridge key={basemap} />
                <OsmZonePicker active={osmPicking} />
                <SnappedRouteTool
                  active={snappedDrawing}
                  color={nextRouteColor(routeCount)}
                  profile="foot"
                />
                <SelectedRouteWaypoints />
                <NoteTool active={noting} />
                <NoteMarkers />
              </MapCanvas>
            </FileDropZone>
          </Box>
          <Drawer
            variant="permanent"
            anchor="right"
            sx={{
              width: PANEL_WIDTH,
              '& .MuiDrawer-paper': { width: PANEL_WIDTH, position: 'relative' },
            }}
          >
            <SidePanel />
          </Drawer>
        </Box>
        <PersistStatus />
        <ProjectDialogs />
        <ExportDialog />
        <RoutingSync />
      </Box>
    </MapProvider>
  );
}
