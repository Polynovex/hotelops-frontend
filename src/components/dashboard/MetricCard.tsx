import React from 'react';
import { Box, Card, Skeleton, Stack, SvgIconProps, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { brand } from '../../theme/theme';

export type MetricTone = 'neutral' | 'good' | 'attention' | 'critical' | 'primary';

export interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  /** Sits under the value: the denominator, the comparison, the unit. */
  caption?: string;
  icon?: React.ComponentType<SvgIconProps>;
  tone?: MetricTone;
  loading?: boolean;
  onClick?: () => void;
}

/**
 * A single figure, and what it means.
 *
 * Two rules this enforces, both of which the dashboard was previously getting
 * wrong:
 *
 * Tone is semantic, never decorative. The old KPI strip alternated dark navy
 * and white cards for visual rhythm, so a healthy occupancy figure and an
 * overdue-checkout count looked equally urgent. Emphasis is spent here only on
 * the figure that actually needs a person to act.
 *
 * Figures are set in the UI face with tabular numerals, never in the display
 * serif. Cormorant Garamond has no naira glyph, so a currency figure set in it
 * would fall back mid-string and render inconsistently — and proportional
 * digits make a column of amounts jitter as the values change. Pinning the
 * family here means a heading-variant change can never quietly affect data.
 */
const MetricCard = ({
  label,
  value,
  caption,
  icon: Icon,
  tone = 'neutral',
  loading = false,
  onClick
}: MetricCardProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const toneColor: Record<MetricTone, string> = {
    neutral: isDark ? brand.smokeSoft : brand.smoke,
    good: brand.emerald,
    attention: brand.amber,
    critical: brand.wine,
    primary: isDark ? brand.goldLight : brand.navyTint
  };

  const accent = toneColor[tone];
  // Only a figure that wants attention gets a tinted ground; the rest stay
  // quiet so the emphasis means something.
  const emphasised = tone === 'attention' || tone === 'critical';

  // The design's KPI card: white with a soft brand glow; an emphasised card
  // carries the brand gradient with white text. Dark mode: navy cards.
  const onBrand = emphasised && !isDark;
  const strong = onBrand ? '#FFFFFF' : theme.palette.text.primary;
  return (
    <Card
      elevation={0}
      onClick={onClick}
      sx={{
        p: 2,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.75,
        borderRadius: '16px',
        border: '1px solid',
        borderColor: isDark ? theme.palette.divider : 'transparent',
        background: emphasised && !isDark ? theme.palette.sidebar.hero : isDark ? theme.palette.sidebar.hero : theme.palette.background.paper,
        boxShadow: isDark ? 'none' : `0 12px 16px -8px ${alpha(theme.palette.primary.light, 0.3)}`,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform .18s ease',
        '&:hover': onClick ? { transform: 'translateY(-2px)' } : undefined,
        '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } }
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.25}>
        {Icon ? (
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              background: isDark ? alpha(accent, 0.18) : '#FFFFFF',
              color: accent
            }}
          >
            <Icon sx={{ fontSize: 20 }} />
          </Box>
        ) : null}
        <Typography sx={{ fontSize: 14, fontWeight: 500, lineHeight: '20px', color: strong }}>
          {label}
        </Typography>
      </Stack>

      {loading ? (
        <Skeleton variant="text" width="60%" height={42} />
      ) : (
        <Typography
          sx={{
            // Pinned, not inherited — see the note above the component.
            fontFamily: '"Inter", "SF Pro Display", system-ui, sans-serif',
            fontVariantNumeric: 'tabular-nums',
            fontSize: 28,
            fontWeight: 600,
            lineHeight: '34px',
            letterSpacing: '-.01em',
            color: strong
          }}
        >
          {value}
        </Typography>
      )}

      {caption ? (
        <Typography sx={{ fontSize: 12, lineHeight: '16px', color: onBrand ? '#FFFFFF' : 'text.secondary', mt: 'auto', pt: isDark ? 1.5 : 0, borderTop: isDark ? `1px solid ${theme.palette.divider}` : 'none' }}>
          {caption}
        </Typography>
      ) : null}
    </Card>
  );
};

export default MetricCard;
