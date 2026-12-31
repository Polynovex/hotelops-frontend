import React from 'react';
import { Alert, Box, Chip, Container, Paper, Stack, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import { format, formatDistanceToNow } from 'date-fns';
import { useLocation, useNavigate } from 'react-router-dom';
import Layout from '../../../components/Layout';
import { Connectivity, CredentialStatus, useSmartAccessPermissions } from '../../../services/smartAccess';

/** The module's pages, shown as tabs to whoever may open them. */
const TABS = [
  { label: 'Dashboard', path: '/business/smart-access', need: 'view' },
  { label: 'Devices', path: '/business/smart-access/devices', need: 'view' },
  { label: 'Guest access', path: '/business/smart-access/guests', need: 'guest' },
  { label: 'Staff access', path: '/business/smart-access/staff', need: 'staff' },
  { label: 'Access history', path: '/business/smart-access/history', need: 'view' },
  { label: 'Providers', path: '/business/smart-access/providers', need: 'view' },
  { label: 'Settings', path: '/business/smart-access/settings', need: 'manage' }
] as const;

export const SmartAccessShell = ({
  title,
  subtitle,
  actions,
  children
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const perms = useSmartAccessPermissions();
  const tabs = TABS.filter((t) => perms[t.need]);
  const current = [...tabs].sort((a, b) => b.path.length - a.path.length).find((t) => location.pathname === t.path || location.pathname.startsWith(`${t.path}/`));
  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 }, overflowX: 'hidden' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={1.5} mb={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h4">{title}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720, mt: 0.5 }}>
              {subtitle}
            </Typography>
          </Box>
          {actions && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{actions}</Stack>}
        </Stack>
        <Tabs
          value={current?.path ?? false}
          onChange={(_e, path) => navigate(path)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
        >
          {tabs.map((t) => (
            <Tab key={t.path} value={t.path} label={t.label} sx={{ textTransform: 'none', minWidth: 0 }} />
          ))}
        </Tabs>
        {children}
      </Container>
    </Layout>
  );
};

const CONNECTIVITY: Record<Connectivity, { label: string; color: 'success' | 'error' | 'default'; help: string }> = {
  ONLINE: { label: 'Online', color: 'success', help: 'Confirmed reachable by the provider' },
  OFFLINE: { label: 'Offline', color: 'error', help: 'The provider reports it unreachable' },
  UNKNOWN: { label: 'Not verified', color: 'default', help: 'HotelOpX cannot confirm this lock’s current state' }
};

export const ConnectivityChip = ({ value, checkedAt }: { value: Connectivity; checkedAt?: string | null }) => {
  const meta = CONNECTIVITY[value] ?? CONNECTIVITY.UNKNOWN;
  const when = checkedAt ? `Last confirmed ${formatDistanceToNow(new Date(checkedAt), { addSuffix: true })}` : 'Never confirmed';
  return (
    <Tooltip describeChild title={`${meta.help}. ${when}.`}>
      <Chip size="small" label={meta.label} color={meta.color} variant={value === 'UNKNOWN' ? 'outlined' : 'filled'} />
    </Tooltip>
  );
};

const STATUS: Record<CredentialStatus, { label: string; color: 'success' | 'error' | 'warning' | 'default' | 'info' }> = {
  PENDING: { label: 'Pending', color: 'warning' },
  PROCESSING: { label: 'Processing', color: 'info' },
  ACTIVE: { label: 'Active', color: 'success' },
  FAILED: { label: 'Failed', color: 'error' },
  REVOCATION_PENDING: { label: 'Revocation pending', color: 'warning' },
  REVOKED: { label: 'Revoked', color: 'default' },
  EXPIRED: { label: 'Expired', color: 'default' }
};

export const CredentialStatusChip = ({ status, onsite }: { status: CredentialStatus; onsite?: boolean }) => {
  const meta = STATUS[status] ?? { label: status, color: 'default' as const };
  return <Chip size="small" label={onsite && status === 'REVOCATION_PENDING' ? 'Remove at lock' : meta.label} color={meta.color} variant={meta.color === 'default' ? 'outlined' : 'filled'} />;
};

export const when = (value: string | null | undefined, pattern = 'dd MMM yyyy, HH:mm') => (value ? format(new Date(value), pattern) : '—');

export const StatTile = ({ label, value, color, hint }: { label: string; value: React.ReactNode; color: string; hint?: string }) => (
  <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
    <Stack direction="row" alignItems="center" spacing={1}>
      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
      <Typography sx={{ fontSize: 14, fontWeight: 500, color: 'text.secondary' }}>{label}</Typography>
    </Stack>
    <Typography sx={{ fontSize: 28, fontWeight: 600, mt: 1, lineHeight: 1.2 }}>{value}</Typography>
    {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
  </Paper>
);

/** Shown on pages that need a provider before they do anything. */
export const NotConfiguredNotice = ({ canManage }: { canManage: boolean }) => (
  <Alert severity="info" sx={{ mb: 3 }}>
    Smart access is not switched on yet.{' '}
    {canManage ? 'Choose your lock provider and enter its credentials in Settings, then register your locks.' : 'Ask a manager to set it up in Smart Access settings.'}
  </Alert>
);

export const EVENT_LABEL: Record<string, string> = {
  UNLOCK_PIN: 'Unlocked with PIN',
  UNLOCK_CARD: 'Unlocked with card',
  UNLOCK_FINGERPRINT: 'Unlocked with fingerprint',
  UNLOCK_REMOTE: 'Unlocked remotely',
  UNLOCK_QR: 'Unlocked with QR code',
  UNLOCK_FACE: 'Unlocked with face',
  CREDENTIAL_ISSUED: 'Key issued',
  CREDENTIAL_REVOKED: 'Key revoked',
  CREDENTIAL_CANCELLED: 'Key cancelled before issue',
  CREDENTIAL_FAILED: 'Key could not be issued',
  CREDENTIAL_RETRY: 'Key retried',
  CREDENTIAL_RECORDED: 'Key recorded by staff',
  CREDENTIAL_REMOVED_AT_LOCK: 'Removed at the lock (staff confirmed)',
  REVOCATION_FAILED: 'Revocation failed',
  REVOKE_REQUESTED: 'Revocation requested',
  PIN_REVEALED: 'PIN viewed',
  STAFF_ACCESS_GRANTED: 'Staff access given',
  STAFF_ACCESS_REVOKED: 'Staff access revoked',
  DEVICE_REGISTERED: 'Lock registered',
  DEVICE_UPDATED: 'Lock updated',
  DEVICE_DEACTIVATED: 'Lock deactivated',
  DEVICE_REMOVED: 'Lock removed',
  SETTINGS_UPDATED: 'Settings changed',
  UNLOCK_APP: 'Unlocked with phone app',
  UNLOCK_OTHER: 'Unlocked',
  ACCESS_DENIED: 'Entry refused by the lock',
  CARD_REQUESTED: 'Card requested at the desk',
  CARD_DUPLICATE_REQUESTED: 'Duplicate card requested',
  CARD_ENCODED: 'Key card made',
  CARD_DUPLICATED: 'Duplicate card made',
  CARD_FAILED: 'Card could not be made',
  CONNECTION_UPDATED: 'Lock system connection changed',
  ENCODER_ADDED: 'Encoder added',
  BRIDGE_ADDED: 'Bridge added',
  BRIDGE_REMOVED: 'Bridge removed'
};

export const eventLabel = (type: string) => EVENT_LABEL[type] ?? type.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
