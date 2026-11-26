'use client';

import { Box, IconButton, Tab, Tabs, Tooltip } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslations } from 'next-intl';
import { PanelSection } from '@/components/panel-section';
import { LayersPanel } from '@/features/layers-panel';
import { PoiList, PoiToggles } from '@/features/poi';
import { useEditorUi, type PanelTab } from '@/stores/editor-ui';
import { PropertiesPanel } from './properties-panel';

export function SidePanel() {
  const t = useTranslations();
  const tab = useEditorUi((s) => s.panelTab);
  const setTab = useEditorUi((s) => s.setPanelTab);
  const hasSelection = useEditorUi((s) => !!s.selectedId);
  const setOpen = useEditorUi((s) => s.setRightPanelOpen);
  // Selection drives the "Properties" tab (see `select` in the UI store).
  const current: PanelTab = tab === 'properties' && !hasSelection ? 'map' : tab;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={current}
          onChange={(_, v: PanelTab) => setTab(v)}
          variant="fullWidth"
          sx={{ flex: 1, minWidth: 0 }}
        >
          <Tab value="layers" label={t('panel.layers')} />
          <Tab value="properties" label={t('panel.properties')} disabled={!hasSelection} />
          <Tab value="map" label={t('panel.map')} />
        </Tabs>
        <Tooltip title={t('panel.close')}>
          <IconButton
            size="small"
            onClick={() => setOpen(false)}
            aria-label={t('panel.close')}
            sx={{ mx: 0.5 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {current === 'layers' && <LayersPanel />}
        {current === 'properties' && <PropertiesPanel />}
        {current === 'map' && (
          <>
            <PanelSection title={t('poi.title')}>
              <PoiToggles />
            </PanelSection>
            <PanelSection title={t('poi.inView')}>
              <PoiList />
            </PanelSection>
          </>
        )}
      </Box>
    </Box>
  );
}
