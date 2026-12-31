import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, IconButton, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme } from '@mui/material';
import AutorenewRounded from '@mui/icons-material/AutorenewRounded';
import BatteryAlertRounded from '@mui/icons-material/BatteryAlertRounded';
import { useNavigate } from 'react-router-dom';
import LogoLoader from '../../../components/LogoLoader';
import { errorText, Overview, smartAccessApi, useSmartAccessPermissions } from '../../../services/smartAccess';
import { ConnectivityChip, eventLabel, NotConfiguredNotice, SmartAccessShell, StatTile, when } from './common';

const SmartAccessDashboardPage = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const perms = useSmartAccessPermissions();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await smartAccessApi.overview());
    } catch (err) {
      setError(errorText(err, 'Could not load the smart access dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SmartAccessShell
      title="Smart Access"
      subtitle="Door locks, guest keys and staff access in one place. Lock states are shown only as the provider last confirmed them."
      actions={
        <IconButton onClick={() => void load()} title="Refresh" aria-label="Refresh">
          <AutorenewRounded />
        </IconButton>
      }
    >
      {loading && !data && <LogoLoader inline minHeight={160} label="Loading smart access" />}
      {error && <Alert severity="error" sx={{ mb: 3 }} action={<Button onClick={() => void load()}>Retry</Button>}>{error}</Alert>}
      {data && (
        <>
          {!data.enabled && <NotConfiguredNotice canManage={perms.manage} />}
          {data.lastError && <Alert severity="warning" sx={{ mb: 3 }}>Last sync problem: {data.lastError}</Alert>}

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 2, mb: 2 }}>
            <StatTile label="Registered locks" value={data.locks.total} color={theme.palette.primary.main} />
            <StatTile label="Online" value={data.locks.online} color={theme.palette.success.main} hint="Confirmed by the provider" />
            <StatTile label="Offline" value={data.locks.offline} color={theme.palette.error.main} />
            <StatTile label="Not verified" value={data.locks.unverified} color={theme.palette.text.disabled} hint="State cannot be confirmed" />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 2, mb: 3 }}>
            <StatTile label="Active keys" value={data.credentials.active} color={theme.palette.success.main} />
            <StatTile label="Pending" value={data.credentials.pending} color={theme.palette.warning.main} hint="Being issued or waiting for staff" />
            <StatTile label="Need attention" value={data.credentials.failed + data.credentials.revocationPending} color={theme.palette.error.main} hint="Failed, or waiting to be removed" />
            <StatTile label="Expired" value={data.credentials.expired} color={theme.palette.text.disabled} />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, gap: 2 }}>
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', minWidth: 0 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Box>
                  <Typography variant="h6">Recent access activity</Typography>
                  <Typography variant="body2" color="text.secondary">Door events reported by locks, and actions taken in HotelOpX.</Typography>
                </Box>
                <Button size="small" onClick={() => navigate('/business/smart-access/history')}>View all</Button>
              </Stack>
              {data.recentActivity.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>No activity yet.</Typography>
              ) : (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Event</TableCell>
                        <TableCell>Lock</TableCell>
                        <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Source</TableCell>
                        <TableCell>Time</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.recentActivity.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell>
                            {eventLabel(e.eventType)}
                            {e.outcome === 'FAILURE' && <Chip size="small" color="error" label="Failed" sx={{ ml: 1 }} />}
                          </TableCell>
                          <TableCell>{e.lock ? `${e.lock.name}${e.lock.roomNumber ? ` · Room ${e.lock.roomNumber}` : ''}` : '—'}</TableCell>
                          <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                            <Chip size="small" variant="outlined" label={e.source === 'LOCK' ? 'Reported by lock' : 'HotelOpX action'} />
                          </TableCell>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>{when(e.occurredAt, 'dd MMM, HH:mm')}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}
            </Paper>

            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', minWidth: 0 }}>
              <Typography variant="h6">Locks requiring attention</Typography>
              <Typography variant="body2" color="text.secondary" mb={1.5}>Offline, low battery, or reporting an error.</Typography>
              {data.attention.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>Nothing needs attention.</Typography>
              ) : (
                <Stack spacing={1}>
                  {data.attention.map((l) => (
                    <Paper key={l.id} variant="outlined" sx={{ p: 1.5, borderRadius: '10px' }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography fontWeight={600} noWrap>{l.name}{l.roomNumber ? ` · Room ${l.roomNumber}` : ''}</Typography>
                          {l.lastError && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{l.lastError}</Typography>}
                        </Box>
                        <Stack direction="row" spacing={0.5} alignItems="center" flexShrink={0}>
                          {typeof l.batteryLevel === 'number' && l.batteryLevel <= 20 && (
                            <Chip size="small" color="warning" icon={<BatteryAlertRounded />} label={`${l.batteryLevel}%`} />
                          )}
                          <ConnectivityChip value={l.connectivity} checkedAt={l.statusCheckedAt} />
                        </Stack>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
              {((data.connections?.length ?? 0) > 1 || (data.bridges?.length ?? 0) > 0) && (
                <Box mt={2}>
                  <Typography variant="subtitle2" mb={0.5}>Lock systems</Typography>
                  <Stack spacing={0.75}>
                    {data.connections?.map((c) => (
                      <Stack key={c.provider} direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Typography variant="body2" noWrap>{c.name}{c.isDefault ? ' (default)' : ''}</Typography>
                        <Chip size="small" variant="outlined" color={!c.enabled ? 'default' : c.lastError ? 'warning' : 'success'} label={!c.enabled ? 'Off' : c.lastError ? 'Problem' : 'On'} title={c.lastError ?? undefined} />
                      </Stack>
                    ))}
                    {data.bridges?.map((b) => (
                      <Stack key={b.id} direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Typography variant="body2" noWrap>Bridge · {b.name}</Typography>
                        <Stack direction="row" spacing={0.5}>
                          <Chip size="small" variant="outlined" color={b.online ? 'success' : 'error'} label={b.online ? 'Online' : 'Offline'} />
                          {b.online && <Chip size="small" variant="outlined" color={b.linkStatus === 'UP' ? 'success' : 'error'} label={b.linkStatus === 'UP' ? 'Lock server connected' : 'Lock server not connected'} />}
                        </Stack>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              )}
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
                Status last synced {when(data.lastDeviceSyncAt)} · events {when(data.lastEventSyncAt)}
              </Typography>
            </Paper>
          </Box>
        </>
      )}
    </SmartAccessShell>
  );
};

export default SmartAccessDashboardPage;
