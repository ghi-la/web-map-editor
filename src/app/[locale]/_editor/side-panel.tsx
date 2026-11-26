'use client';

import { useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import { useTranslations } from 'next-intl';
import { PanelSection } from '@/components/panel-section';
import { LayersPanel } from '@/features/layers-panel';
import { BasemapSwitcher } from '@/features/map';
import { PoiList, PoiToggles } from '@/features/poi';
import { useEditorUi } from '@/stores/editor-ui';
import { PropertiesPanel } from './properties-panel';

type TabKey = 'layers' | 'properties' | 'map';

export function SidePanel() {
  const t = useTranslations();
  const [tab, setTab] = useState<TabKey>('properties');
  const selectedId = useEditorUi((s) => s.selectedId);

  // Selecting an element brings its properties forward, unless the user is working in the list.
  const [prevSelected, setPrevSelected] = useState(selectedId);
  if (selectedId !== prevSelected) {
    setPrevSelected(selectedId);
    if (selectedId && tab === 'map') setTab('properties');
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Tabs
        value={tab}
        onChange={(_, v: TabKey) => setTab(v)}
        variant="fullWidth"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="layers" label={t('panel.layers')} />
        <Tab value="properties" label={t('panel.properties')} />
        <Tab value="map" label={t('panel.map')} />
      </Tabs>
      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {tab === 'layers' && <LayersPanel />}
        {tab === 'properties' && <PropertiesPanel />}
        {tab === 'map' && (
          <>
            <PanelSection title={t('map.basemap')}>
              <BasemapSwitcher />
            </PanelSection>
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
