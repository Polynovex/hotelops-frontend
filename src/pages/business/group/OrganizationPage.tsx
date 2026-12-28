import { useState } from 'react';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Layout from '../../../components/Layout';
import { organizationService } from '../../../services/organization.service';
import { naira } from './GroupFilters';

const ROLE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'BUSINESS_ADMIN', label: 'Property manager (GM)' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'RECEPTIONIST', label: 'Front desk' },
  { value: 'POS_STAFF', label: 'POS / F&B' },
  { value: 'HOUSEKEEPING', label: 'Housekeeping' },
  { value: 'ACCOUNTANT', label: 'Accountant' },
  { value: 'HR', label: 'HR' },
  { value: 'SUPPORT_STAFF', label: 'Support staff' }
];
const roleName = (r: string) => ROLE_OPTIONS.find((o) => o.value === r)?.label ?? r;

const SECTION_LABEL: Record<string, string> = {
  tax: 'Tax, currency & timezone',
  checkIn: 'Check-in rules',
  checkout: 'Check-out rules',
  security: 'Security policy',
  hr: 'HR policy & work period',
  overtimeMatrix: 'Overtime rates',
  shiftAccess: 'Shift access',
  promotions: 'Promotions',
  birthdays: 'Birthday wishes',
  usaliMapping: 'USALI mapping'
};
const sectionName = (s: string) => SECTION_LABEL[s] ?? s;
/** The server lists sections as { key, label }; labels from the server win. */
const sectionKeys = (raw: unknown): string[] =>
  (Array.isArray(raw) ? raw : []).map((entry: any) => {
    if (typeof entry === 'string') return entry;
    if (entry?.key && entry?.label) SECTION_LABEL[entry.key] = entry.label;
    return String(entry?.key ?? '');
  }).filter(Boolean);

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');

/* ─── Add property ─────────────────────────────────────────────────────── */
const AddPropertyDialog = ({ open, onClose, properties, sections, onDone }: any) => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', copyFromHotelId: properties[0]?.id ?? '' });
  const [copy, setCopy] = useState({ roomTypes: true, ratePlans: true, menu: true, chartOfAccounts: true });
  const [inherit, setInherit] = useState<string[]>(sections);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await organizationService.createProperty({ ...form, copyFromHotelId: form.copyFromHotelId || undefined, copy, inherit });
      onDone();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add a property</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Property name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Property email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} helperText="Used for this property's guest emails" />
          <TextField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <TextField label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <TextField select label="Copy setup from" value={form.copyFromHotelId} onChange={(e) => setForm({ ...form, copyFromHotelId: e.target.value })}>
            <MenuItem value="">Start empty</MenuItem>
            {properties.map((p: any) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </TextField>
          {form.copyFromHotelId && (
            <FormGroup row>
              {(
                [
                  ['roomTypes', 'Room types'],
                  ['ratePlans', 'Rate plans'],
                  ['menu', 'Outlets & menu'],
                  ['chartOfAccounts', 'Chart of accounts']
                ] as const
              ).map(([key, label]) => (
                <FormControlLabel key={key} control={<Checkbox checked={copy[key]} onChange={(e) => setCopy({ ...copy, [key]: e.target.checked })} />} label={label} />
              ))}
            </FormGroup>
          )}
          <Box>
            <Typography variant="subtitle2">Follow the group defaults for</Typography>
            <Typography variant="caption" color="text.secondary">
              Unticked sections are set by the property itself.
            </Typography>
            <FormGroup row>
              {sections.map((s: string) => (
                <FormControlLabel
                  key={s}
                  control={<Checkbox size="small" checked={inherit.includes(s)} onChange={(e) => setInherit(e.target.checked ? [...inherit, s] : inherit.filter((x) => x !== s))} />}
                  label={sectionName(s)}
                />
              ))}
            </FormGroup>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy || form.name.trim().length < 2 || !form.email || !form.phone || !form.address}>
          {busy ? <CircularProgress size={18} /> : 'Create property'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/* ─── Property roster ──────────────────────────────────────────────────── */
const MembersDialog = ({ property, onClose, canAppointAdmin }: any) => {
  const queryClient = useQueryClient();
  const members = useQuery({ queryKey: ['property-members', property.id], queryFn: () => organizationService.propertyMembers(property.id) });
  const people = useQuery({ queryKey: ['org-people'], queryFn: organizationService.people });
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [person, setPerson] = useState<any>(null);
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '' });
  const [role, setRole] = useState('RECEPTIONIST');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['property-members', property.id] });

  const add = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await organizationService.addPropertyMember(property.id, mode === 'existing' ? { userId: person.id, role } : { ...form, role });
      if (res.temporaryPassword) {
        setMessage({ type: 'warning', text: `Account created, but the welcome email could not be sent. Temporary password: ${res.temporaryPassword}` });
      } else {
        setMessage({ type: 'success', text: res.created ? 'Invitation sent.' : 'Added to this property.' });
      }
      setPerson(null);
      setForm({ email: '', firstName: '', lastName: '' });
      await refresh();
    } catch (err) {
      setMessage({ type: 'error', text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (userId: string) => {
    try {
      await organizationService.removePropertyMember(property.id, userId);
      await refresh();
    } catch (err) {
      setMessage({ type: 'error', text: errorText(err) });
    }
  };

  const list: any[] = members.data?.members ?? [];
  const candidates = (people.data?.people ?? []).filter((p: any) => p.homeHotelId !== property.id && !list.some((m) => m.id === p.id));
  const roles = ROLE_OPTIONS.filter((o) => canAppointAdmin || o.value !== 'BUSINESS_ADMIN');

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{property.name} — staff</DialogTitle>
      <DialogContent>
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        )}
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
          <Tabs value={mode} onChange={(_e, v) => setMode(v)} sx={{ mb: 2 }}>
            <Tab value="existing" label="Someone from another branch" />
            <Tab value="new" label="Invite someone new" />
          </Tabs>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            {mode === 'existing' ? (
              <Autocomplete
                sx={{ flex: 2 }}
                options={candidates}
                value={person}
                onChange={(_e, v) => setPerson(v)}
                getOptionLabel={(p: any) => `${p.name || `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim()} — ${p.homeProperty}`}
                renderInput={(params) => <TextField {...params} size="small" label="Person" helperText="They keep one staff record and are paid by their home property" />}
              />
            ) : (
              <>
                <TextField size="small" label="First name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                <TextField size="small" label="Last name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                <TextField size="small" label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </>
            )}
            <TextField select size="small" label="Role here" value={role} onChange={(e) => setRole(e.target.value)} sx={{ minWidth: 190 }}>
              {roles.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  {o.label}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="contained" onClick={add} disabled={busy || (mode === 'existing' ? !person : !form.email || !form.firstName)}>
              {busy ? <CircularProgress size={18} /> : 'Add'}
            </Button>
          </Stack>
        </Paper>
        {members.isLoading ? (
          <CircularProgress />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Role here</TableCell>
                <TableCell>Home property</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {list.map((m) => (
                <TableRow key={`${m.via}-${m.id}`}>
                  <TableCell>
                    {m.firstName} {m.lastName}
                    <Typography variant="caption" display="block" color="text.secondary">
                      {m.email}
                    </Typography>
                  </TableCell>
                  <TableCell>{roleName(m.role)}</TableCell>
                  <TableCell>{m.via === 'HOME' ? <Chip size="small" label="This property" /> : m.homeProperty}</TableCell>
                  <TableCell align="right">
                    {m.via === 'MEMBER' && (
                      <Tooltip title="Remove from this property">
                        <IconButton size="small" onClick={() => remove(m.id)}>
                          <DeleteOutlineRounded fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

/* ─── Page ─────────────────────────────────────────────────────────────── */
const OrganizationPage = () => {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['organization'], queryFn: organizationService.getOrganization });
  const people = useQuery({ queryKey: ['org-people'], queryFn: organizationService.people, enabled: Boolean(data?.isOwner) });
  const [tab, setTab] = useState('properties');
  const [adding, setAdding] = useState(false);
  const [roster, setRoster] = useState<any>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [regional, setRegional] = useState<{ person: any; propertyIds: string[] }>({ person: null, propertyIds: [] });
  const [defaults, setDefaults] = useState<{ from: string; sections: string[] }>({ from: '', sections: [] });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organization'] });
  const act = async (fn: () => Promise<unknown>, success: string) => {
    setMessage(null);
    try {
      await fn();
      setMessage({ type: 'success', text: success });
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ['my-properties'] });
    } catch (err) {
      setMessage({ type: 'error', text: errorText(err) });
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </Layout>
    );
  }

  const properties: any[] = data?.properties ?? [];
  const sections: string[] = sectionKeys(data?.inheritableSections);
  const isOwner = Boolean(data?.isOwner);
  const canAppointAdmin = isOwner || data?.role === 'REGIONAL_MANAGER';
  const subscription = data?.subscription;
  const members: any[] = data?.members ?? [];

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={2} sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {data?.organization?.name || 'Properties'}
            </Typography>
            <Typography color="text.secondary">
              {properties.length} propert{properties.length === 1 ? 'y' : 'ies'}
              {data?.role ? ` · You are ${data.role === 'OWNER' ? 'the owner' : 'a regional manager'}` : ''}
            </Typography>
          </Box>
          {isOwner && (
            <Button
              variant="contained"
              disabled={Boolean(subscription && !subscription.multiPropertyAllowed)}
              startIcon={subscription && !subscription.multiPropertyAllowed ? <LockOutlinedIcon /> : undefined}
              onClick={() => setAdding(true)}
            >
              Add property
            </Button>
          )}
        </Stack>
        {error && <Alert severity="error">{errorText(error)}</Alert>}
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}
        {isOwner && subscription && !subscription.multiPropertyAllowed && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Multiple properties come with the Enterprise plan. Upgrade to add more properties.
          </Alert>
        )}

        <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="properties" label="Properties" />
          {isOwner && <Tab value="roles" label="Group roles" />}
          {isOwner && <Tab value="defaults" label="Group defaults" />}
          {isOwner && <Tab value="billing" label="Billing" />}
        </Tabs>

        {tab === 'properties' && (
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Property</TableCell>
                  <TableCell align="right">Rooms</TableCell>
                  <TableCell align="right">Staff</TableCell>
                  <TableCell>Follows group defaults</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {properties.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>
                        {p.name} {p.id === data?.activeHotelId && <Chip size="small" color="primary" label="Current" sx={{ ml: 1 }} />}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {p.address}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{p.rooms}</TableCell>
                    <TableCell align="right">{p.users}</TableCell>
                    <TableCell sx={{ maxWidth: 320 }}>
                      {isOwner ? (
                        <Autocomplete
                          multiple
                          size="small"
                          limitTags={2}
                          options={sections}
                          value={p.inherits}
                          getOptionLabel={sectionName}
                          onChange={(_e, v) => act(() => organizationService.updateProperty(p.id, { inherit: v }), `${p.name} updated.`)}
                          renderInput={(params) => <TextField {...params} placeholder={p.inherits.length ? '' : 'Own settings'} />}
                        />
                      ) : (
                        p.inherits.map(sectionName).join(', ') || 'Own settings'
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button size="small" onClick={() => setRoster(p)}>
                          Staff
                        </Button>
                        {p.id !== data?.activeHotelId && (
                          <Button size="small" onClick={() => organizationService.switchTo(p.id).catch((err) => setMessage({ type: 'error', text: errorText(err) }))}>
                            Switch to
                          </Button>
                        )}
                        {isOwner && properties.length > 1 && (
                          <Button
                            size="small"
                            color="error"
                            onClick={() => {
                              if (window.confirm(`Archive ${p.name}? Its staff lose access; its records are kept.`)) {
                                void act(() => organizationService.archiveProperty(p.id), `${p.name} archived.`);
                              }
                            }}
                          >
                            Archive
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {tab === 'roles' && isOwner && (
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="h6">Add a regional manager</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                A regional manager runs the properties you give them, sees them together in the Group views, and can appoint their GMs. Billing stays with you.
              </Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                <Autocomplete
                  sx={{ flex: 1 }}
                  options={people.data?.people ?? []}
                  value={regional.person}
                  onChange={(_e, v) => setRegional({ ...regional, person: v })}
                  getOptionLabel={(p: any) => `${p.name || p.email} — ${p.homeProperty}`}
                  renderInput={(params) => <TextField {...params} size="small" label="Person" />}
                />
                <Autocomplete
                  sx={{ flex: 1 }}
                  multiple
                  options={properties.map((p) => p.id)}
                  value={regional.propertyIds}
                  getOptionLabel={(id) => properties.find((p) => p.id === id)?.name ?? id}
                  onChange={(_e, v) => setRegional({ ...regional, propertyIds: v })}
                  renderInput={(params) => <TextField {...params} size="small" label="Properties" />}
                />
                <Button
                  variant="contained"
                  disabled={!regional.person || regional.propertyIds.length === 0}
                  onClick={() =>
                    act(
                      () => organizationService.setOrganizationMember({ userId: regional.person.id, role: 'REGIONAL_MANAGER', propertyIds: regional.propertyIds }),
                      'Regional manager saved.'
                    ).then(() => setRegional({ person: null, propertyIds: [] }))
                  }
                >
                  Save
                </Button>
              </Stack>
            </Paper>
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Person</TableCell>
                    <TableCell>Group role</TableCell>
                    <TableCell>Properties</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        {m.user.firstName} {m.user.lastName}
                        <Typography variant="caption" display="block" color="text.secondary">
                          {m.user.email}
                        </Typography>
                      </TableCell>
                      <TableCell>{m.role === 'OWNER' ? 'Owner' : 'Regional manager'}</TableCell>
                      <TableCell>{m.role === 'OWNER' ? 'All' : m.propertyIds.map((id: string) => properties.find((p) => p.id === id)?.name ?? id).join(', ')}</TableCell>
                      <TableCell align="right">
                        {(m.role !== 'OWNER' || members.filter((x) => x.role === 'OWNER').length > 1) && (
                          <IconButton size="small" onClick={() => act(() => organizationService.removeOrganizationMember(m.user.id), 'Group role removed.')}>
                            <DeleteOutlineRounded fontSize="small" />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        )}

        {tab === 'defaults' && isOwner && (
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6">Set group defaults</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Take these settings from one property and make them the group defaults. Every property that follows a section gets the change straight away; the others keep their own.
            </Typography>
            <Stack spacing={2}>
              <TextField select label="Take settings from" value={defaults.from} onChange={(e) => setDefaults({ ...defaults, from: e.target.value })} sx={{ maxWidth: 360 }}>
                {properties.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </TextField>
              <FormGroup row>
                {sections.map((s) => (
                  <FormControlLabel
                    key={s}
                    control={
                      <Checkbox
                        checked={defaults.sections.includes(s)}
                        onChange={(e) => setDefaults({ ...defaults, sections: e.target.checked ? [...defaults.sections, s] : defaults.sections.filter((x) => x !== s) })}
                      />
                    }
                    label={sectionName(s)}
                  />
                ))}
              </FormGroup>
              <Box>
                <Button
                  variant="contained"
                  disabled={!defaults.from || defaults.sections.length === 0}
                  onClick={() => act(() => organizationService.setDefaults({ fromHotelId: defaults.from, sections: defaults.sections }), 'Group defaults saved and applied.')}
                >
                  Save defaults
                </Button>
              </Box>
            </Stack>
          </Paper>
        )}

        {tab === 'billing' && isOwner && subscription && (
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Property</TableCell>
                  <TableCell>Plan</TableCell>
                  <TableCell align="right">Per month</TableCell>
                  <TableCell align="right">This {subscription.billingCycle === 'ANNUAL' ? 'year' : 'month'}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {subscription.lines.map((l: any) => (
                  <TableRow key={l.hotelId}>
                    <TableCell>{l.property}</TableCell>
                    <TableCell>
                      {l.plan?.name ?? '—'}
                      {l.isCustomPriced && <Chip size="small" label="Custom" sx={{ ml: 1 }} />}
                    </TableCell>
                    <TableCell align="right">{naira(l.monthlyPrice)}</TableCell>
                    <TableCell align="right">{naira(l.periodPrice)}</TableCell>
                  </TableRow>
                ))}
                <TableRow sx={{ '& td': { fontWeight: 700 } }}>
                  <TableCell colSpan={3}>
                    Total{subscription.isCustomPriced ? ' (group price agreed with HotelOpX)' : ''}
                    {subscription.renewsAt && (
                      <Typography variant="caption" display="block" color="text.secondary">
                        Renews {new Date(subscription.renewsAt).toLocaleDateString()}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">{naira(subscription.total)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {adding && <AddPropertyDialog open properties={properties} sections={sections} onClose={() => setAdding(false)} onDone={() => act(async () => undefined, 'Property created. Add its GM from Staff.')} />}
        {roster && <MembersDialog property={roster} canAppointAdmin={canAppointAdmin} onClose={() => setRoster(null)} />}
      </Container>
    </Layout>
  );
};

export default OrganizationPage;
