import React from 'react';
import { Box, Stack, SvgIconProps, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';

export interface StatRowItem {
  label: string;
  helper?: string;
  value: React.ReactNode;
  icon: React.ComponentType<SvgIconProps>;
  color: string;
  onClick?: () => void;
  /** Extra content on the right, before the value (chips). */
  extra?: React.ReactNode;
}

/**
 * The owner dashboard's "Front Desk · Today" rows: a coloured icon, a label
 * with a helper line, the figure on the right, hairlines between rows.
 */
const StatRows = ({ rows, inset = false }: { rows: StatRowItem[]; inset?: boolean }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  return (
    <Box>
      {rows.map((row, i) => (
        <Stack
          key={`${row.label}-${i}`}
          direction="row"
          spacing={1.5}
          alignItems="center"
          onClick={row.onClick}
          sx={{
            py: 1.5,
            px: inset ? 2.5 : 0,
            cursor: row.onClick ? 'pointer' : 'default',
            borderBottom: i < rows.length - 1 ? `1px solid ${theme.palette.divider}` : 'none',
            '&:hover .stat-label': row.onClick ? { color: 'primary.main' } : undefined
          }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              color: row.color,
              bgcolor: isDark ? alpha(row.color, 0.18) : 'transparent',
              '& svg': { fontSize: 18 }
            }}
          >
            <row.icon />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography className="stat-label" noWrap sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: '20px' }}>
              {row.label}
            </Typography>
            {row.helper ? (
              <Typography noWrap sx={{ fontSize: '0.75rem', lineHeight: '16px', color: 'text.disabled' }}>
                {row.helper}
              </Typography>
            ) : null}
          </Box>
          {row.extra}
          <Typography sx={{ fontSize: '1rem', fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{row.value}</Typography>
        </Stack>
      ))}
    </Box>
  );
};

export default StatRows;
