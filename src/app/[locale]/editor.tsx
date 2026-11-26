'use client';

import { AppBar, Box, Divider, Drawer, Toolbar, Typography } from '@mui/material';
import MapIcon from '@mui/icons-material/Map';
import { useTranslations } from 'next-intl';
import { MapProvider } from '@vis.gl/react-maplibre';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { PanelSection } from '@/components/panel-section';
import { BasemapSwitcher, MapCanvas } from '@/features/map';
import { PoiLayersSync, PoiToggles } from '@/features/poi';
import { PersistStatus, ProjectTitle, StorageBanner } from '@/features/project';
import { SearchBox } from '@/features/search';

const PANEL_WIDTH = 320;

export function Editor() {
  const t = useTranslations();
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
            <ProjectTitle />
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
            <MapCanvas>
              <PoiLayersSync />
            </MapCanvas>
          </Box>
          <Drawer
            variant="permanent"
            anchor="right"
            sx={{
              width: PANEL_WIDTH,
              '& .MuiDrawer-paper': { width: PANEL_WIDTH, position: 'relative' },
            }}
          >
            <PanelSection title={t('map.basemap')}>
              <BasemapSwitcher />
            </PanelSection>
            <PanelSection title={t('poi.title')}>
              <PoiToggles />
            </PanelSection>
          </Drawer>
        </Box>
        <PersistStatus />
      </Box>
    </MapProvider>
  );
}
