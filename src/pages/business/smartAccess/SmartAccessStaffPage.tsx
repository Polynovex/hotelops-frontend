import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import { format } from 'date-fns';
import { useSnackbar } from 'notistack';
import DataTable, { DataTableColumn } from '../../../components/common/DataTable';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import LogoLoader from '../../../components/LogoLoader';
import { Credential, CredentialType, errorText, Overview, SmartLock, smartAccessApi, StaffGrant, useSmartAccessPermissions } from '../../../services/smartAccess';
import { CredentialStatusChip, NotConfiguredNotice, SmartAccessShell, when } from './common';
import MakeKeyDialog from './MakeKeyDialog';

type Candidate = Awaited<ReturnType<typeof smartAccessApi.staffCandidates>>[number];

const TYPE_LABEL: Record<CredentialType, string> = { PIN: 'PIN code', RFID_CARD: 'Key card', BLUETOOTH_EKEY: 'Phone key (Bluetooth)', MOBILE_KEY: 'Mobile key' };
const roleLabel = (role: string) => role.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const local = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");

/** Time-limited door access for named staff, to the locks chosen. Nobody gets every room by default. */
const SmartAccessStaffPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const perms = useSmartAccessPermissions();
  const [grants, setGrants] = useState<StaffGrant[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const settings = overview?.policy ?? null;
  const enabled = Boolean(overview?.enabled);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [locks, setLocks] = useState<SmartLock[]>([]);
  const [person, setPerson] = useState<Candidate | null>(null);
  const [chosen, setChosen] = useState<SmartLock[]>([]);
  const [type, setType] = useState<CredentialType>('PIN');
  const [from, setFrom] = useState(local(new Date()));
  const [until, setUntil] = useState(local(new Date(Date.now() + 8 * 3600_000)));
  const [purpose, setPurpose] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [saving, setSaving] = useState(false);
  const [toRevoke, setToRevoke] = useState<StaffGrant | null>(null);
  const [revealed, setRevealed] = useState<{ lock: string; secret: string } | null>(null);
  const [making, setMaking] = useState<{ credential: Credential; mode: 'NEW' | 'DUPLICATE' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rows, summary] = await Promise.all([smartAccessApi.staffAccess(), smartAccessApi.overview().catch(() => null)]);
      setGrants(rows);
      setOverview(summary);
    } catch (err) {
      setError(errorText(err, 'Could not load staff access.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openGrant = async () => {
    setPerson(null);
    setChosen([]);
    setPurpose('');
    setIdentifier('');
    setType(settings?.defaultCredentialType || 'PIN');
    setFrom(local(new Date()));
    setUntil(local(new Date(Date.now() + 8 * 3600_000)));
    setOpen(true);
    try {
      const [people, lockRows] = await Promise.all([smartAccessApi.staffCandidates(), smartAccessApi.locks()]);
      setCandidates(people);
      setLocks(lockRows.filter((l) => l.isActive));
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    }
  };

  const supportedTypes = useMemo(() => {
    const sets = chosen.map((l) => l.capabilities?.credentialTypes ?? []);
    if (sets.length === 0) return ['PIN', 'BLUETOOTH_EKEY', 'RFID_CARD'] as CredentialType[];
    return sets.reduce((acc, s) => acc.filter((t) => s.includes(t)));
  }, [chosen]);

  const isManual = chosen.some((l) => l.capabilities?.staffRecorded ?? l.provider === 'MANUAL');
  const hours = (new Date(until).getTime() - new Date(from).getTime()) / 3600_000;
  const maxHours = settings?.maxStaffGrantHours ?? 168;
  const windowError = Number.isNaN(hours) || hours <= 0 ? 'The end must be after the start.' : hours > maxHours ? `At most ${maxHours} hours at a time (see Settings).` : '';

  const grant = async () => {
    if (!person) return;
    setSaving(true);
    try {
      const result = await smartAccessApi.grantStaff({
        userId: person.id,
        lockIds: chosen.map((l) => l.id),
        credentialType: type,
        validFrom: new Date(from).toISOString(),
        validUntil: new Date(until).toISOString(),
        purpose: purpose.trim() || null,
        holderIdentifier: identifier.trim() || null
      });
      const failed = result.credentials.filter((c) => c.status === 'FAILED').length;
      enqueueSnackbar(failed ? `Access granted, but ${failed} lock(s) failed. Check the list.` : 'Access granted', { variant: failed ? 'warning' : 'success' });
      setOpen(false);
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async () => {
    if (!toRevoke) return;
    const id = toRevoke.id;
    setToRevoke(null);
    try {
      await smartAccessApi.revokeStaff(id);
      enqueueSnackbar('Staff access revoked', { variant: 'success' });
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    }
  };

  const reveal = async (credentialId: string, lock: string) => {
    try {
      const { secret } = await smartAccessApi.reveal(credentialId);
      setRevealed({ lock, secret });
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    }
  };

  const columns: DataTableColumn<StaffGrant>[] = [
    {
      key: 'user',
      label: 'Staff member',
      minWidth: 170,
      render: (g) => (
        <Box>
          <Typography fontWeight={600}>{g.user.firstName} {g.user.lastName}</Typography>
          <Typography variant="caption" color="text.secondary">{roleLabel(g.user.role)}{g.purpose ? ` · ${g.purpose}` : ''}</Typography>
        </Box>
      )
    },
    {
      key: 'credentials',
      label: 'Doors',
      minWidth: 260,
      render: (g) => (
        <Stack spacing={0.5}>
          {g.credentials.map((c) => (
            <Stack key={c.id} direction="row" spacing={1} alignItems="center">
              <Typography variant="body2" sx={{ minWidth: 90 }}>{c.lock.room ? `Room ${c.lock.room.roomNumber}` : c.lock.areaName || c.lock.name}</Typography>
              <CredentialStatusChip status={c.status} onsite={c.requiresOnsiteAction} />
              {c.status === 'ACTIVE' && c.hasSecret && <Button size="small" onClick={() => void reveal(c.id, c.lock.room ? `Room ${c.lock.room.roomNumber}` : c.lock.name)}>Show</Button>}
              {c.status === 'PENDING' && c.awaitingAction === 'ENCODE' && c.madeOnEncoder && !c.pendingOperation && <Button size="small" variant="contained" onClick={() => setMaking({ credential: c, mode: 'NEW' })}>Make key</Button>}
              {c.madeOnEncoder && c.pendingOperation?.startsWith('ENCODE') && <Button size="small" onClick={() => setMaking({ credential: c, mode: c.pendingOperation === 'ENCODE_DUPLICATE' ? 'DUPLICATE' : 'NEW' })}>Writing card…</Button>}
              {c.madeOnEncoder && !c.pendingOperation && c.status === 'ACTIVE' && (
                <>
                  <Button size="small" onClick={() => setMaking({ credential: c, mode: 'NEW' })}>New card</Button>
                  <Button size="small" onClick={() => setMaking({ credential: c, mode: 'DUPLICATE' })}>Duplicate</Button>
                </>
              )}
              {c.status === 'FAILED' && c.awaitingAction !== 'ENCODE' && <Button size="small" onClick={() => void smartAccessApi.retry(c.id).then(load).catch((err) => enqueueSnackbar(errorText(err), { variant: 'error' }))}>Retry</Button>}
              {c.status === 'REVOCATION_PENDING' && c.requiresOnsiteAction && <Button size="small" onClick={() => void smartAccessApi.confirmRemoved(c.id).then(load).catch((err) => enqueueSnackbar(errorText(err), { variant: 'error' }))}>Removed at lock</Button>}
            </Stack>
          ))}
        </Stack>
      )
    },
    { key: 'credentialType', label: 'Key type', render: (g) => TYPE_LABEL[g.credentialType] ?? g.credentialType },
    { key: 'validFrom', label: 'Valid', minWidth: 190, render: (g) => <Typography variant="body2">{when(g.validFrom)} →<br />{when(g.validUntil)}</Typography> },
    { key: 'status', label: 'Status', render: (g) => <CredentialStatusChip status={g.status} /> },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (g) => (['ACTIVE', 'PENDING', 'PROCESSING', 'FAILED'].includes(g.status) ? <Button size="small" color="error" onClick={() => setToRevoke(g)}>Revoke</Button> : null)
    }
  ];

  return (
    <SmartAccessShell
      title="Staff access"
      subtitle="Give named staff time-limited access to specific doors. Access ends on its own at the end time, and when a staff member is deactivated."
      actions={perms.staff && <Button variant="contained" startIcon={<AddRounded />} disabled={!enabled} onClick={() => void openGrant()}>Grant access</Button>}
    >
      {!loading && !enabled && <NotConfiguredNotice canManage={perms.manage} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? <LogoLoader inline minHeight={160} label="Loading staff access" /> : <DataTable columns={columns} rows={grants} rowKey={(g) => g.id} emptyText="No staff access granted yet." minWidth={1000} />}

      <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Grant staff access</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Autocomplete
              options={candidates}
              value={person}
              onChange={(_e, v) => setPerson(v)}
              getOptionLabel={(c) => `${c.firstName} ${c.lastName} · ${roleLabel(c.role)}`}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              renderInput={(params) => <TextField {...params} label="Staff member" helperText={`Only these roles can hold door access: ${(settings?.staffRoles ?? []).map(roleLabel).join(', ') || 'none'}.`} />}
            />
            <Autocomplete
              multiple
              disableCloseOnSelect
              options={locks}
              value={chosen}
              onChange={(_e, v) => setChosen(v)}
              getOptionLabel={(l) => (l.room ? `Room ${l.room.roomNumber} · ${l.name}` : `${l.areaName || 'Area'} · ${l.name}`)}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              renderOption={(props, l, { selected }) => (
                <li {...props} key={l.id}>
                  <Checkbox size="small" checked={selected} sx={{ mr: 1 }} />
                  {l.room ? `Room ${l.room.roomNumber}` : l.areaName || 'Area'} · {l.name}
                </li>
              )}
              renderInput={(params) => <TextField {...params} label="Doors" placeholder="Choose rooms or areas" />}
            />
            <TextField select label="Key type" value={supportedTypes.includes(type) ? type : ''} onChange={(e) => setType(e.target.value as CredentialType)} helperText={supportedTypes.length === 0 ? 'The chosen locks have no key type in common. Grant them separately.' : undefined} error={supportedTypes.length === 0}>
              {supportedTypes.map((t) => <MenuItem key={t} value={t}>{TYPE_LABEL[t]}</MenuItem>)}
            </TextField>
            {(type === 'BLUETOOTH_EKEY' || isManual) && (
              <TextField label={type === 'BLUETOOTH_EKEY' ? 'Their lock-app account (email or phone)' : 'Key the staff member will use'} value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="From" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
              <TextField label="Until" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth error={Boolean(windowError)} helperText={windowError || ' '} />
            </Stack>
            <TextField label="Purpose (optional)" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Housekeeping shift, maintenance…" inputProps={{ maxLength: 200 }} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={() => void grant()} disabled={saving || !person || chosen.length === 0 || !supportedTypes.includes(type) || Boolean(windowError)}>{saving ? 'Granting…' : 'Grant access'}</Button>
        </DialogActions>
      </Dialog>

      <MakeKeyDialog
        credential={making?.credential ?? null}
        mode={making?.mode ?? 'NEW'}
        onClose={(changed) => { setMaking(null); if (changed) void load(); }}
      />

      <ConfirmationDialog
        open={Boolean(toRevoke)}
        title="Revoke this staff access?"
        message="Every key in this grant is removed. Locks without a gateway need the key deleted at the lock; they stay listed until someone confirms it."
        confirmLabel="Revoke"
        onCancel={() => setToRevoke(null)}
        onConfirm={() => void revoke()}
      />

      <Dialog open={Boolean(revealed)} onClose={() => setRevealed(null)} maxWidth="xs" fullWidth>
        <DialogTitle>PIN · {revealed?.lock}</DialogTitle>
        <DialogContent>
          <Typography variant="h3" textAlign="center" sx={{ letterSpacing: 6, fontFamily: 'monospace', my: 2 }}>{revealed?.secret}</Typography>
          <Typography variant="body2" color="text.secondary">Viewing a PIN is recorded in the access history.</Typography>
        </DialogContent>
        <DialogActions><Button onClick={() => setRevealed(null)}>Close</Button></DialogActions>
      </Dialog>
    </SmartAccessShell>
  );
};

export default SmartAccessStaffPage;
