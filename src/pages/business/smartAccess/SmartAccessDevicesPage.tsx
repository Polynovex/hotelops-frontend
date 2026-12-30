import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import SyncRounded from '@mui/icons-material/SyncRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import NetworkCheckRounded from '@mui/icons-material/NetworkCheckRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { useSnackbar } from 'notistack';
import DataTable, { DataTableColumn } from '../../../components/common/DataTable';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import LogoLoader from '../../../components/LogoLoader';
import { roomService } from '../../../services/api';
import { errorText, SmartLock, smartAccessApi, useSmartAccessPermissions } from '../../../services/smartAccess';
import { ConnectivityChip, NotConfiguredNotice, SmartAccessShell, when } from './common';

type Room = { id: string; roomNumber: string; name?: string | null };
type Gateway = Awaited<ReturnType<typeof smartAccessApi.gateways>>[number];
type Discovered = Awaited<ReturnType<typeof smartAccessApi.discover>>['devices'][number];

const emptyForm = { externalId: '', name: '', model: '', macAddress: '', roomId: '', areaName: '', gatewayId: '' };

const SmartAccessDevicesPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const perms = useSmartAccessPermissions();
  const [locks, setLocks] = useState<SmartLock[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [gateways, setGateways] = useState<Gateway[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ mode: 'create' | 'edit'; lock?: SmartLock } | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [discovered, setDiscovered] = useState<Discovered[] | null>(null);
  const [toDelete, setToDelete] = useState<SmartLock | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [lockRows, roomRows, gatewayRows, overview] = await Promise.all([
        smartAccessApi.locks(),
        roomService.getAll().catch(() => []),
        smartAccessApi.gateways().catch(() => []),
        smartAccessApi.overview().catch(() => null)
      ]);
      setLocks(lockRows);
      const list = Array.isArray(roomRows) ? roomRows : (roomRows as { data?: Room[]; rooms?: Room[] })?.data ?? (roomRows as { rooms?: Room[] })?.rooms ?? [];
      setRooms([...(list as Room[])].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })));
      setGateways(gatewayRows);
      setEnabled(Boolean(overview?.enabled));
    } catch (err) {
      setError(errorText(err, 'Could not load locks.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return locks;
    return locks.filter((l) => `${l.name} ${l.externalId} ${l.room?.roomNumber ?? ''} ${l.areaName ?? ''} ${l.model ?? ''}`.toLowerCase().includes(q));
  }, [locks, search]);

  const mappedRooms = useMemo(() => new Map(locks.filter((l) => l.isActive && l.room).map((l) => [l.room!.id, l])), [locks]);

  const openCreate = (prefill?: Partial<typeof emptyForm>) => {
    setForm({ ...emptyForm, ...prefill });
    setIsActive(true);
    setDialog({ mode: 'create' });
  };
  const openEdit = (lock: SmartLock) => {
    setForm({ externalId: lock.externalId, name: lock.name, model: lock.model ?? '', macAddress: lock.macAddress ?? '', roomId: lock.room?.id ?? '', areaName: lock.areaName ?? '', gatewayId: lock.gateway?.id ?? '' });
    setIsActive(lock.isActive);
    setDialog({ mode: 'edit', lock });
  };

  const save = async () => {
    if (!dialog) return;
    setSaving(true);
    try {
      if (dialog.mode === 'create') {
        await smartAccessApi.createLock({
          externalId: form.externalId.trim(),
          name: form.name.trim(),
          model: form.model.trim() || null,
          macAddress: form.macAddress.trim() || null,
          roomId: form.roomId || null,
          areaName: form.areaName.trim() || null,
          gatewayId: form.gatewayId || null
        });
        enqueueSnackbar('Lock registered', { variant: 'success' });
      } else if (dialog.lock) {
        await smartAccessApi.updateLock(dialog.lock.id, {
          name: form.name.trim(),
          model: form.model.trim() || null,
          roomId: form.roomId || null,
          areaName: form.areaName.trim() || null,
          gatewayId: form.gatewayId || null,
          isActive
        });
        enqueueSnackbar('Lock updated', { variant: 'success' });
      }
      setDialog(null);
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const testLock = async (lock: SmartLock) => {
    setBusy(lock.id);
    try {
      const updated = await smartAccessApi.testLock(lock.id);
      setLocks((rows) => rows.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
      enqueueSnackbar(
        updated.connectivity === 'ONLINE' ? `${lock.name} is online` : updated.connectivity === 'OFFLINE' ? `${lock.name} is offline` : `${lock.name}: state could not be verified`,
        { variant: updated.connectivity === 'ONLINE' ? 'success' : 'warning' }
      );
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const syncAll = async () => {
    setBusy('sync');
    try {
      const result = await smartAccessApi.syncNow();
      enqueueSnackbar(result.skipped ? 'Nothing to sync: smart access is off or the provider has no connection.' : `Checked ${result.checked ?? 0} lock(s), ${result.events ?? 0} new event(s).`, { variant: 'info' });
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const discover = async () => {
    setBusy('discover');
    try {
      const result = await smartAccessApi.discover();
      setDiscovered(result.devices);
      if (result.devices.length === 0) enqueueSnackbar('No locks found on the provider account (or this provider cannot list them).', { variant: 'info' });
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await smartAccessApi.deleteLock(toDelete.id);
      enqueueSnackbar('Lock removed', { variant: 'success' });
      setToDelete(null);
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
      setToDelete(null);
    }
  };

  const columns: DataTableColumn<SmartLock>[] = [
    {
      key: 'name',
      label: 'Lock',
      minWidth: 180,
      render: (l) => (
        <Box>
          <Typography fontWeight={600}>{l.name}</Typography>
          <Typography variant="caption" color="text.secondary">{l.providerName} · ID {l.externalId}</Typography>
        </Box>
      )
    },
    { key: 'room', label: 'Room / area', render: (l) => (l.room ? `Room ${l.room.roomNumber}` : l.areaName || <Typography variant="body2" color="text.secondary">Not mapped</Typography>) },
    { key: 'model', label: 'Make & model', render: (l) => [l.manufacturer, l.model].filter(Boolean).join(' · ') || '—' },
    { key: 'connectivity', label: 'Status', render: (l) => (l.isActive ? <ConnectivityChip value={l.connectivity} checkedAt={l.statusCheckedAt} /> : <Chip size="small" label="Deactivated" variant="outlined" />) },
    {
      key: 'gateway',
      label: 'Gateway',
      render: (l) => (l.gateway ? l.gateway.name : l.hasGateway ? 'Yes' : <Tooltip title="Without a gateway, keys cannot be removed remotely and status cannot be verified"><span>None</span></Tooltip>)
    },
    { key: 'batteryLevel', label: 'Battery', render: (l) => (typeof l.batteryLevel === 'number' ? <Chip size="small" color={l.batteryLevel <= 20 ? 'warning' : 'default'} variant="outlined" label={`${l.batteryLevel}%`} /> : '—') },
    { key: 'liveCredentials', label: 'Live keys', align: 'right' },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (l) =>
        perms.manage ? (
          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
            <Tooltip title="Test connectivity"><span><IconButton size="small" disabled={busy === l.id || !l.isActive} onClick={() => void testLock(l)} aria-label={`Test ${l.name}`}><NetworkCheckRounded fontSize="small" /></IconButton></span></Tooltip>
            <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(l)} aria-label={`Edit ${l.name}`}><EditRounded fontSize="small" /></IconButton></Tooltip>
            <Tooltip title="Delete"><IconButton size="small" onClick={() => setToDelete(l)} aria-label={`Delete ${l.name}`}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>
          </Stack>
        ) : null
    }
  ];

  return (
    <SmartAccessShell
      title="Lock devices"
      subtitle="Register your smart locks and map each one to its room or area. Each room can have one active lock."
      actions={
        perms.manage && (
          <>
            <Button startIcon={<SyncRounded />} disabled={busy === 'sync'} onClick={() => void syncAll()}>Sync status</Button>
            <Button variant="outlined" disabled={busy === 'discover'} onClick={() => void discover()}>Find locks on account</Button>
            <Button variant="contained" startIcon={<AddRounded />} onClick={() => openCreate()}>Register lock</Button>
          </>
        )
      }
    >
      {!loading && !enabled && <NotConfiguredNotice canManage={perms.manage} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <TextField
        size="small"
        placeholder="Search by lock, room, device ID or model"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> }}
        sx={{ mb: 2, width: { xs: '100%', sm: 420 } }}
        inputProps={{ 'aria-label': 'Search locks' }}
      />
      {loading ? <LogoLoader inline minHeight={160} label="Loading locks" /> : <DataTable columns={columns} rows={visible} rowKey={(l) => l.id} emptyText={locks.length ? 'No locks match your search.' : 'No locks registered yet.'} minWidth={900} />}

      {gateways.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', mt: 3 }}>
          <Typography variant="h6" mb={1}>Gateways</Typography>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Model</TableCell><TableCell>Status</TableCell><TableCell align="right">Locks</TableCell></TableRow></TableHead>
              <TableBody>
                {gateways.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell>{g.name}</TableCell>
                    <TableCell>{g.model ?? '—'}</TableCell>
                    <TableCell><ConnectivityChip value={g.connectivity} checkedAt={g.statusCheckedAt} /></TableCell>
                    <TableCell align="right">{g._count.locks}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Paper>
      )}

      <Dialog open={Boolean(dialog)} onClose={() => !saving && setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>{dialog?.mode === 'create' ? 'Register lock' : `Edit ${dialog?.lock?.name ?? 'lock'}`}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField label="Device ID (from the provider)" value={form.externalId} disabled={dialog?.mode === 'edit'} onChange={(e) => setForm({ ...form, externalId: e.target.value })} required helperText="For TTLock this is the lock ID shown in the TTLock app or found with “Find locks on account”." />
            <TextField label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Room 101 door" />
            <TextField select label="Room" value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} helperText="Guests checked into this room get access to this lock.">
              <MenuItem value="">No room (shared area)</MenuItem>
              {rooms.map((r) => {
                const taken = mappedRooms.get(r.id);
                const takenByOther = taken && taken.id !== dialog?.lock?.id;
                return (
                  <MenuItem key={r.id} value={r.id} disabled={Boolean(takenByOther)}>
                    Room {r.roomNumber}{r.name ? ` · ${r.name}` : ''}{takenByOther ? ` (has ${taken!.name})` : ''}
                  </MenuItem>
                );
              })}
            </TextField>
            {!form.roomId && <TextField label="Area name" value={form.areaName} onChange={(e) => setForm({ ...form, areaName: e.target.value })} placeholder="Gym, staff entrance…" />}
            {gateways.length > 0 && (
              <TextField select label="Gateway" value={form.gatewayId} onChange={(e) => setForm({ ...form, gatewayId: e.target.value })}>
                <MenuItem value="">None</MenuItem>
                {gateways.map((g) => <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>)}
              </TextField>
            )}
            <TextField label="Model (optional)" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            {dialog?.mode === 'create' && <TextField label="MAC address (optional)" value={form.macAddress} onChange={(e) => setForm({ ...form, macAddress: e.target.value })} />}
            {dialog?.mode === 'edit' && (
              <FormControlLabel control={<Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />} label={isActive ? 'Active' : 'Deactivated (guests and staff lose access through HotelOpX)'} />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={() => void save()} disabled={saving || !form.name.trim() || !form.externalId.trim()}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(discovered)} onClose={() => setDiscovered(null)} fullWidth maxWidth="md">
        <DialogTitle>Locks on the provider account</DialogTitle>
        <DialogContent>
          {discovered && discovered.length === 0 ? (
            <Typography color="text.secondary">No locks found.</Typography>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Device ID</TableCell><TableCell>Gateway</TableCell><TableCell>Battery</TableCell><TableCell /></TableRow></TableHead>
                <TableBody>
                  {discovered?.map((d) => (
                    <TableRow key={d.externalId}>
                      <TableCell>{d.name}</TableCell>
                      <TableCell>{d.externalId}</TableCell>
                      <TableCell>{d.hasGateway ? 'Yes' : 'No'}</TableCell>
                      <TableCell>{typeof d.batteryLevel === 'number' ? `${d.batteryLevel}%` : '—'}</TableCell>
                      <TableCell align="right">
                        {d.registeredAs ? (
                          <Chip size="small" label={`Registered as ${d.registeredAs.name}`} />
                        ) : (
                          <Button size="small" onClick={() => { setDiscovered(null); openCreate({ externalId: d.externalId, name: d.name, macAddress: d.macAddress ?? '' }); }}>Register</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setDiscovered(null)}>Close</Button></DialogActions>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(toDelete)}
        title={`Delete ${toDelete?.name ?? 'lock'}?`}
        message="Only a lock that has never held a key can be deleted. A lock with history should be deactivated instead, so its access history is kept."
        confirmLabel="Delete"
        onCancel={() => setToDelete(null)}
        onConfirm={() => void remove()}
      />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
        Status shows only what the provider last confirmed; “Not verified” means HotelOpX cannot currently say. Last checked times are on each status chip. {locks[0]?.statusCheckedAt ? `Most recent check ${when(locks[0].statusCheckedAt)}.` : ''}
      </Typography>
    </SmartAccessShell>
  );
};

export default SmartAccessDevicesPage;
