import { useEffect, useState } from 'react';
import { Alert, Box, Chip, Grid, Link, Paper, Stack, Typography } from '@mui/material';
import LogoLoader from '../../../components/LogoLoader';
import { errorText, ProviderDescriptor, smartAccessApi } from '../../../services/smartAccess';
import { SmartAccessShell } from './common';

const TYPE_LABEL: Record<string, string> = { PIN: 'PIN codes', RFID_CARD: 'Key cards', BLUETOOTH_EKEY: 'Phone keys (Bluetooth)', MOBILE_KEY: 'Mobile wallet keys' };
const REVOKE_LABEL = { ALWAYS: 'Keys removed remotely', GATEWAY_ONLY: 'Remote removal needs a gateway', NONE: 'Keys removed at the lock' } as const;

/** What each lock system can and cannot do through HotelOpX, stated plainly. */
const SmartAccessProvidersPage = () => {
  const [providers, setProviders] = useState<ProviderDescriptor[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    smartAccessApi
      .providers()
      .then(setProviders)
      .catch((err) => setError(errorText(err, 'Could not load providers.')));
  }, []);

  return (
    <SmartAccessShell
      title="Lock providers"
      subtitle="HotelOpX talks to each lock system through its official API. Systems marked “needs partner setup” are listed so you can plan, but cannot be switched on until the vendor grants access."
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!providers && !error ? (
        <LogoLoader inline minHeight={160} label="Loading providers" />
      ) : (
        <Grid container spacing={2}>
          {providers?.map((p) => (
            <Grid item xs={12} md={6} key={p.code}>
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', height: '100%' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} mb={1}>
                  <Box>
                    <Typography variant="h6">{p.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{p.manufacturer}</Typography>
                  </Box>
                  <Chip size="small" color={p.operational ? 'success' : 'default'} variant={p.operational ? 'filled' : 'outlined'} label={p.operational ? 'Available' : 'Needs partner setup'} />
                </Stack>
                <Typography variant="body2" color="text.secondary" mb={1.5}>{p.status}</Typography>
                {p.operational && (
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap mb={1.5}>
                    {p.capabilities.credentialTypes.map((t) => <Chip key={t} size="small" label={TYPE_LABEL[t] ?? t} />)}
                    <Chip size="small" variant="outlined" label={REVOKE_LABEL[p.capabilities.remoteRevoke]} />
                    {p.capabilities.events && <Chip size="small" variant="outlined" label="Door history from the lock" />}
                    {p.capabilities.deviceDiscovery && <Chip size="small" variant="outlined" label="Finds locks on the account" />}
                  </Stack>
                )}
                {p.capabilities.notes.length > 0 && (
                  <Box component="ul" sx={{ pl: 2.5, my: 1 }}>
                    {p.capabilities.notes.map((n) => <Typography component="li" variant="body2" key={n} mb={0.5}>{n}</Typography>)}
                  </Box>
                )}
                {p.requirements.length > 0 && (
                  <>
                    <Typography variant="subtitle2" mt={1}>What you need</Typography>
                    <Box component="ul" sx={{ pl: 2.5, my: 0.5 }}>
                      {p.requirements.map((r) => <Typography component="li" variant="body2" key={r} mb={0.5}>{r}</Typography>)}
                    </Box>
                  </>
                )}
                {p.docsUrl && <Link href={p.docsUrl} target="_blank" rel="noopener noreferrer" variant="body2">Vendor documentation</Link>}
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
      <Typography variant="caption" color="text.secondary" display="block" mt={2}>
        Integrations are built against each vendor’s published API and tested against simulated locks. Test with one door before rolling out across the property.
      </Typography>
    </SmartAccessShell>
  );
};

export default SmartAccessProvidersPage;
