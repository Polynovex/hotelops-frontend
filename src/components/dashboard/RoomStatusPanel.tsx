import React from 'react';
import { Box, Button, Paper, Stack, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  AutoAwesomeOutlined,
  CalendarTodayOutlined,
  KingBedOutlined,
  LockOutlined,
  LogoutRounded,
  MeetingRoomOutlined
} from '@mui/icons-material';
import { designTokens as dt } from '../../theme/theme';
import { panelSx } from './SectionBlock';

export interface RoomStatusCounts {
  clean: number;
  dirty: number;
  occupied: number;
  reserved: number;
  outOfOrder: number;
  dueOut?: number;
}

/**
 * The owner dashboard's Room Status panel — one tick per room coloured by
 * status, then a tile per status — so every role reads rooms the same way.
 */
const RoomStatusPanel = ({
  counts,
  title = 'Room Status',
  description = 'Live inventory overview.',
  onOpenBoard,
  footer
}: {
  counts: RoomStatusCounts;
  title?: string;
  description?: string;
  onOpenBoard?: () => void;
  footer?: React.ReactNode;
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const soft = (light: string, accent: string) => (isDark ? alpha(accent, 0.18) : light);

  const tiles = [
    { label: 'Available clean', count: counts.clean, bg: soft(dt.greenSoft, dt.green), color: dt.green, icon: MeetingRoomOutlined },
    { label: 'Dirty', count: counts.dirty, bg: soft(dt.redSoft, dt.red), color: dt.red, icon: AutoAwesomeOutlined },
    { label: 'Occupied', count: counts.occupied, bg: soft(dt.blueSoft, dt.blue), color: dt.blue, icon: KingBedOutlined },
    { label: 'Reserved', count: counts.reserved, bg: soft(dt.amberSoft, dt.amber), color: dt.amber, icon: CalendarTodayOutlined },
    { label: 'Out of order', count: counts.outOfOrder, bg: isDark ? alpha('#FFFFFF', 0.06) : dt.subtle, color: dt.textMuted, icon: LockOutlined },
    ...(counts.dueOut !== undefined
      ? [{ label: 'Due out', count: counts.dueOut, bg: soft(dt.orangeSoft, '#F08A24'), color: '#F08A24', icon: LogoutRounded }]
      : [])
  ];

  const ticks = [
    ...Array(counts.clean).fill(dt.green),
    ...Array(counts.dirty).fill(dt.red),
    ...Array(counts.occupied).fill(dt.blue),
    ...Array(counts.reserved).fill(dt.amber),
    ...Array(counts.outOfOrder).fill(dt.textMuted)
  ].slice(0, 120) as string[];

  return (
    <Paper sx={{ ...panelSx, flex: 1, minWidth: 0, p: 2.5 }}>
      <Stack direction="row" alignItems="center" sx={{ mb: 2.25 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6">{title}</Typography>
          <Typography variant="body2" color="text.secondary">{description}</Typography>
        </Box>
        {onOpenBoard ? (
          <Button
            size="small"
            variant="outlined"
            onClick={onOpenBoard}
            sx={{ color: 'primary.main', borderColor: 'primary.main', '&:hover': { borderColor: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.06) } }}
          >
            Open board
          </Button>
        ) : null}
      </Stack>

      <Stack spacing={1} sx={{ mb: 2.25 }}>
        <Stack direction="row" spacing="3px" sx={{ height: 32 }}>
          {ticks.length > 0 ? (
            ticks.map((color, i) => <Box key={i} sx={{ flex: 1, minWidth: 0, borderRadius: '2px', bgcolor: color }} />)
          ) : (
            <Box sx={{ flex: 1, borderRadius: '2px', bgcolor: 'divider' }} />
          )}
        </Stack>
        <Box sx={{ height: 4, borderRadius: '2px', bgcolor: isDark ? alpha('#FFFFFF', 0.1) : '#E6E6E6' }} />
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' }, gap: 1.5, mb: footer ? 2.25 : 0 }}>
        {tiles.map((tile) => (
          <Box key={tile.label} sx={{ p: 1.75, borderRadius: '12px', bgcolor: tile.bg }}>
            <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
              <Typography sx={{ flex: 1, fontSize: '0.6875rem', fontWeight: 500, lineHeight: '16px', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
                {tile.label}
              </Typography>
              <tile.icon sx={{ fontSize: 16, color: tile.color }} />
            </Stack>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 600, lineHeight: '28px', fontVariantNumeric: 'tabular-nums' }}>{tile.count}</Typography>
          </Box>
        ))}
      </Box>
      {footer}
    </Paper>
  );
};

export default RoomStatusPanel;
