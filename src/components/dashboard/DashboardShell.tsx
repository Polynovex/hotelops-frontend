import React from 'react';
import { Box, Container, Stack, Typography } from '@mui/material';
import Layout from '../Layout';

interface DashboardShellProps {
  /** Small uppercase line above the title: where the user is. */
  eyebrow: string;
  title: string;
  /** One line naming what this screen is for. */
  subtitle?: string;
  /** Status chips, a refresh control, a date — sits opposite the title. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The frame every role dashboard sits in.
 *
 * Exists so the nine landing screens share one rhythm — the same page padding,
 * the same distance from title to first card, the same maximum width — instead
 * of each page inventing its own and drifting apart. The heading is rendered
 * once, here; pages that also printed their own title ended up showing it
 * twice.
 */
const DashboardShell = ({ title, subtitle, actions, children }: DashboardShellProps) => (
  <Layout>
    <Container maxWidth="xl" disableGutters>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" component="h1" sx={{ textWrap: 'balance' }}>
            {title}
          </Typography>
          {subtitle ? (
            <Typography variant="body1" sx={{ mt: 0.5, color: 'text.secondary', maxWidth: '62ch' }}>
              {subtitle}
            </Typography>
          ) : null}
        </Box>
        {actions ? <Box sx={{ flexShrink: 0 }}>{actions}</Box> : null}
      </Stack>

      {/* One spacing scale down the page, so sections never collide or drift. */}
      <Stack spacing={3}>{children}</Stack>
    </Container>
  </Layout>
);

export default DashboardShell;
