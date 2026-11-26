'use client';

import { MenuItem, Select } from '@mui/material';
import { useLocale, useTranslations } from 'next-intl';
import { routing } from '@/i18n/routing';
import { usePathname, useRouter } from '@/i18n/navigation';

export function LocaleSwitcher() {
  const t = useTranslations('app');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Select
      size="small"
      value={locale}
      onChange={(e) => router.replace(pathname, { locale: e.target.value as typeof locale })}
      inputProps={{ 'aria-label': t('language') }}
      sx={{
        color: 'inherit',
        '.MuiSvgIcon-root': { color: 'inherit' },
        '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.4)' },
      }}
    >
      {routing.locales.map((l) => (
        <MenuItem key={l} value={l}>
          {l.toUpperCase()}
        </MenuItem>
      ))}
    </Select>
  );
}
