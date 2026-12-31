import type { ElementType, ReactNode } from 'react';
import { Avatar, Box, Container, Paper, Stack, Typography } from '@mui/material';
import Layout from '../../../components/Layout';
import { designTokens } from '../../../theme/theme';

/**
 * Building blocks shared by the Group pages and Properties, so every page in
 * the group area looks like the rest of the platform: a header with one line
 * of help, metric cards, and card sections with an icon heading.
 */

export const GroupShell = ({
  title,
  subtitle,
  actions,
  maxWidth = 'xl',
  children
}: {
  title: ReactNode;
  subtitle: ReactNode;
  actions?: ReactNode;
  maxWidth?: 'md' | 'lg' | 'xl';
  children: ReactNode;
}) => (
  <Layout>
    <Container maxWidth={maxWidth} sx={{ py: { xs: 2, md: 4 }, overflowX: 'hidden' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 3 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 760 }}>
            {subtitle}
          </Typography>
        </Box>
        {actions && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {actions}
          </Stack>
        )}
      </Stack>
      {children}
    </Container>
  </Layout>
);

/** A card with an icon heading, as on the audit trail and Properties pages. */
export const SectionCard = ({
  icon: Icon,
  title,
  subtitle,
  action,
  children
}: {
  icon: ElementType;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      alignItems={{ sm: 'center' }}
      justifyContent="space-between"
      sx={{ p: 2.5, borderBottom: 1, borderColor: 'divider' }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Icon color="primary" />
        <Box>
          <Typography variant="h6" fontWeight={700}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
      </Stack>
      {action}
    </Stack>
    {children}
  </Paper>
);

/** Table header row styling used across the group pages. */
export const headSx = { '& th': { bgcolor: 'action.hover', fontWeight: 600, color: 'text.secondary', whiteSpace: 'nowrap' } };

/** Bold totals row at the foot of a table. */
export const totalSx = { '& td': { fontWeight: 700, borderTop: 2, borderColor: 'divider', bgcolor: 'action.hover' } };

/** A property's initial and name, as in the Properties list. */
export const PropertyName = ({ name, caption }: { name: string; caption?: ReactNode }) => (
  <Stack direction="row" spacing={1.5} alignItems="center">
    <Avatar variant="rounded" sx={{ width: 32, height: 32, bgcolor: 'action.selected', color: 'text.primary', fontWeight: 700, fontSize: 14 }}>
      {String(name || '?').trim().charAt(0).toUpperCase()}
    </Avatar>
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{name}</Typography>
      {caption && (
        <Typography variant="caption" color="text.secondary">
          {caption}
        </Typography>
      )}
    </Box>
  </Stack>
);

/** Quiet empty state inside a card. */
export const EmptyNote = ({ icon: Icon, title, hint }: { icon: ElementType; title: string; hint?: string }) => (
  <Stack alignItems="center" spacing={1} sx={{ py: 5, px: 2, textAlign: 'center' }}>
    <Icon sx={{ fontSize: 36, color: 'text.disabled' }} />
    <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
    {hint && (
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
        {hint}
      </Typography>
    )}
  </Stack>
);

/**
 * Chart series colours from the brand tokens, in fixed order (checked for
 * colour-blind separation). Amber is low-contrast on white, so every chart
 * using it sits above a table of the same figures and has a legend.
 */
export const SERIES = [designTokens.orange, designTokens.blue, designTokens.amber, designTokens.violet] as const;

export const axisTick = { fill: designTokens.textSecondary, fontSize: 12 };
export const gridStroke = designTokens.border;
