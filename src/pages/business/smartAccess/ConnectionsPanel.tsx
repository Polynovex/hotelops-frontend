import { useCallback, useEffect, useMemo, useState } from 'react';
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
  FormControlLabel,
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
  Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import { useSnackbar } from 'notistack';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import { api } from '../../../services/api';
import { Bridge, Connection, errorText, ProviderDescriptor, smartAccessApi } from '../../../services/smartAccess';
import { when } from './common';

const savedValue = (c: Connection | undefined, key: string) => {
  const entry = c?.credentials[key];
  return entry && 'value' in entry ? entry.value : '';
};
const isSaved = (c: Connection | undefined, key: string) => {
  const entry = c?.credentials[key];
  return Boolean(entry && 'saved' in entry && entry.saved);
};

/**
 * Extra lock systems beside the default one (each lock picks its own), and
 * the HotelOpX Bridge that links HotelOpX to a lock server on the hotel's own
 * network. Secrets are write-only; a bridge token is shown once.
 */
const ConnectionsPanel = ({ providers, onChanged }: { providers: ProviderDescriptor[]; onChanged?: () => void }) => {
  const { enqueueSnackbar } = useSnackbar();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [bridges, setBridges] = useState<Bridge[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ provider: string; existing?: Connection } | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [endpoint, setEndpoint] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [toRemove, setToRemove] = useState<Connection | null>(null);
  const [adding, setAdding] = useState(false);
  const [bridgeName, setBridgeName] = useState('');
  const [newBridge, setNewBridge] = useState<Bridge | null>(null);
  const [bridgeToRemove, setBridgeToRemove] = useState<Bridge | null>(null);
  const [testResult, setTestResult] = useState<{ provider: string; ok: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [rows, bridgeRows] = await Promise.all([smartAccessApi.connections(), smartAccessApi.bridges()]);
      setConnections(rows);
      setBridges(bridgeRows.filter((b) => !b.revokedAt));
    } catch (err) {
      setError(errorText(err, 'Could not load lock system connections.'));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const usesBridge = connections.some((c) => c.provider === 'FIAS_BRIDGE') || bridges.length > 0;
  const unconnected = useMemo(() => providers.filter((p) => p.operational && !connections.some((c) => c.provider === p.code)), [providers, connections]);
  const descriptor = providers.find((p) => p.code === editing?.provider);

  const openEdit = (provider: string, existing?: Connection) => {
    const d = providers.find((p) => p.code === provider);
    setValues(Object.fromEntries((d?.credentialFields ?? []).map((f) => [f.key, f.secret ? '' : savedValue(existing, f.key)])));
    setEndpoint(existing?.endpoint ?? '');
    setEnabled(existing?.enabled ?? true);
    setEditing({ provider, existing });
  };

  const save = async () => {
    if (!editing || !descriptor) return;
    setBusy('save');
    try {
      // Blank secrets keep what is saved.
      const credentials = Object.fromEntries(
        descriptor.credentialFields.filter((f) => !f.secret || !editing.existing || values[f.key]).map((f) => [f.key, values[f.key] ?? ''])
      );
      const result = await smartAccessApi.saveConnection(editing.provider, {
        credentials,
        enabled,
        ...(descriptor.endpointConfigurable ? { endpoint: endpoint.trim() || null } : {})
      });
      enqueueSnackbar(result.missing?.length ? `Saved. Still needed: ${result.missing.join(', ')}.` : 'Lock system saved', { variant: result.missing?.length ? 'warning' : 'success' });
      setEditing(null);
      await load();
      onChanged?.();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const test = async (provider: string) => {
    setBusy(`test:${provider}`);
    setTestResult(null);
    try {
      setTestResult({ provider, ...(await smartAccessApi.testProvider(provider)) });
    } catch (err) {
      setTestResult({ provider, ok: false, message: errorText(err) });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!toRemove) return;
    const provider = toRemove.provider;
    setToRemove(null);
    try {
      await smartAccessApi.deleteConnection(provider);
      enqueueSnackbar('Lock system removed', { variant: 'success' });
      await load();
      onChanged?.();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    }
  };

  const addBridge = async () => {
    setBusy('bridge');
    try {
      const created = await smartAccessApi.addBridge(bridgeName.trim());
      setAdding(false);
      setNewBridge(created);
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const removeBridge = async () => {
    if (!bridgeToRemove) return;
    const id = bridgeToRemove.id;
    setBridgeToRemove(null);
    try {
      await smartAccessApi.removeBridge(id);
      enqueueSnackbar('Bridge removed. Its token no longer works.', { variant: 'success' });
      await load();
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    }
  };

  const copyToken = async () => {
    if (!newBridge?.token) return;
    try {
      await navigator.clipboard.writeText(newBridge.token);
      enqueueSnackbar('Token copied', { variant: 'success' });
    } catch {
      enqueueSnackbar('Could not copy. Select the token and copy it by hand.', { variant: 'warning' });
    }
  };

  return (
    <>
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', mt: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1} mb={1.5}>
          <Box>
            <Typography variant="h6">Lock systems</Typography>
            <Typography variant="body2" color="text.secondary">A hotel can use more than one. Each lock is registered under its own system; new locks use the default above.</Typography>
          </Box>
          {unconnected.length > 0 && (
            <TextField select size="small" label="Connect another system" value="" onChange={(e) => openEdit(e.target.value)} sx={{ minWidth: 240 }}>
              {unconnected.map((p) => <MenuItem key={p.code} value={p.code}>{p.name}</MenuItem>)}
            </TextField>
          )}
        </Stack>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {testResult && <Alert severity={testResult.ok ? 'success' : 'warning'} sx={{ mb: 2 }} onClose={() => setTestResult(null)}>{testResult.message}</Alert>}
        {connections.length === 0 ? (
          <Typography variant="body2" color="text.secondary">No lock system connected yet. Save the default above to connect one.</Typography>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>System</TableCell><TableCell>Status</TableCell><TableCell align="right">Active locks</TableCell><TableCell>Last lock check</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {connections.map((c) => (
                  <TableRow key={c.provider}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{c.providerName}</Typography>
                      {c.lastError && <Typography variant="caption" color="warning.main">{c.lastError}</Typography>}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Chip size="small" variant="outlined" color={c.enabled ? 'success' : 'default'} label={c.enabled ? 'On' : 'Off'} />
                        {c.isDefault && <Chip size="small" label="Default" />}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{c.activeLocks ?? 0}</TableCell>
                    <TableCell>{when(c.lastDeviceSyncAt)}</TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Button size="small" disabled={busy === `test:${c.provider}`} onClick={() => void test(c.provider)}>Test</Button>
                        <Button size="small" onClick={() => openEdit(c.provider, c)}>Edit</Button>
                        {!c.isDefault && <Button size="small" color="error" onClick={() => setToRemove(c)}>Remove</Button>}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', mt: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1} mb={1.5}>
          <Box>
            <Typography variant="h6">HotelOpX Bridge</Typography>
            <Typography variant="body2" color="text.secondary">
              For lock systems with a server inside the hotel (dormakaba, Saflok, Onity, VingCard and others that speak the FIAS hotel interface). A small program on a hotel PC links that server to HotelOpX.
            </Typography>
          </Box>
          <Button variant="outlined" size="small" startIcon={<AddRounded />} onClick={() => { setBridgeName('Front office PC'); setAdding(true); }}>Add bridge</Button>
        </Stack>
        {bridges.length === 0 ? (
          <Typography variant="body2" color="text.secondary">{usesBridge ? 'No bridge yet. Add one, then install it on a PC on the hotel network.' : 'Not needed for cloud lock systems.'}</Typography>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Bridge</TableCell><TableCell>Lock server</TableCell><TableCell>Last seen</TableCell><TableCell>Token</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {bridges.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>{b.name}{b.version ? <Typography variant="caption" color="text.secondary" display="block">v{b.version}</Typography> : null}</TableCell>
                    <TableCell><Chip size="small" variant="outlined" color={b.online ? 'success' : 'error'} label={b.online ? 'Online' : b.lastSeenAt ? 'Offline' : 'Not installed yet'} /></TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" color={b.linkStatus === 'UP' ? 'success' : b.linkStatus === 'DOWN' ? 'error' : 'default'} label={b.linkStatus === 'UP' ? 'Connected' : b.linkStatus === 'DOWN' ? 'Not connected' : 'Unknown'} />
                      {b.linkDetail?.vendor && <Typography variant="caption" color="text.secondary" display="block">{b.linkDetail.vendor}</Typography>}
                    </TableCell>
                    <TableCell>{when(b.lastSeenAt)}</TableCell>
                    <TableCell><Typography variant="body2" fontFamily="monospace">…{b.tokenHint}</Typography></TableCell>
                    <TableCell align="right"><Button size="small" color="error" onClick={() => setBridgeToRemove(b)}>Remove</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>

      <Dialog open={Boolean(editing)} onClose={() => busy !== 'save' && setEditing(null)} fullWidth maxWidth="sm">
        <DialogTitle>{editing?.existing ? `Edit ${descriptor?.name ?? 'lock system'}` : `Connect ${descriptor?.name ?? 'lock system'}`}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {descriptor?.requirements.length ? (
              <Alert severity="info">
                <Typography variant="body2" fontWeight={600} mb={0.5}>You need</Typography>
                {descriptor.requirements.map((r) => <Typography key={r} variant="body2">• {r}</Typography>)}
              </Alert>
            ) : null}
            {descriptor?.credentialFields.map((f) => (
              <TextField
                key={f.key}
                label={f.label}
                type={f.secret ? 'password' : 'text'}
                autoComplete={f.secret ? 'new-password' : 'off'}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                placeholder={f.secret && isSaved(editing?.existing, f.key) ? 'Saved. Leave blank to keep it.' : undefined}
                helperText={f.secret && isSaved(editing?.existing, f.key) ? 'A value is saved. Type a new one only to replace it.' : f.help}
                required={f.required}
              />
            ))}
            {descriptor?.endpointConfigurable && (
              <TextField label="API endpoint" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder={descriptor.defaultEndpoint} helperText="Leave blank for the provider's default. Must start with https://." />
            )}
            <FormControlLabel control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />} label={enabled ? 'On' : 'Off (its locks stop getting new keys)'} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)} disabled={busy === 'save'}>Cancel</Button>
          <Button variant="contained" onClick={() => void save()} disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : 'Save'}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={adding} onClose={() => busy !== 'bridge' && setAdding(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add a bridge</DialogTitle>
        <DialogContent>
          <DialogContentText variant="body2" mb={2}>Name it after the PC it will run on. You get a token to put in the bridge’s settings file.</DialogContentText>
          <TextField fullWidth size="small" label="Name" value={bridgeName} onChange={(e) => setBridgeName(e.target.value)} inputProps={{ maxLength: 80 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdding(false)} disabled={busy === 'bridge'}>Cancel</Button>
          <Button variant="contained" onClick={() => void addBridge()} disabled={busy === 'bridge' || !bridgeName.trim()}>Create token</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(newBridge)} maxWidth="sm" fullWidth>
        <DialogTitle>Bridge token for {newBridge?.name}</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>Copy it now. It is shown only once. Anyone with this token can make key cards for your hotel, so keep it private.</Alert>
          <Stack direction="row" spacing={1} alignItems="center" mb={2}>
            <TextField fullWidth size="small" value={newBridge?.token ?? ''} InputProps={{ readOnly: true, sx: { fontFamily: 'monospace' } }} inputProps={{ 'aria-label': 'Bridge token' }} onFocus={(e) => e.target.select()} />
            <Button startIcon={<ContentCopyRounded />} onClick={() => void copyToken()}>Copy</Button>
          </Stack>
          <Typography variant="subtitle2" mb={0.5}>Install it</Typography>
          <Typography variant="body2" component="ol" sx={{ pl: 2.5, m: 0, '& li': { mb: 0.5 } }}>
            <li>On a PC that stays on and can reach the lock server, install Node.js 20 or newer.</li>
            <li>Copy the bridge folder from HotelOpX support to that PC.</li>
            <li>Copy <code>bridge.config.example.json</code> to <code>bridge.config.json</code>. Paste this token as <code>token</code>, set <code>allowedLockServerIps</code> to the lock server’s address, and check <code>apiUrl</code> is <code>{api.defaults.baseURL}</code>.</li>
            <li>Run <code>node hotelopx-bridge.mjs</code>, and set it to start with the PC.</li>
            <li>Ask the lock vendor to point their PMS interface at this PC on the port in the settings file (5010 by default).</li>
          </Typography>
          <Typography variant="body2" color="text.secondary" mt={1.5}>The bridge shows as Online here within a minute of starting, and the lock server as Connected once the vendor links up.</Typography>
        </DialogContent>
        <DialogActions><Button variant="contained" onClick={() => setNewBridge(null)}>I have copied it</Button></DialogActions>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(toRemove)}
        title={`Remove ${toRemove?.providerName ?? 'this lock system'}?`}
        message="Its saved credentials are deleted. Only a system with no active locks can be removed."
        confirmLabel="Remove"
        onCancel={() => setToRemove(null)}
        onConfirm={() => void remove()}
      />
      <ConfirmationDialog
        open={Boolean(bridgeToRemove)}
        title={`Remove ${bridgeToRemove?.name ?? 'bridge'}?`}
        message="Its token stops working at once. Cards cannot be made through it until a new bridge is set up."
        confirmLabel="Remove"
        onCancel={() => setBridgeToRemove(null)}
        onConfirm={() => void removeBridge()}
      />
    </>
  );
};

export default ConnectionsPanel;
