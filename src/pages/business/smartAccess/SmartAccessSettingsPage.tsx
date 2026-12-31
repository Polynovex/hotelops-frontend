import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  FormGroup,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography
} from '@mui/material';
import { useSnackbar } from 'notistack';
import LogoLoader from '../../../components/LogoLoader';
import { CredentialType, errorText, ProviderDescriptor, SmartAccessSettings, smartAccessApi } from '../../../services/smartAccess';
import { SmartAccessShell, when } from './common';
import ConnectionsPanel from './ConnectionsPanel';

const STAFF_ROLES = ['HOUSEKEEPING', 'RECEPTIONIST', 'FRONT_OFFICE', 'MANAGER', 'SUPPORT_STAFF', 'POS_STAFF', 'ACCOUNTANT', 'HR'];
const roleLabel = (role: string) => role.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const TYPE_LABEL: Record<CredentialType, string> = { PIN: 'PIN code', RFID_CARD: 'Key card', BLUETOOTH_EKEY: 'Phone key (Bluetooth)', MOBILE_KEY: 'Mobile key' };

type Form = Omit<SmartAccessSettings, 'credentials' | 'lastDeviceSyncAt' | 'lastEventSyncAt' | 'lastError'>;

const DEFAULTS: Form = {
  provider: '',
  enabled: false,
  endpoint: null,
  autoActivate: true,
  autoRevoke: true,
  defaultCredentialType: 'PIN',
  activationLeadMinutes: 15,
  checkoutGraceMinutes: 60,
  maxStaffGrantHours: 168,
  staffRoles: ['HOUSEKEEPING', 'RECEPTIONIST', 'FRONT_OFFICE', 'MANAGER', 'SUPPORT_STAFF'],
  notifyOnActivation: false,
  notifyOnFailure: true,
  notifyOnDeviceOffline: true
};

/**
 * Provider connection and access rules. Secret credentials are write-only:
 * the server only says whether one is saved, and a blank field keeps it.
 */
const SmartAccessSettingsPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [providers, setProviders] = useState<ProviderDescriptor[]>([]);
  const [saved, setSaved] = useState<SmartAccessSettings | null>(null);
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [panelKey, setPanelKey] = useState(0);

  const apply = (config: SmartAccessSettings | null, list: ProviderDescriptor[]) => {
    setSaved(config);
    const fallback = list.find((p) => p.operational)?.code ?? list[0]?.code ?? '';
    setForm(config ? { ...DEFAULTS, ...config } : { ...DEFAULTS, provider: fallback });
    setSecrets(
      Object.fromEntries(Object.entries(config?.credentials ?? {}).map(([k, v]) => [k, 'value' in v ? v.value : '']))
    );
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, config] = await Promise.all([smartAccessApi.providers(), smartAccessApi.settings()]);
      setProviders(list);
      apply(config, list);
    } catch (err) {
      setError(errorText(err, 'Could not load settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const provider = useMemo(() => providers.find((p) => p.code === form.provider), [providers, form.provider]);
  const sameProvider = saved?.provider === form.provider;
  const isSaved = (key: string) => sameProvider && Boolean(saved?.credentials[key] && 'saved' in saved.credentials[key] && (saved.credentials[key] as { saved: boolean }).saved);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (!provider) return;
    setSaving(true);
    setTestResult(null);
    try {
      const credentials = Object.fromEntries(
        provider.credentialFields.map((f) => [f.key, secrets[f.key] ?? '']).filter(([, v]) => v !== '' || !sameProvider)
      );
      const result = await smartAccessApi.saveSettings({
        ...form,
        endpoint: provider.endpointConfigurable ? form.endpoint?.trim() || null : null,
        defaultCredentialType: provider.capabilities.credentialTypes.includes(form.defaultCredentialType) ? form.defaultCredentialType : provider.capabilities.credentialTypes[0] ?? 'PIN',
        credentials
      });
      apply(result, providers);
      setPanelKey((k) => k + 1);
      enqueueSnackbar('Settings saved', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await smartAccessApi.testConnection());
    } catch (err) {
      setTestResult({ ok: false, message: errorText(err) });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <SmartAccessShell title="Smart access settings" subtitle="Connect your lock system and set the access rules.">
        <LogoLoader inline minHeight={200} label="Loading settings" />
      </SmartAccessShell>
    );
  }

  return (
    <SmartAccessShell
      title="Smart access settings"
      subtitle="Connect your lock system and set the access rules. Credentials are stored encrypted and are never shown again after saving."
      actions={
        <>
          <Button disabled={testing || !saved} onClick={() => void test()}>{testing ? 'Testing…' : 'Test connection'}</Button>
          <Button variant="contained" disabled={saving || !provider} onClick={() => void save()}>{saving ? 'Saving…' : 'Save settings'}</Button>
        </>
      }
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {testResult && <Alert severity={testResult.ok ? 'success' : 'warning'} sx={{ mb: 2 }} onClose={() => setTestResult(null)}>{testResult.message}</Alert>}
      {saved?.lastError && <Alert severity="warning" sx={{ mb: 2 }}>Last problem reported: {saved.lastError}</Alert>}

      <Grid container spacing={2}>
        <Grid item xs={12} lg={6}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px' }}>
            <Typography variant="h6">Default lock system</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>Used for new locks. Hotels with more than one system add the others under Lock systems below.</Typography>
            <Stack spacing={2}>
              <TextField select label="Lock system" value={form.provider} onChange={(e) => { set('provider', e.target.value); setTestResult(null); }}>
                {providers.map((p) => (
                  <MenuItem key={p.code} value={p.code}>{p.name}{p.operational ? '' : ' (needs partner setup)'}</MenuItem>
                ))}
              </TextField>
              {provider && !provider.operational && <Alert severity="info">{provider.status}</Alert>}
              {provider?.credentialFields.map((f) => (
                <TextField
                  key={f.key}
                  label={f.label}
                  type={f.secret ? 'password' : 'text'}
                  autoComplete={f.secret ? 'new-password' : 'off'}
                  value={secrets[f.key] ?? ''}
                  onChange={(e) => setSecrets((s) => ({ ...s, [f.key]: e.target.value }))}
                  placeholder={f.secret && isSaved(f.key) ? 'Saved. Leave blank to keep it.' : undefined}
                  helperText={f.secret && isSaved(f.key) ? 'A value is saved. Type a new one only to replace it.' : f.help}
                  required={f.required}
                  disabled={!provider.operational}
                />
              ))}
              {provider?.endpointConfigurable && (
                <TextField label="API endpoint" value={form.endpoint ?? ''} onChange={(e) => set('endpoint', e.target.value)} placeholder={provider.defaultEndpoint} helperText="Leave blank for the provider's default. Must start with https://." />
              )}
              <FormControlLabel
                control={<Switch checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} disabled={!provider?.operational} />}
                label={form.enabled ? 'Smart access is on' : 'Smart access is off'}
              />
              {saved && (
                <Typography variant="caption" color="text.secondary">
                  Last lock check {when(saved.lastDeviceSyncAt)} · last history pull {when(saved.lastEventSyncAt)}
                </Typography>
              )}
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px' }}>
            <Typography variant="h6" mb={2}>Guest access rules</Typography>
            <Stack spacing={2}>
              <FormControlLabel control={<Switch checked={form.autoActivate} onChange={(e) => set('autoActivate', e.target.checked)} />} label="Issue a key automatically at check-in" />
              <FormControlLabel control={<Switch checked={form.autoRevoke} onChange={(e) => set('autoRevoke', e.target.checked)} />} label="Remove the key automatically at check-out" />
              <TextField select label="Default key type" value={provider?.capabilities.credentialTypes.includes(form.defaultCredentialType) ? form.defaultCredentialType : ''} onChange={(e) => set('defaultCredentialType', e.target.value as CredentialType)}>
                {(provider?.capabilities.credentialTypes ?? []).map((t) => <MenuItem key={t} value={t}>{TYPE_LABEL[t]}</MenuItem>)}
              </TextField>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField fullWidth type="number" label="Start before check-in (minutes)" value={form.activationLeadMinutes} onChange={(e) => set('activationLeadMinutes', Math.max(0, Math.min(240, Number(e.target.value) || 0)))} inputProps={{ min: 0, max: 240 }} />
                <TextField fullWidth type="number" label="Grace after check-out time (minutes)" value={form.checkoutGraceMinutes} onChange={(e) => set('checkoutGraceMinutes', Math.max(0, Math.min(1440, Number(e.target.value) || 0)))} inputProps={{ min: 0, max: 1440 }} helperText="Keys end at the hotel's check-out time plus this, or the agreed late check-out." />
              </Stack>
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px' }}>
            <Typography variant="h6" mb={2}>Staff access policy</Typography>
            <TextField fullWidth type="number" label="Longest staff grant (hours)" value={form.maxStaffGrantHours} onChange={(e) => set('maxStaffGrantHours', Math.max(1, Math.min(2160, Number(e.target.value) || 1)))} inputProps={{ min: 1, max: 2160 }} sx={{ mb: 2 }} />
            <Typography variant="subtitle2">Roles that may hold door access</Typography>
            <Typography variant="caption" color="text.secondary">Staff still get only the doors a manager chooses, for the time chosen.</Typography>
            <FormGroup row sx={{ mt: 1 }}>
              {STAFF_ROLES.map((role) => (
                <FormControlLabel
                  key={role}
                  sx={{ minWidth: 180 }}
                  control={<Checkbox size="small" checked={form.staffRoles.includes(role)} onChange={(e) => set('staffRoles', e.target.checked ? [...form.staffRoles, role] : form.staffRoles.filter((r) => r !== role))} />}
                  label={roleLabel(role)}
                />
              ))}
            </FormGroup>
          </Paper>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px' }}>
            <Typography variant="h6" mb={2}>Notifications</Typography>
            <Typography variant="body2" color="text.secondary" mb={1}>Sent to the in-app inbox of managers and staff with smart access permissions. PINs are never included.</Typography>
            <Divider sx={{ mb: 1 }} />
            <Box>
              <FormControlLabel control={<Switch checked={form.notifyOnFailure} onChange={(e) => set('notifyOnFailure', e.target.checked)} />} label="A key could not be issued or removed" />
              <FormControlLabel control={<Switch checked={form.notifyOnDeviceOffline} onChange={(e) => set('notifyOnDeviceOffline', e.target.checked)} />} label="A lock goes offline or its battery runs low" />
              <FormControlLabel control={<Switch checked={form.notifyOnActivation} onChange={(e) => set('notifyOnActivation', e.target.checked)} />} label="A guest key becomes active" />
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <ConnectionsPanel key={panelKey} providers={providers} />
    </SmartAccessShell>
  );
};

export default SmartAccessSettingsPage;
