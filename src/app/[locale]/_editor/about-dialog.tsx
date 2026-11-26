'use client';

import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemText,
  Tooltip,
  Typography,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useTranslations } from 'next-intl';
import { SATELLITE } from '@/config/basemaps';

type Credit = { key: string; href: string };

const CREDITS: Credit[] = [
  { key: 'osm', href: 'https://www.openstreetmap.org/copyright' },
  { key: 'openfreemap', href: 'https://openfreemap.org' },
  { key: 'routing', href: 'https://routing.openstreetmap.de/about.html' },
  { key: 'search', href: 'https://photon.komoot.io' },
];

/** "Info & terms": intended use, where data lives, credits for every external service. */
export function AboutButton() {
  const t = useTranslations('about');
  const [open, setOpen] = useState(false);
  const credits = SATELLITE
    ? [
        ...CREDITS.slice(0, 2),
        { key: 'satellite', href: 'https://www.esri.com/en-us/legal/terms/full-master-agreement' },
        ...CREDITS.slice(2),
      ]
    : CREDITS;

  return (
    <>
      <Tooltip title={t('title')}>
        <IconButton color="inherit" onClick={() => setOpen(true)} aria-label={t('title')}>
          <InfoOutlinedIcon />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth scroll="paper">
        <DialogTitle>{t('title')}</DialogTitle>
        <DialogContent dividers>
          <Typography variant="subtitle2">{t('useTitle')}</Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            {t('use')}
          </Typography>
          <Typography variant="subtitle2">{t('dataTitle')}</Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            {t('data')}
          </Typography>
          <Typography variant="subtitle2">{t('servicesTitle')}</Typography>
          <Typography variant="body2">{t('services')}</Typography>
          <List dense>
            {credits.map((c) => (
              <ListItem key={c.key} disableGutters>
                <ListItemText
                  primary={
                    <Link href={c.href} target="_blank" rel="noopener noreferrer">
                      {t(`credits.${c.key}.name` as never)}
                    </Link>
                  }
                  secondary={
                    c.key === 'satellite' && SATELLITE
                      ? `${SATELLITE.attribution}. ${t('credits.satellite.note')}`
                      : t(`credits.${c.key}.note` as never)
                  }
                />
              </ListItem>
            ))}
          </List>
          <Typography variant="body2" color="text.secondary">
            {t('noWarranty')}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{t('close')}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
