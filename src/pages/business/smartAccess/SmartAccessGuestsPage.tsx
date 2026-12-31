import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { useSnackbar } from 'notistack';
import DataTable, { DataTableColumn } from '../../../components/common/DataTable';
import LogoLoader from '../../../components/LogoLoader';
import { Credential, errorText, smartAccessApi, useSmartAccessPermissions } from '../../../services/smartAccess';
import { CredentialStatusChip, NotConfiguredNotice, SmartAccessShell, when } from './common';
import MakeKeyDialog from './MakeKeyDialog';

const STATUS_FILTERS = [
  { value: 'CURRENT', label: 'Current (live and pending removal)' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REVOCATION_PENDING', label: 'Removal pending' },
  { value: 'REVOKED', label: 'Revoked' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'ALL', label: 'All' }
];

/** Guests' door keys. Issued and removed automatically from the stay; staff step in only when something needs a hand. */
const SmartAccessGuestsPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const perms = useSmartAccessPermissions();
  const [rows, setRows] = useState<Credential[]>([]);
  const [status, setStatus] = useState('CURRENT');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<{ credential: Credential; secret: string } | null>(null);
  const [revoking, setRevoking] = useState<Credential | null>(null);
  const [reason, setReason] = useState('');
  const [recording, setRecording] = useState<Credential | null>(null);
  const [manualKey, setManualKey] = useState('');
  const [making, setMaking] = useState<{ credential: Credential; mode: 'NEW' | 'DUPLICATE' } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, overview] = await Promise.all([smartAccessApi.guestAccess({ status, q: query || undefined }), smartAccessApi.overview().catch(() => null)]);
      setRows(list);
      setEnabled(Boolean(overview?.enabled));
    } catch (err) {
      setError(errorText(err, 'Could not load guest access.'));
    } finally {
      setLoading(false);
    }
  }, [status, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, run: () => Promise<unknown>, done: string) => {
    setBusy(id);
    try {
      await run();
      enqueueSnackbar(done, { variant: 'success' });
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const reveal = async (c: Credential) => {
    setBusy(c.id);
    try {
      const { secret } = await smartAccessApi.reveal(c.id);
      setRevealed({ credential: c, secret });
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const columns: DataTableColumn<Credential>[] = [
    {
      key: 'holderName',
      label: 'Guest',
      minWidth: 170,
      render: (c) => (
        <Box>
          <Typography fontWeight={600}>{c.holderName || 'Guest'}</Typography>
          {c.booking && <Typography variant="caption" color="text.secondary">{c.booking.bookingNumber}</Typography>}
        </Box>
      )
    },
    { key: 'lock', label: 'Room / lock', render: (c) => (c.lock.room ? `Room ${c.lock.room.roomNumber}` : c.lock.areaName || c.lock.name) },
    { key: 'credentialTypeLabel', label: 'Key type' },
    { key: 'validFrom', label: 'Valid', minWidth: 190, render: (c) => <Typography variant="body2">{when(c.validFrom)} →<br />{when(c.validUntil)}</Typography> },
    {
      key: 'status',
      label: 'Status',
      render: (c) => (
        <Tooltip describeChild title={c.lastError || c.revokeReason || ''}>
          <Stack spacing={0.5} alignItems="flex-start">
            <span><CredentialStatusChip status={c.status} onsite={c.requiresOnsiteAction} /></span>
            {c.awaitingAction === 'ENCODE' && c.status === 'PENDING' && <Chip size="small" variant="outlined" label="Card to make" />}
            {c.pendingOperation && <Chip size="small" variant="outlined" color="info" label={c.pendingOperation === 'REVOKE' ? 'Cancelling cards…' : 'Writing card…'} />}
            {c.needsNewCard && c.status === 'ACTIVE' && (
              <Tooltip describeChild title="The stay changed. The cards already made still carry the old end time, so make a new card.">
                <Chip size="small" color="warning" label="Needs new card" />
              </Tooltip>
            )}
            {c.madeOnEncoder && c.cardCount > 1 && <Typography variant="caption" color="text.secondary">{c.cardCount} cards</Typography>}
          </Stack>
        </Tooltip>
      )
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      minWidth: 220,
      render: (c) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end" flexWrap="wrap" useFlexGap>
          {c.status === 'ACTIVE' && c.hasSecret && <Button size="small" disabled={busy === c.id} onClick={() => void reveal(c)}>Show PIN</Button>}
          {c.status === 'PENDING' && c.awaitingAction === 'RECORD' && (
            <Button size="small" onClick={() => { setManualKey(''); setRecording(c); }}>Record key</Button>
          )}
          {c.madeOnEncoder && !c.pendingOperation && (c.status === 'PENDING' || c.status === 'FAILED') && c.awaitingAction === 'ENCODE' && (
            <Button size="small" variant="contained" onClick={() => setMaking({ credential: c, mode: 'NEW' })}>Make key</Button>
          )}
          {c.madeOnEncoder && c.pendingOperation?.startsWith('ENCODE') && (
            <Button size="small" onClick={() => setMaking({ credential: c, mode: c.pendingOperation === 'ENCODE_DUPLICATE' ? 'DUPLICATE' : 'NEW' })}>Follow card</Button>
          )}
          {c.madeOnEncoder && !c.pendingOperation && c.status === 'ACTIVE' && (
            <>
              <Button size="small" variant={c.needsNewCard ? 'contained' : 'text'} onClick={() => setMaking({ credential: c, mode: 'NEW' })}>New card</Button>
              {!c.needsNewCard && <Button size="small" onClick={() => setMaking({ credential: c, mode: 'DUPLICATE' })}>Duplicate</Button>}
            </>
          )}
          {c.status === 'FAILED' && c.awaitingAction !== 'ENCODE' && <Button size="small" disabled={busy === c.id} onClick={() => void act(c.id, () => smartAccessApi.retry(c.id), 'Retrying')}>Retry</Button>}
          {c.status === 'REVOCATION_PENDING' && c.requiresOnsiteAction && (
            <Tooltip describeChild title="Confirm once the key has been deleted at the lock itself">
              <Button size="small" disabled={busy === c.id} onClick={() => void act(c.id, () => smartAccessApi.confirmRemoved(c.id), 'Marked as removed')}>Removed at lock</Button>
            </Tooltip>
          )}
          {['ACTIVE', 'PENDING', 'FAILED'].includes(c.status) && (
            <Button size="small" color="error" disabled={busy === c.id} onClick={() => { setReason(''); setRevoking(c); }}>Revoke</Button>
          )}
        </Stack>
      )
    }
  ];

  return (
    <SmartAccessShell
      title="Guest access"
      subtitle="Keys are issued when a guest checks into a room with a lock and removed at check-out, cancellation or a room move. Showing a PIN is recorded in the history."
    >
      {!loading && !enabled && <NotConfiguredNotice canManage={perms.manage} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} mb={2}>
        <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 240 }}>
          {STATUS_FILTERS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
        </TextField>
        <TextField
          size="small"
          placeholder="Guest, booking number or room"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> }}
          sx={{ width: { xs: '100%', sm: 340 } }}
          inputProps={{ 'aria-label': 'Search guest access' }}
        />
      </Stack>
      {loading ? <LogoLoader inline minHeight={160} label="Loading guest access" /> : <DataTable columns={columns} rows={rows} rowKey={(c) => c.id} emptyText="No guest keys match." minWidth={980} />}

      <Dialog open={Boolean(revealed)} onClose={() => setRevealed(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Door PIN · {revealed?.credential.lock.room ? `Room ${revealed.credential.lock.room.roomNumber}` : revealed?.credential.lock.name}</DialogTitle>
        <DialogContent>
          <Typography variant="h3" textAlign="center" sx={{ letterSpacing: 6, fontFamily: 'monospace', my: 2 }}>{revealed?.secret}</Typography>
          <DialogContentText variant="body2">
            For {revealed?.credential.holderName || 'the guest'}, valid {when(revealed?.credential.validFrom)} to {when(revealed?.credential.validUntil)}. Share it with the guest only. This PIN works only once the lock accepts it; it is not proof the door was opened.
          </DialogContentText>
        </DialogContent>
        <DialogActions><Button onClick={() => setRevealed(null)}>Close</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(revoking)} onClose={() => setRevoking(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Revoke this key?</DialogTitle>
        <DialogContent>
          <DialogContentText variant="body2" mb={2}>
            The guest loses door access through HotelOpX. If the lock has no gateway, someone must delete the key at the lock; the key stays listed until then.
          </DialogContentText>
          <TextField fullWidth size="small" label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 200 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRevoking(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => { const c = revoking!; setRevoking(null); void act(c.id, () => smartAccessApi.revoke(c.id, reason.trim() || undefined), 'Revocation started'); }}>Revoke</Button>
        </DialogActions>
      </Dialog>

      <MakeKeyDialog
        credential={making?.credential ?? null}
        mode={making?.mode ?? 'NEW'}
        onClose={(changed) => { setMaking(null); if (changed) void load(); }}
      />

      <Dialog open={Boolean(recording)} onClose={() => setRecording(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Record the key you set at the lock</DialogTitle>
        <DialogContent>
          <DialogContentText variant="body2" mb={2}>
            This lock is managed by hand. Set the PIN or card on the lock first, then record it here so it can be shared with the guest. It is stored encrypted.
          </DialogContentText>
          <TextField fullWidth size="small" label="PIN or card number" value={manualKey} onChange={(e) => setManualKey(e.target.value)} inputProps={{ maxLength: 32 }} autoComplete="off" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecording(null)}>Cancel</Button>
          <Button variant="contained" disabled={manualKey.trim().length < 4} onClick={() => { const c = recording!; setRecording(null); void act(c.id, () => smartAccessApi.recordKey(c.id, manualKey.trim()), 'Key recorded'); }}>Save</Button>
        </DialogActions>
      </Dialog>
    </SmartAccessShell>
  );
};

export default SmartAccessGuestsPage;
