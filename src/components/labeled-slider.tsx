'use client';

import { useId } from 'react';
import { Box, Slider, Typography } from '@mui/material';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  /** Fired once when the user releases the thumb (use it to commit to undo history). */
  onCommit?: (v: number) => void;
};

export function LabeledSlider({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  onCommit,
}: Props) {
  const id = useId();
  return (
    <Box>
      <Typography id={id} variant="body2" sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{label}</span>
        <Box component="span" sx={{ color: 'text.secondary' }}>
          {format ? format(value) : value}
        </Box>
      </Typography>
      <Slider
        size="small"
        aria-labelledby={id}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(_, v) => onChange(v as number)}
        onChangeCommitted={(_, v) => onCommit?.(v as number)}
      />
    </Box>
  );
}
