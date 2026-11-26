'use client';

import { useId, useState } from 'react';
import { Box, ButtonBase, Popover, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { useTranslations } from 'next-intl';
import { PALETTE } from '@/stores/project';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

type Props = { label: string; value: string; onChange: (hex: string) => void };

/** Swatch button opening an accessible palette + free hex input. */
export function ColorField({ label, value, onChange }: Props) {
  const t = useTranslations('common');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState(value);
  const labelId = useId();

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <ButtonBase
        aria-labelledby={labelId}
        aria-haspopup="dialog"
        onClick={(e) => {
          setDraft(value);
          setAnchor(e.currentTarget);
        }}
        sx={{
          width: 28,
          height: 28,
          borderRadius: 1,
          border: 1,
          borderColor: 'divider',
          bgcolor: value,
          boxShadow: 'inset 0 0 0 2px #fff',
        }}
      />
      <Typography id={labelId} variant="body2">
        {label}
      </Typography>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { p: 1.5, width: 216 }, role: 'dialog', 'aria-label': label } }}
      >
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0.75, mb: 1.5 }}>
          {PALETTE.map((c) => (
            <Tooltip key={c} title={c}>
              <ButtonBase
                aria-label={c}
                aria-pressed={c.toLowerCase() === value.toLowerCase()}
                onClick={() => {
                  onChange(c);
                  setAnchor(null);
                }}
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: 1,
                  bgcolor: c,
                  border: 1,
                  borderColor: 'divider',
                  outline: c.toLowerCase() === value.toLowerCase() ? '2px solid' : 'none',
                  outlineColor: 'primary.main',
                  outlineOffset: 2,
                }}
              />
            </Tooltip>
          ))}
        </Box>
        <TextField
          size="small"
          label={t('hex')}
          value={draft}
          error={!HEX.test(draft)}
          onChange={(e) => {
            const v = e.target.value.trim();
            setDraft(v);
            if (HEX.test(v)) onChange(v.toLowerCase());
          }}
          fullWidth
        />
      </Popover>
    </Stack>
  );
}
