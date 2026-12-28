import React from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { CalendarTodayOutlined, RefreshRounded } from '@mui/icons-material';
import { format } from 'date-fns';
import Layout from '../Layout';

interface DashboardShellProps {
  /** Where the user is (kept for screen readers and older callers). */
  eyebrow?: string;
  title: string;
  /** One line naming what this screen is for. */
  subtitle?: string;
  /** Extra controls, shown before the date and Refresh. */
  actions?: React.ReactNode;
  /** Shows the owner dashboard's Refresh button. */
  onRefresh?: () => void;
  refreshing?: boolean;
  children: React.ReactNode;
}

/**
 * The frame every role dashboard sits in, in the owner dashboard's pattern:
 * "Welcome back" heading with a one-line purpose, the date pill and a Refresh
 * button opposite, and one spacing scale down the page. Keeping it here means
 * the receptionist's, accountant's and housekeeper's screens read as the same
 * product as the owner's, and cannot drift apart again.
 */
const DashboardShell = ({ eyebrow, title, subtitle, actions, onRefresh, refreshing, children }: DashboardShellProps) => (
  <Layout>
    <Stack spacing={3} aria-label={eyebrow}>
      <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ md: 'center' }} justifyContent="space-between" spacing={2}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h4" component="h1">
            {title}
          </Typography>
          {subtitle ? (
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              {subtitle}
            </Typography>
          ) : null}
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ flexShrink: 0 }}>
          {actions}
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ bgcolor: 'background.paper', border: (t) => `1px solid ${t.palette.divider}`, borderRadius: '10px', px: 1.5, py: 1.25 }}
          >
            <CalendarTodayOutlined sx={{ fontSize: 16 }} />
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Today</Typography>
            <Box sx={{ width: '1px', height: 16, bgcolor: 'divider' }} />
            <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{format(new Date(), 'dd MMM yyyy')}</Typography>
          </Stack>
          {onRefresh ? (
            <Button variant="contained" color="secondary" startIcon={<RefreshRounded />} onClick={onRefresh} disabled={refreshing}>
              Refresh
            </Button>
          ) : null}
        </Stack>
      </Stack>

      {children}
    </Stack>
  </Layout>
);

export default DashboardShell;
