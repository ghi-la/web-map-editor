'use client';

import { useState } from 'react';
import { Autocomplete, InputAdornment, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useLocale, useTranslations } from 'next-intl';
import { useMap } from '@vis.gl/react-maplibre';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useProjectStore } from '@/stores/project';
import type { GeocodeResult } from '@/types/api';
import { useGeocode } from '../api/use-geocode';

export function SearchBox({ mapId = 'main' }: { mapId?: string }) {
  const t = useTranslations('search');
  const locale = useLocale();
  const maps = useMap();
  const [input, setInput] = useState('');
  const debounced = useDebouncedValue(input, 350);
  const center = useProjectStore((s) => s.view.center);
  const { data, isFetching, isError } = useGeocode(debounced, locale, center);

  const goTo = (r: GeocodeResult | null) => {
    const map = maps[mapId];
    if (!r || !map) return;
    if (r.bbox && (r.bbox[2] - r.bbox[0] > 0.0005 || r.bbox[3] - r.bbox[1] > 0.0005)) {
      map.fitBounds(
        [
          [r.bbox[0], r.bbox[1]],
          [r.bbox[2], r.bbox[3]],
        ],
        { padding: 60, maxZoom: 18, duration: 1200 },
      );
    } else {
      map.flyTo({ center: r.center, zoom: 17, duration: 1200 });
    }
  };

  return (
    <Autocomplete<GeocodeResult>
      size="small"
      sx={{ width: { xs: 200, sm: 320 } }}
      options={data?.results ?? []}
      filterOptions={(x) => x}
      getOptionLabel={(o) => o.label}
      getOptionKey={(o) => o.id}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      loading={isFetching}
      noOptionsText={
        isError ? t('error') : debounced.trim().length < 3 ? t('typeMore') : t('noResults')
      }
      loadingText={t('loading')}
      onInputChange={(_, v) => setInput(v)}
      onChange={(_, v) => goTo(v)}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder={t('placeholder')}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      )}
    />
  );
}
