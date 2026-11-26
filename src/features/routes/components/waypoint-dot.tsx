import { Box } from '@mui/material';

type Props = { role: 'start' | 'end' | 'via'; color: string; label?: string; dragging?: boolean };

/** Visual waypoint: start = green ring, end = flag-colored disc, via = white dot. */
export function WaypointDot({ role, color, label, dragging }: Props) {
  const size = role === 'via' ? 14 : 20;
  return (
    <Box
      title={label}
      sx={{
        width: size,
        height: size,
        borderRadius: '50%',
        boxSizing: 'border-box',
        cursor: 'grab',
        boxShadow: dragging ? '0 0 0 6px rgba(25,118,210,0.25)' : '0 1px 3px rgba(0,0,0,0.4)',
        ...(role === 'start' && { bgcolor: '#fff', border: '5px solid #2e7d32' }),
        ...(role === 'end' && { bgcolor: color, border: '3px solid #fff' }),
        ...(role === 'via' && { bgcolor: '#fff', border: `3px solid ${color}` }),
      }}
    />
  );
}
