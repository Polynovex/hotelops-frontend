import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import PictureAsPdfRounded from '@mui/icons-material/PictureAsPdfRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuthStore } from '../../store/authStore';
import { SALES_STATUSES, naira, salesService, type PriceResult, type PricingProfile, type SalesStatus } from '../../services/sales.service';
import { copyText } from '../../utils/copyText';

const blankProfile: PricingProfile = {
  rooms: [30],
  rateBand: '30K_80K',
  hotelClass: 'MIDSCALE',
  propertyValueBand: 'UNDER_500M',
  outlets: 1,
  modules: ['PMS', 'POS'],
  currentSystem: 'NONE',
  location: 'LAGOS',
  integrations: [],
  billingCycle: 'MONTHLY'
};

const blankContact = { contactName: '', hotelName: '', phone: '', email: '', city: '', decisionMaker: '', painPoints: '', notes: '' };

/**
 * The sales profiling form: the prospect, their hotel or group, and the exact
 * price with its breakdown, recalculated by the server as the profile changes.
 */
const SalesProfileEditor = () => {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const isAdmin = useAuthStore((s) => s.user?.role === 'SUPER_ADMIN');
  const options = useQuery({ queryKey: ['sales-options'], queryFn: salesService.options });
  const team = useQuery({ queryKey: ['sales-team'], queryFn: salesService.team, enabled: isAdmin });
  const existing = useQuery({ queryKey: ['sales-profile', id], queryFn: () => salesService.get(id!), enabled: !isNew });

  const [contact, setContact] = useState(blankContact);
  const [profile, setProfile] = useState<PricingProfile>(blankProfile);
  const [status, setStatus] = useState<SalesStatus>('LEAD');
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [price, setPrice] = useState<PriceResult | null>(null);
  const [pricing, setPricing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [validityDays, setValidityDays] = useState(30);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [record, setRecord] = useState<any>(null);

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setRecord(p);
    setContact({
      contactName: p.contactName ?? '',
      hotelName: p.hotelName ?? '',
      phone: p.phone ?? '',
      email: p.email ?? '',
      city: p.city ?? '',
      decisionMaker: p.decisionMaker ?? '',
      painPoints: p.painPoints ?? '',
      notes: p.notes ?? ''
    });
    setProfile({ ...blankProfile, ...(p.profile as PricingProfile) });
    setStatus(p.status);
    setOwnerId(p.ownerId);
  }, [existing.data]);

  // Live price from the server, a moment after the profile stops changing.
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setPricing(true);
      try {
        setPrice(await salesService.price(profile));
      } catch {
        setPrice(null);
      } finally {
        setPricing(false);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [profile]);

  const set = <K extends keyof PricingProfile>(key: K, value: PricingProfile[K]) => setProfile((p) => ({ ...p, [key]: value }));
  const labels = useMemo(() => {
    const o = options.data;
    const map = (list?: Array<{ value: string; label: string }>) => Object.fromEntries((list ?? []).map((x) => [x.value, x.label]));
    return { modules: map(o?.modules), integrations: map(o?.integrations) };
  }, [options.data]);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    const body = { ...contact, email: contact.email || null, status, profile, ...(isAdmin ? { ownerId } : {}) };
    try {
      const saved = isNew ? await salesService.create(body) : await salesService.update(id!, body);
      setRecord(saved);
      setMessage({ type: 'success', text: 'Saved.' });
      if (isNew) navigate(`/sales/${saved.id}`, { replace: true });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  };

  const makeQuote = async () => {
    if (!record?.id) return;
    setQuoteBusy(true);
    setMessage(null);
    try {
      await salesService.update(record.id, { ...contact, email: contact.email || null, profile });
      const res = await salesService.createQuote(record.id, { validityDays, billingCycle: profile.billingCycle });
      setRecord(res);
      setStatus(res.status);
      setMessage({ type: 'success', text: `Quote ${res.quoteNumber} ready: ${naira(res.quoteTotal)}. Share the link or download the PDF.` });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not make the quote' });
    } finally {
      setQuoteBusy(false);
    }
  };

  const openPdf = async () => {
    const blob = await salesService.quotePdf(record.id);
    window.open(URL.createObjectURL(blob), '_blank');
  };

  const shareUrl = salesService.shareUrl(record?.sharePath);
  const o = options.data;

  if (!isNew && existing.isLoading) {
    return (
      <Layout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </Layout>
    );
  }

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={2} sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {isNew ? 'New prospect' : contact.hotelName || 'Prospect'}
            </Typography>
            {record?.source === 'WEBSITE' && <Chip size="small" label="From the website calculator" sx={{ mt: 0.5 }} />}
          </Box>
          <Stack direction="row" spacing={1}>
            <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value as SalesStatus)} sx={{ minWidth: 160 }}>
              {SALES_STATUSES.map((s) => (
                <MenuItem key={s.value} value={s.value}>
                  {s.label}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="contained" onClick={save} disabled={saving || contact.contactName.trim().length < 2 || contact.hotelName.trim().length < 2}>
              {saving ? <CircularProgress size={18} /> : 'Save'}
            </Button>
          </Stack>
        </Stack>
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}

        <Grid container spacing={3}>
          <Grid item xs={12} lg={7}>
            <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, mb: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Contact
              </Typography>
              <Grid container spacing={2}>
                {(
                  [
                    ['contactName', 'Contact name'],
                    ['hotelName', 'Hotel / group name'],
                    ['phone', 'Phone'],
                    ['email', 'Email'],
                    ['city', 'City'],
                    ['decisionMaker', 'Decision maker (name, role)']
                  ] as const
                ).map(([key, label]) => (
                  <Grid item xs={12} sm={6} key={key}>
                    <TextField fullWidth size="small" label={label} value={contact[key]} onChange={(e) => setContact({ ...contact, [key]: e.target.value })} />
                  </Grid>
                ))}
                <Grid item xs={12}>
                  <TextField fullWidth multiline minRows={2} size="small" label="Pain points" value={contact.painPoints} onChange={(e) => setContact({ ...contact, painPoints: e.target.value })} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth multiline minRows={2} size="small" label="Notes" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} />
                </Grid>
                {isAdmin && (
                  <Grid item xs={12} sm={6}>
                    <TextField select fullWidth size="small" label="Salesperson (commission)" value={ownerId ?? ''} onChange={(e) => setOwnerId(e.target.value || null)}>
                      <MenuItem value="">Me</MenuItem>
                      {(team.data?.team ?? []).map((u: any) => (
                        <MenuItem key={u.id} value={u.id}>
                          {u.firstName} {u.lastName}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                )}
              </Grid>
            </Paper>

            <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Hotel profile
              </Typography>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Properties and rooms
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                {profile.rooms.map((rooms, index) => (
                  <Stack key={index} direction="row" alignItems="center" spacing={0.5}>
                    <TextField
                      size="small"
                      type="number"
                      label={profile.rooms.length > 1 ? `Property ${index + 1} rooms` : 'Rooms'}
                      value={rooms}
                      onChange={(e) => set('rooms', profile.rooms.map((r, i) => (i === index ? Math.max(1, Number(e.target.value) || 1) : r)))}
                      sx={{ width: 150 }}
                    />
                    {profile.rooms.length > 1 && (
                      <IconButton size="small" onClick={() => set('rooms', profile.rooms.filter((_, i) => i !== index))}>
                        <DeleteOutlineRounded fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                ))}
                <Button size="small" startIcon={<AddRounded />} onClick={() => set('rooms', [...profile.rooms, 20])}>
                  Add property
                </Button>
              </Stack>
              <Grid container spacing={2}>
                {(
                  [
                    ['rateBand', 'Average room rate', o?.rateBands],
                    ['hotelClass', 'Hotel class', o?.hotelClasses],
                    ['propertyValueBand', 'Estimated property value', o?.propertyValueBands],
                    ['currentSystem', 'Current system', o?.currentSystems],
                    ['location', 'Location', o?.locations]
                  ] as const
                ).map(([key, label, list]) => (
                  <Grid item xs={12} sm={6} key={key}>
                    <TextField select fullWidth size="small" label={label} value={profile[key]} onChange={(e) => set(key, e.target.value)}>
                      {(list ?? []).map((x) => (
                        <MenuItem key={x.value} value={x.value}>
                          {x.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                ))}
                <Grid item xs={6} sm={3}>
                  <TextField fullWidth size="small" type="number" label="Outlets" helperText="Restaurants, bars, spa…" value={profile.outlets} onChange={(e) => set('outlets', Math.max(0, Number(e.target.value) || 0))} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <TextField fullWidth size="small" type="number" label="Staff" value={profile.staff ?? ''} onChange={(e) => set('staff', e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)))} />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <TextField fullWidth size="small" type="number" label="Logins needed" value={profile.logins ?? ''} onChange={(e) => set('logins', e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)))} />
                </Grid>
                <Grid item xs={12}>
                  <Autocomplete
                    multiple
                    size="small"
                    options={(o?.modules ?? []).map((m) => m.value)}
                    value={profile.modules}
                    getOptionLabel={(v) => labels.modules[v] ?? v}
                    onChange={(_e, v) => set('modules', v)}
                    renderInput={(params) => <TextField {...params} label="Modules" />}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Autocomplete
                    multiple
                    size="small"
                    options={(o?.integrations ?? []).map((m) => m.value)}
                    value={profile.integrations}
                    getOptionLabel={(v) => labels.integrations[v] ?? v}
                    onChange={(_e, v) => set('integrations', v)}
                    renderInput={(params) => <TextField {...params} label="Integrations" />}
                  />
                </Grid>
              </Grid>
            </Paper>
          </Grid>

          <Grid item xs={12} lg={5}>
            <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, position: { lg: 'sticky' }, top: 96 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="h6">Price</Typography>
                <ToggleButtonGroup size="small" exclusive value={profile.billingCycle} onChange={(_e, v) => v && set('billingCycle', v)}>
                  <ToggleButton value="MONTHLY">Monthly</ToggleButton>
                  <ToggleButton value="ANNUAL">Annual</ToggleButton>
                </ToggleButtonGroup>
              </Stack>
              {!price ? (
                <Box sx={{ py: 4, textAlign: 'center' }}>{pricing ? <CircularProgress /> : <Typography color="text.secondary">Fill in the profile</Typography>}</Box>
              ) : (
                <>
                  <Chip label={price.tier.name} color="primary" sx={{ mt: 2 }} />
                  <Typography variant="h3" sx={{ fontWeight: 800, mt: 1 }} data-testid="sales-price">
                    {naira(price.monthly)}
                    <Typography component="span" variant="h6" color="text.secondary">
                      {' '}
                      /month
                    </Typography>
                  </Typography>
                  <Typography color="text.secondary">
                    {naira(price.annual)} a year if paid annually (saves {naira(price.annualSaving)})
                  </Typography>
                  {price.needsReview && (
                    <Alert severity="warning" icon={<WarningAmberRounded />} sx={{ mt: 2 }}>
                      Manual review: {price.reviewReasons.join('; ')}
                    </Alert>
                  )}
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="overline" color="text.secondary">
                    Breakdown (internal)
                  </Typography>
                  {price.breakdown.map((line) => (
                    <Stack key={line.code + line.label} direction="row" justifyContent="space-between" sx={{ py: 0.5 }}>
                      <Box>
                        <Typography variant="body2">{line.label}</Typography>
                        {line.detail && (
                          <Typography variant="caption" color="text.secondary">
                            {line.detail}
                          </Typography>
                        )}
                      </Box>
                      <Typography variant="body2">{naira(line.amount)}</Typography>
                    </Stack>
                  ))}
                  <Stack direction="row" justifyContent="space-between" sx={{ py: 0.5, borderTop: 1, borderColor: 'divider', mt: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Subtotal
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {naira(price.subtotal)}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    × value {price.multipliers.propertyValue} × current system {price.multipliers.currentSystem} × location {price.multipliers.location}, rounded
                  </Typography>

                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Quote
                  </Typography>
                  {!record?.id ? (
                    <Typography variant="body2" color="text.secondary">
                      Save the prospect to make a quote.
                    </Typography>
                  ) : (
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1}>
                        <TextField size="small" type="number" label="Valid for (days)" value={validityDays} onChange={(e) => setValidityDays(Math.max(1, Number(e.target.value) || 30))} sx={{ width: 150 }} />
                        <Button variant="contained" onClick={makeQuote} disabled={quoteBusy}>
                          {quoteBusy ? <CircularProgress size={18} /> : record.quoteDocumentId ? 'New quote' : 'Make quote'}
                        </Button>
                      </Stack>
                      {record.quoteDocumentId && (
                        <>
                          <Typography variant="body2" color="text.secondary">
                            Valid until {record.quoteValidUntil ? new Date(record.quoteValidUntil).toLocaleDateString() : '—'}
                          </Typography>
                          <Stack direction="row" spacing={1}>
                            <Button size="small" startIcon={<PictureAsPdfRounded />} onClick={openPdf}>
                              Open PDF
                            </Button>
                            {shareUrl && (
                              <Tooltip title="Copy the link to send to the customer">
                                <Button size="small" startIcon={<ContentCopyRounded />} onClick={() => void copyText(shareUrl).then((ok) => setMessage(ok ? { type: 'success', text: 'Link copied.' } : { type: 'error', text: `Your browser blocked copying. Copy this link by hand: ${shareUrl}` }))}>
                                  Copy share link
                                </Button>
                              </Tooltip>
                            )}
                          </Stack>
                        </>
                      )}
                    </Stack>
                  )}
                </>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Layout>
  );
};

export default SalesProfileEditor;
