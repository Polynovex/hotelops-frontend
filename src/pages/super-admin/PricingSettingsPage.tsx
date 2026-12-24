import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Container, Grid, Paper, Stack, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Layout from '../../components/Layout';
import { FormLinksAdmin } from '../../components/sales/FormLinksPanel';
import { naira, salesService } from '../../services/sales.service';

/**
 * Super admin: the pricing configuration (every weight, band, price and
 * threshold) and the sales team. Changing the configuration changes the price
 * on the website calculator, in the sales form and on new quotes at once.
 */
const PricingSettingsPage = () => {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('config');
  const config = useQuery({ queryKey: ['pricing-config'], queryFn: salesService.config });
  const team = useQuery({ queryKey: ['sales-team'], queryFn: salesService.team });
  const [text, setText] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [member, setMember] = useState({ firstName: '', lastName: '', email: '' });

  useEffect(() => {
    if (config.data) setText(JSON.stringify(config.data.override ?? {}, null, 2));
  }, [config.data]);

  const save = async (override: unknown) => {
    setBusy(true);
    setMessage(null);
    try {
      await salesService.saveConfig(override);
      await queryClient.invalidateQueries({ queryKey: ['pricing-config'] });
      setMessage({ type: 'success', text: override === null ? 'Back to the defaults.' : 'Saved. The website, sales form and new quotes now use it.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not save' });
    } finally {
      setBusy(false);
    }
  };

  const saveText = () => {
    try {
      const parsed = text.trim() ? JSON.parse(text) : {};
      void save(Object.keys(parsed).length === 0 ? null : parsed);
    } catch {
      setMessage({ type: 'error', text: 'That is not valid JSON.' });
    }
  };

  const addMember = async () => {
    setMessage(null);
    try {
      const res = await salesService.addTeamMember(member);
      setMember({ firstName: '', lastName: '', email: '' });
      await queryClient.invalidateQueries({ queryKey: ['sales-team'] });
      setMessage({ type: 'info', text: `Account created for ${res.user.email}. Temporary password (shown once): ${res.temporaryPassword} — they change it at first sign-in at ${res.signInUrl}.` });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not create the account' });
    }
  };

  const eff = config.data?.effective;

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Pricing & sales team
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          One configuration prices the website calculator, the sales profiling form and quotes.
        </Typography>
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}
        <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="config" label="Pricing configuration" />
          <Tab value="team" label="Sales team" />
          <Tab value="links" label="Form links" />
        </Tabs>

        {tab === 'config' && (config.isLoading || !eff ? <CircularProgress /> : (
          <Grid container spacing={3}>
            <Grid item xs={12} md={5}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Plans in force
                </Typography>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Plan</TableCell>
                      <TableCell align="right">Floor / month</TableCell>
                      <TableCell align="right">Up to</TableCell>
                      <TableCell align="right">Included rooms</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {eff.tiers.map((t: any) => (
                      <TableRow key={t.code}>
                        <TableCell>{t.name}</TableCell>
                        <TableCell align="right">{naira(t.floor)}</TableCell>
                        <TableCell align="right">{t.maxRooms ?? 'Any'} rooms</TableCell>
                        <TableCell align="right">{t.includedRooms}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Stack spacing={0.5} sx={{ mt: 2 }}>
                  <Typography variant="body2">Per room above the allowance: {naira(eff.perRoom)}</Typography>
                  <Typography variant="body2">Per extra outlet: {naira(eff.perOutlet)} · per extra login: {naira(eff.perLogin)}</Typography>
                  <Typography variant="body2">Annual = {eff.annualMonths} × monthly · rounded to {naira(eff.roundTo)}</Typography>
                  <Typography variant="body2">
                    Extra property discounts: {eff.extraPropertyDiscounts.map((d: number) => `${Math.round(d * 100)}%`).join(', ')}
                  </Typography>
                  <Typography variant="body2">Manual review above {naira(eff.review.monthlyAbove)}/month, {eff.review.propertiesAbove} properties or {eff.review.totalRoomsAbove} rooms</Typography>
                </Stack>
              </Paper>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Full configuration in force
                </Typography>
                <Box component="pre" sx={{ m: 0, maxHeight: 420, overflow: 'auto', fontSize: 12, bgcolor: 'action.hover', p: 1.5, borderRadius: 1 }}>
                  {JSON.stringify(eff, null, 2)}
                </Box>
              </Paper>
            </Grid>
            <Grid item xs={12} md={7}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="h6">Your changes</Typography>
                  {config.data?.override ? <Chip size="small" color="warning" label="Custom" /> : <Chip size="small" label="Defaults" />}
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Only what differs from the defaults, as JSON. For example{' '}
                  <code>{'{ "perRoom": 500, "tiers": [...], "locations": { "LAGOS": { "multiplier": 1.15 } } }'}</code>. Objects merge; lists (such as tiers) replace the whole list.
                </Typography>
                <TextField fullWidth multiline minRows={18} value={text} onChange={(e) => setText(e.target.value)} InputProps={{ sx: { fontFamily: 'monospace', fontSize: 13 } }} />
                <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                  <Button variant="contained" onClick={saveText} disabled={busy}>
                    Save
                  </Button>
                  <Button color="inherit" onClick={() => save(null)} disabled={busy || !config.data?.override}>
                    Restore defaults
                  </Button>
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        ))}

        {tab === 'links' && <FormLinksAdmin team={team.data?.team ?? []} />}

        {tab === 'team' && (
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="h6" sx={{ mb: 1 }}>
                Add a salesperson or partner
              </Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                <TextField size="small" label="First name" value={member.firstName} onChange={(e) => setMember({ ...member, firstName: e.target.value })} />
                <TextField size="small" label="Last name" value={member.lastName} onChange={(e) => setMember({ ...member, lastName: e.target.value })} />
                <TextField size="small" label="Email" value={member.email} onChange={(e) => setMember({ ...member, email: e.target.value })} sx={{ flex: 1 }} />
                <Button variant="contained" onClick={addMember} disabled={!member.firstName || !member.lastName || !member.email}>
                  Create account
                </Button>
              </Stack>
            </Paper>
            <Paper variant="outlined" sx={{ borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell align="right">Open</TableCell>
                    <TableCell align="right">Won</TableCell>
                    <TableCell align="right">Won / month</TableCell>
                    <TableCell align="right">Active</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(team.data?.team ?? []).map((u: any) => {
                    const open = ['LEAD', 'DEMO_DONE', 'QUOTE_SENT'].reduce((s, k) => s + (u.pipeline?.[k]?.count ?? 0), 0);
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          {u.firstName} {u.lastName}
                        </TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell align="right">{open}</TableCell>
                        <TableCell align="right">{u.pipeline?.WON?.count ?? 0}</TableCell>
                        <TableCell align="right">{naira(u.pipeline?.WON?.monthly)}</TableCell>
                        <TableCell align="right">
                          <Switch
                            checked={u.isActive}
                            onChange={async (e) => {
                              await salesService.setTeamMemberActive(u.id, e.target.checked);
                              await queryClient.invalidateQueries({ queryKey: ['sales-team'] });
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Paper>
          </Stack>
        )}
      </Container>
    </Layout>
  );
};

export default PricingSettingsPage;
