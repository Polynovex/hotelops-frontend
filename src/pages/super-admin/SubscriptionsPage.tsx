import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { useSnackbar } from 'notistack';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import EmailBusinessesDialog from '../../components/super-admin/EmailBusinessesDialog';
import { api, superAdminService, type PlanSummary } from '../../services/api';
import { getApiErrorMessage } from '../../utils/apiError';

type State = 'TRIAL' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'NOT_SET' | 'SUSPENDED';
type Cycle = 'MONTHLY' | 'ANNUAL';

type Row = {
  id: string;
  name: string;
  email: string;
  status: string;
  plan: { id: string; name: string; monthlyPriceNgn: number; annualPriceNgn: number } | null;
  billingCycle: Cycle;
  price: number | null;
  trialEnd: string | null;
  expiresAt: string | null;
  renewsOn: string | null;
  daysLeft: number | null;
  state: State;
  lastRenewalAt: string | null;
  lastAmountPaid: number | null;
};

type Summary = {
  total: number;
  active: number;
  expiring: number;
  expired: number;
  trial: number;
  notSet: number;
  suspended: number;
  monthly: number;
  annual: number;
  monthlyRevenue: number;
  soonDays: number;
};

type HistoryEntry = { id: string; action: string; createdAt: string; by: string | null; changes: Record<string, any> };

const STATE_LABEL: Record<State, string> = {
  ACTIVE: 'Active',
  EXPIRING: 'Expiring soon',
  EXPIRED: 'Expired',
  TRIAL: 'Free trial',
  NOT_SET: 'No expiry set',
  SUSPENDED: 'Suspended'
};
const STATE_COLOR: Record<State, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  ACTIVE: 'success',
  EXPIRING: 'warning',
  EXPIRED: 'error',
  TRIAL: 'info',
  NOT_SET: 'default',
  SUSPENDED: 'default'
};

const naira = (n: number | null | undefined) => (n == null ? '—' : `₦${Math.round(n).toLocaleString('en-NG')}`);
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const ymd = (iso: string | null) => (iso ? iso.slice(0, 10) : '');
const addMonths = (from: Date, months: number) => {
  const d = new Date(from);
  d.setMonth(d.getMonth() + months);
  return d;
};

const REMINDER = {
  subject: 'Your HotelOpX subscription renews on {expiry_date}',
  message:
    'Your {plan} subscription ({cycle}) for {business} runs until {expiry_date}, which is {days_left} days from today.\n\n' +
    'To keep using HotelOpX without interruption, please renew before then. The renewal is {amount}.\n\n' +
    'If you have already paid, thank you, and please ignore this email.'
};
const EXPIRED_NOTICE = {
  subject: 'Your HotelOpX subscription has expired',
  message:
    'The {plan} subscription for {business} expired on {expiry_date}.\n\n' +
    'Please renew ({amount}, {cycle}) so your team can keep working without interruption. Reply to this email if you need help.'
};

/**
 * Super admin: every business's subscription — monthly or annual, when it
 * runs out — with renewals recorded as payments arrive and reminder emails
 * sent through the business email feature.
 */
const SubscriptionsPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'ALL' | State>('ALL');
  // Opened from a business's menu: ?q=<email> shows just that business.
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [renewing, setRenewing] = useState<Row | null>(null);
  const [renew, setRenew] = useState({ cycle: 'MONTHLY' as Cycle, periods: '1', amount: '', method: 'Bank transfer', reference: '', note: '' });
  const [editing, setEditing] = useState<Row | null>(null);
  const [edit, setEdit] = useState({ planId: '', cycle: 'MONTHLY' as Cycle, expiresAt: '', trialEnd: '', note: '' });
  const [history, setHistory] = useState<{ row: Row; entries: HistoryEntry[] | null } | null>(null);
  const [dialogError, setDialogError] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState<{ open: boolean; list: Row[]; template: { subject: string; message: string } | null }>({ open: false, list: [], template: null });

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/subscriptions');
      setRows(data.rows);
      setSummary(data.summary);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load subscriptions'));
    }
  }, []);

  useEffect(() => {
    void load();
    superAdminService.listPlans().then(setPlans).catch(() => undefined);
  }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows ?? [])
      .filter((r) => filter === 'ALL' || r.state === filter)
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
      .sort((a, b) => (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999));
  }, [rows, filter, search]);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allShownSelected = shown.length > 0 && shown.every((r) => selected.has(r.id));

  const openRenew = (row: Row) => {
    setDialogError('');
    setRenew({ cycle: row.billingCycle, periods: '1', amount: row.price != null ? String(row.price) : '', method: 'Bank transfer', reference: '', note: '' });
    setRenewing(row);
  };
  const renewPreview = useMemo(() => {
    if (!renewing) return null;
    const current = renewing.renewsOn ? new Date(renewing.renewsOn) : null;
    const from = current && current.getTime() > Date.now() ? current : new Date();
    const periods = Math.max(1, Number(renew.periods) || 1);
    return addMonths(from, (renew.cycle === 'ANNUAL' ? 12 : 1) * periods);
  }, [renewing, renew.cycle, renew.periods]);

  const submitRenew = async () => {
    if (!renewing) return;
    setBusy(true);
    setDialogError('');
    try {
      await api.post(`/admin/subscriptions/${renewing.id}/renew`, {
        billingCycle: renew.cycle,
        periods: Number(renew.periods) || 1,
        ...(renew.amount ? { amountPaid: Number(renew.amount) } : {}),
        paymentMethod: renew.method || undefined,
        reference: renew.reference.trim() || undefined,
        note: renew.note.trim() || undefined
      });
      enqueueSnackbar(`${renewing.name} renewed`, { variant: 'success' });
      setRenewing(null);
      await load();
    } catch (err) {
      setDialogError(getApiErrorMessage(err, 'Could not record the renewal'));
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (row: Row) => {
    setDialogError('');
    setEdit({ planId: row.plan?.id ?? '', cycle: row.billingCycle, expiresAt: ymd(row.expiresAt), trialEnd: ymd(row.trialEnd), note: '' });
    setEditing(row);
  };
  const submitEdit = async () => {
    if (!editing) return;
    setBusy(true);
    setDialogError('');
    try {
      await api.put(`/admin/subscriptions/${editing.id}`, {
        planId: edit.planId || null,
        billingCycle: edit.cycle,
        expiresAt: edit.expiresAt ? new Date(`${edit.expiresAt}T23:59:00`).toISOString() : null,
        trialEnd: edit.trialEnd ? new Date(`${edit.trialEnd}T23:59:00`).toISOString() : null,
        note: edit.note.trim() || undefined
      });
      enqueueSnackbar(`${editing.name} updated`, { variant: 'success' });
      setEditing(null);
      await load();
    } catch (err) {
      setDialogError(getApiErrorMessage(err, 'Could not save the subscription'));
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async (row: Row) => {
    setHistory({ row, entries: null });
    try {
      const { data } = await api.get(`/admin/subscriptions/${row.id}/history`);
      setHistory({ row, entries: data });
    } catch {
      setHistory({ row, entries: [] });
    }
  };

  const emailRows = (list: Row[], template: { subject: string; message: string } | null) => setEmail({ open: true, list, template });
  // Stable lists: the dialog resets its form when these change.
  const emailBusinesses = useMemo(() => (rows ?? []).map((r) => ({ id: r.id, name: r.name, email: r.email, status: r.status })), [rows]);
  const emailChosen = useMemo(() => email.list.map((r) => ({ id: r.id, name: r.name, email: r.email, status: r.status })), [email.list]);

  const cards: Array<{ label: string; value: string | number; hint: string; state?: State }> = summary
    ? [
        { label: 'Active', value: summary.active, hint: 'paid and current', state: 'ACTIVE' },
        { label: 'Expiring soon', value: summary.expiring, hint: `within ${summary.soonDays} days`, state: 'EXPIRING' },
        { label: 'Expired', value: summary.expired, hint: 'renewal overdue', state: 'EXPIRED' },
        { label: 'Free trial', value: summary.trial, hint: 'not yet paying', state: 'TRIAL' },
        { label: 'Monthly / annual', value: `${summary.monthly} / ${summary.annual}`, hint: 'billing cycles' },
        { label: 'Monthly revenue', value: naira(summary.monthlyRevenue), hint: 'active plans, annual ÷ 12' }
      ]
    : [];

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Subscriptions
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Who pays monthly or annually, when each subscription runs out, and renewals as they are paid.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap" useFlexGap>
            <Button
              variant="outlined"
              disabled={!rows?.some((r) => r.state === 'EXPIRING' || r.state === 'TRIAL')}
              onClick={() => emailRows((rows ?? []).filter((r) => r.state === 'EXPIRING' || (r.state === 'TRIAL' && (r.daysLeft ?? 99) <= (summary?.soonDays ?? 14))), REMINDER)}
            >
              Remind expiring
            </Button>
            <Button variant="outlined" color="error" disabled={!rows?.some((r) => r.state === 'EXPIRED')} onClick={() => emailRows((rows ?? []).filter((r) => r.state === 'EXPIRED'), EXPIRED_NOTICE)}>
              Email expired
            </Button>
            <Button variant="contained" disabled={selected.size === 0} onClick={() => emailRows((rows ?? []).filter((r) => selected.has(r.id)), REMINDER)}>
              Email selected ({selected.size})
            </Button>
          </Stack>
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {!rows && !error && <LogoLoader inline minHeight={160} label="Loading subscriptions" />}

        {summary && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(6, 1fr)' }, gap: 1.5, mb: 2.5 }}>
            {cards.map((c) => (
              <Paper
                key={c.label}
                variant="outlined"
                onClick={c.state ? () => setFilter(filter === c.state ? 'ALL' : c.state!) : undefined}
                sx={{ p: 2, borderRadius: 2, cursor: c.state ? 'pointer' : 'default', borderColor: c.state && filter === c.state ? 'primary.main' : undefined }}
              >
                <Typography variant="caption" color="text.secondary">{c.label}</Typography>
                <Typography variant="h5" fontWeight={700}>{c.value}</Typography>
                <Typography variant="caption" color="text.secondary">{c.hint}</Typography>
              </Paper>
            ))}
          </Box>
        )}

        {rows && (
          <>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
              <TextField size="small" placeholder="Search business or email" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }} />
              <TextField select size="small" label="Status" value={filter} onChange={(e) => setFilter(e.target.value as 'ALL' | State)} sx={{ minWidth: 180 }}>
                <MenuItem value="ALL">All ({rows.length})</MenuItem>
                {(Object.keys(STATE_LABEL) as State[]).map((s) => (
                  <MenuItem key={s} value={s}>
                    {STATE_LABEL[s]} ({rows.filter((r) => r.state === s).length})
                  </MenuItem>
                ))}
              </TextField>
            </Stack>

            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={allShownSelected}
                        indeterminate={!allShownSelected && shown.some((r) => selected.has(r.id))}
                        onChange={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((r) => r.id)))}
                        inputProps={{ 'aria-label': 'Select all shown' }}
                      />
                    </TableCell>
                    <TableCell>Business</TableCell>
                    <TableCell>Plan</TableCell>
                    <TableCell>Billing</TableCell>
                    <TableCell align="right">Price</TableCell>
                    <TableCell>Runs until</TableCell>
                    <TableCell align="right">Days left</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Last renewal</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shown.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={10} align="center" sx={{ py: 5 }}>
                        <Typography variant="body2" color="text.secondary">No businesses match.</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                  {shown.map((r) => (
                    <TableRow key={r.id} hover selected={selected.has(r.id)}>
                      <TableCell padding="checkbox">
                        <Checkbox checked={selected.has(r.id)} onChange={() => toggle(r.id)} inputProps={{ 'aria-label': `Select ${r.name}` }} />
                      </TableCell>
                      <TableCell sx={{ maxWidth: 240 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap display="block">{r.email}</Typography>
                      </TableCell>
                      <TableCell>{r.plan?.name ?? '—'}</TableCell>
                      <TableCell>{r.billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{naira(r.price)}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {date(r.renewsOn)}
                        {r.state === 'TRIAL' && <Typography variant="caption" color="text.secondary" display="block">trial ends</Typography>}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: r.daysLeft != null && r.daysLeft <= 0 ? 'error.main' : r.state === 'EXPIRING' ? 'warning.dark' : undefined }}>
                        {r.daysLeft == null ? '—' : r.daysLeft <= 0 ? `${Math.abs(r.daysLeft)} overdue` : r.daysLeft}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={STATE_LABEL[r.state]} color={STATE_COLOR[r.state]} variant={r.state === 'ACTIVE' ? 'outlined' : 'filled'} />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {r.lastRenewalAt ? (
                          <>
                            {date(r.lastRenewalAt)}
                            {r.lastAmountPaid != null && <Typography variant="caption" color="text.secondary" display="block">{naira(r.lastAmountPaid)}</Typography>}
                          </>
                        ) : '—'}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Button size="small" variant="contained" onClick={() => openRenew(r)} disabled={r.state === 'SUSPENDED'}>Renew</Button>
                        <Button size="small" onClick={() => openEdit(r)}>Edit</Button>
                        <Button size="small" onClick={() => emailRows([r], r.state === 'EXPIRED' ? EXPIRED_NOTICE : REMINDER)}>Email</Button>
                        <Button size="small" onClick={() => void openHistory(r)}>History</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </Container>

      {/* Record a renewal */}
      <Dialog open={Boolean(renewing)} onClose={() => !busy && setRenewing(null)} fullWidth maxWidth="xs">
        <DialogTitle>Record a renewal{renewing ? `: ${renewing.name}` : ''}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <Stack direction="row" spacing={1.5}>
              <TextField select label="Billing" value={renew.cycle} onChange={(e) => {
                const cycle = e.target.value as Cycle;
                const price = renewing?.plan ? (cycle === 'ANNUAL' ? renewing.plan.annualPriceNgn : renewing.plan.monthlyPriceNgn) : null;
                setRenew({ ...renew, cycle, amount: price != null ? String(price * (Number(renew.periods) || 1)) : renew.amount });
              }} fullWidth>
                <MenuItem value="MONTHLY">Monthly</MenuItem>
                <MenuItem value="ANNUAL">Annual</MenuItem>
              </TextField>
              <TextField label={renew.cycle === 'ANNUAL' ? 'Years' : 'Months'} type="number" inputProps={{ min: 1, max: 36 }} value={renew.periods} onChange={(e) => setRenew({ ...renew, periods: e.target.value })} fullWidth />
            </Stack>
            <TextField label="Amount paid (₦)" type="number" value={renew.amount} onChange={(e) => setRenew({ ...renew, amount: e.target.value })} fullWidth />
            <Stack direction="row" spacing={1.5}>
              <TextField select label="Method" value={renew.method} onChange={(e) => setRenew({ ...renew, method: e.target.value })} fullWidth>
                {['Bank transfer', 'Card', 'Cash', 'Paystack', 'Other'].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
              </TextField>
              <TextField label="Reference" value={renew.reference} onChange={(e) => setRenew({ ...renew, reference: e.target.value })} fullWidth />
            </Stack>
            <TextField label="Note (optional)" value={renew.note} onChange={(e) => setRenew({ ...renew, note: e.target.value })} fullWidth />
            {renewPreview && (
              <Alert severity="info">
                Runs until <strong>{renewPreview.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                {renewing?.state === 'TRIAL' ? ', counted from the end of the free trial.' : renewing?.daysLeft != null && renewing.daysLeft > 0 ? ', added to the time still left.' : ', counted from today.'}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenewing(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={() => void submitRenew()} disabled={busy || !(Number(renew.periods) >= 1)}>Record renewal</Button>
        </DialogActions>
      </Dialog>

      {/* Edit plan, cycle and dates */}
      <Dialog open={Boolean(editing)} onClose={() => !busy && setEditing(null)} fullWidth maxWidth="xs">
        <DialogTitle>Edit subscription{editing ? `: ${editing.name}` : ''}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <TextField select label="Plan" value={edit.planId} onChange={(e) => setEdit({ ...edit, planId: e.target.value })} fullWidth>
              <MenuItem value="">No plan</MenuItem>
              {plans.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.name} · {naira(p.monthlyPriceNgn)}/month · {naira(p.annualPriceNgn)}/year
                </MenuItem>
              ))}
            </TextField>
            <TextField select label="Billing" value={edit.cycle} onChange={(e) => setEdit({ ...edit, cycle: e.target.value as Cycle })} fullWidth>
              <MenuItem value="MONTHLY">Monthly</MenuItem>
              <MenuItem value="ANNUAL">Annual</MenuItem>
            </TextField>
            <TextField label="Paid until" type="date" value={edit.expiresAt} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value })} InputLabelProps={{ shrink: true }} helperText="Leave empty while on trial" fullWidth />
            <TextField label="Free trial ends" type="date" value={edit.trialEnd} onChange={(e) => setEdit({ ...edit, trialEnd: e.target.value })} InputLabelProps={{ shrink: true }} fullWidth />
            <TextField label="Note (optional)" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={() => void submitEdit()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* History */}
      <Dialog open={Boolean(history)} onClose={() => setHistory(null)} fullWidth maxWidth="sm">
        <DialogTitle>Subscription history{history ? `: ${history.row.name}` : ''}</DialogTitle>
        <DialogContent>
          {!history?.entries ? (
            <LogoLoader inline minHeight={100} label="Loading history" />
          ) : history.entries.length === 0 ? (
            <Typography variant="body2" color="text.secondary">No renewals or changes recorded yet.</Typography>
          ) : (
            <Stack spacing={1}>
              {history.entries.map((h) => (
                <Box key={h.id} sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {h.action === 'RENEW'
                      ? `Renewed ${h.changes.periods ?? 1} ${h.changes.billingCycle === 'ANNUAL' ? 'year' : 'month'}${(h.changes.periods ?? 1) === 1 ? '' : 's'} to ${date(h.changes.to)}`
                      : 'Subscription changed'}
                    {h.changes.amountPaid != null ? ` · ${naira(h.changes.amountPaid)}` : ''}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(h.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    {h.by ? ` · ${h.by}` : ''}
                    {h.changes.paymentMethod ? ` · ${h.changes.paymentMethod}` : ''}
                    {h.changes.reference ? ` · ref ${h.changes.reference}` : ''}
                    {h.changes.note ? ` · ${h.changes.note}` : ''}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistory(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <EmailBusinessesDialog
        open={email.open}
        onClose={() => setEmail({ open: false, list: [], template: null })}
        businesses={emailBusinesses}
        preselectMany={emailChosen}
        template={email.template}
      />
    </Layout>
  );
};

export default SubscriptionsPage;
