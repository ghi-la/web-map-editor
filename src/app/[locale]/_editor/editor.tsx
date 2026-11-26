'use client';

import {
  AppBar,
  Box,
  Divider,
  IconButton,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import ViewSidebarIcon from '@mui/icons-material/ViewSidebarOutlined';
import MapIcon from '@mui/icons-material/Map';
import { useTranslations } from 'next-intl';
import { MapProvider } from '@vis.gl/react-maplibre';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { MapImages } from '@/components/map-images';
import { UndoRedoButtons } from '@/components/undo-redo-buttons';
import { ToolBar, ToolHint } from '@/features/drawing';
import { BasemapControl, MapCanvas } from '@/features/map';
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
import { AboutButton } from './about-dialog';
import { FileMenu } from './file-menu';
import { ElementLayers } from './element-layers';
import { SidePanel } from './side-panel';
import { useMapInteractions } from './use-map-interactions';
import { useShortcuts } from './use-shortcuts';

const PANEL_WIDTH = 320;

export function Editor() {
  const t = useTranslations();
  const theme = useTheme();
  // Tablets in portrait and phones: the panel overlays the map instead of sitting beside it.
  const compact = useMediaQuery(theme.breakpoints.down('md'));
  const panelOpen = useEditorUi((s) => s.rightPanelOpen ?? !compact);
  const setPanelOpen = useEditorUi((s) => s.setRightPanelOpen);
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
            <AboutButton />
            <Tooltip title={t(panelOpen ? 'panel.close' : 'panel.open')}>
              <IconButton
                color="inherit"
                onClick={() => setPanelOpen(!panelOpen)}
                aria-label={t('panel.toggle')}
                aria-expanded={panelOpen}
                aria-controls="side-panel"
              >
                <ViewSidebarIcon />
              </IconButton>
            </Tooltip>
          </Toolbar>
        </AppBar>
        <StorageBanner />
        <Box sx={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
          <Box component="main" sx={{ flex: 1, position: 'relative', minWidth: 0 }}>
            <ToolBar />
            <ToolHint />
            <BasemapControl />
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
          <Box
            id="side-panel"
            component="aside"
            aria-label={t('panel.toggle')}
            // Closed: out of the tab order and hidden from assistive tech.
            inert={!panelOpen}
            sx={{
              width: panelOpen ? PANEL_WIDTH : 0,
              maxWidth: '85vw',
              flexShrink: 0,
              overflow: 'hidden',
              bgcolor: 'background.paper',
              borderLeft: panelOpen ? 1 : 0,
              borderColor: 'divider',
              transition: theme.transitions.create('width', {
                duration: theme.transitions.duration.shorter,
              }),
              ...(compact && {
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                zIndex: 3,
                boxShadow: panelOpen ? 4 : 0,
              }),
            }}
          >
            {/* Fixed width inside: the content is clipped, not reflowed, while sliding. */}
            <Box sx={{ width: PANEL_WIDTH, maxWidth: '85vw', height: '100%' }}>
              <SidePanel />
            </Box>
          </Box>
        </Box>
        <PersistStatus />
        <ProjectDialogs />
        <ExportDialog />
        <RoutingSync />
      </Box>
    </MapProvider>
  );
}
