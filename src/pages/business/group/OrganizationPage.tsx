import { useState } from 'react';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import {
  Alert,
  Autocomplete,
  Avatar,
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
import AddRounded from '@mui/icons-material/AddRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import TuneRounded from '@mui/icons-material/TuneRounded';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import KingBedOutlined from '@mui/icons-material/KingBedOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import { useSnackbar } from 'notistack';
import LogoLoader from '../../../components/LogoLoader';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import RowActionsMenu from '../../../components/common/RowActionsMenu';
import { MetricCard, MetricGrid } from '../../../components/dashboard';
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
      // "Start empty" copies nothing, said twice so no server default can fill it in.
      const startEmpty = !form.copyFromHotelId;
      await organizationService.createProperty({
        ...form,
        copyFromHotelId: startEmpty ? undefined : form.copyFromHotelId,
        copy: startEmpty ? { roomTypes: false, ratePlans: false, menu: false, chartOfAccounts: false } : copy,
        inherit
      });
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
          <TextField
            select
            label="Copy setup from"
            value={form.copyFromHotelId}
            onChange={(e) => setForm({ ...form, copyFromHotelId: e.target.value })}
            helperText={
              form.copyFromHotelId
                ? 'A one-time copy to start from. The new property gets its own room types and menu; changing them later does not affect the original.'
                : 'Nothing is copied. Set up this property\'s room types, rooms and menu from scratch.'
            }
          >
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
  const [removing, setRemoving] = useState<any>(null);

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
                        <IconButton size="small" aria-label={`Remove ${m.firstName} ${m.lastName} from this property`} onClick={() => setRemoving(m)}>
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
      <ConfirmationDialog
        open={Boolean(removing)}
        title={`Remove ${removing?.firstName ?? ''} ${removing?.lastName ?? ''} from ${property.name}?`}
        message="They lose access to this property. Their account and staff record at their home property are not affected."
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const id = removing?.id;
          setRemoving(null);
          if (id) void remove(id);
        }}
      />
    </Dialog>
  );
};

/* ─── Group defaults for one property ─────────────────────────────────── */
const InheritDialog = ({ property, sections, onClose, onSave }: any) => {
  const [inherit, setInherit] = useState<string[]>(property.inherits ?? []);
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{property.name}: group defaults</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Ticked sections follow the group defaults. Unticked sections are set by the property itself.
        </Typography>
        <FormGroup>
          {sections.map((s: string) => (
            <FormControlLabel
              key={s}
              control={<Checkbox checked={inherit.includes(s)} onChange={(e) => setInherit(e.target.checked ? [...inherit, s] : inherit.filter((x) => x !== s))} />}
              label={sectionName(s)}
            />
          ))}
        </FormGroup>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => onSave(inherit)}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/** A card in the style of the other settings pages: icon, title, one line of help. */
const SectionCard = ({ icon: Icon, title, subtitle, action, children }: any) => (
  <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ p: 2.5, borderBottom: 1, borderColor: 'divider' }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Icon color="primary" />
        <Box>
          <Typography variant="h6" fontWeight={700}>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>
      </Stack>
      {action}
    </Stack>
    {children}
  </Paper>
);

const headSx = { '& th': { bgcolor: 'action.hover', fontWeight: 600, color: 'text.secondary' } };

type Confirm = { title: string; message: string; confirmLabel: string; run: () => void };

/* ─── Page ─────────────────────────────────────────────────────────────── */
const OrganizationPage = () => {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const { data, isLoading, error } = useQuery({ queryKey: ['organization'], queryFn: organizationService.getOrganization });
  const people = useQuery({ queryKey: ['org-people'], queryFn: organizationService.people, enabled: Boolean(data?.isOwner) });
  const [tab, setTab] = useState('properties');
  const [adding, setAdding] = useState(false);
  const [roster, setRoster] = useState<any>(null);
  const [editingInherit, setEditingInherit] = useState<any>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);
  const [regional, setRegional] = useState<{ person: any; propertyIds: string[] }>({ person: null, propertyIds: [] });
  const [defaults, setDefaults] = useState<{ from: string; sections: string[] }>({ from: '', sections: [] });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organization'] });
  const act = async (fn: () => Promise<unknown>, success: string) => {
    try {
      await fn();
      enqueueSnackbar(success, { variant: 'success' });
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ['my-properties'] });
      return true;
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
      return false;
    }
  };

  const switchTo = async (property: any) => {
    setSwitching(property.id);
    try {
      await organizationService.switchTo(property.id);
    } catch (err) {
      enqueueSnackbar(errorText(err), { variant: 'error' });
      setSwitching(null);
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <LogoLoader inline minHeight={240} label="Loading properties" />
      </Layout>
    );
  }

  const properties: any[] = data?.properties ?? [];
  const sections: string[] = sectionKeys(data?.inheritableSections);
  const isOwner = Boolean(data?.isOwner);
  const canAppointAdmin = isOwner || data?.role === 'REGIONAL_MANAGER';
  const subscription = data?.subscription;
  const members: any[] = data?.members ?? [];
  const locked = Boolean(isOwner && subscription && !subscription.multiPropertyAllowed);
  const totalRooms = properties.reduce((sum, p) => sum + (Number(p.rooms) || 0), 0);
  const totalStaff = properties.reduce((sum, p) => sum + (Number(p.users) || 0), 0);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 }, overflowX: 'hidden' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 3 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Properties
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 760 }}>
              {data?.organization?.name ? `${data.organization.name}: ` : ''}
              every property in your group, who works where, and the settings they share.
              {data?.role ? ` You are ${data.role === 'OWNER' ? 'the owner' : 'a regional manager'}.` : ''}
            </Typography>
          </Box>
          {isOwner && (
            <Button variant="contained" disabled={locked} startIcon={locked ? <LockOutlinedIcon /> : <AddRounded />} onClick={() => setAdding(true)}>
              Add property
            </Button>
          )}
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {errorText(error)}
          </Alert>
        )}
        {locked && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Multiple properties come with the Enterprise plan. Upgrade to add more properties.
          </Alert>
        )}

        <Box sx={{ mb: 3 }}>
          <MetricGrid>
            <MetricCard label="Properties" value={properties.length} icon={ApartmentOutlined} tone="primary" />
            <MetricCard label="Rooms" value={totalRooms} caption="Across all properties" icon={KingBedOutlined} />
            <MetricCard label="Staff" value={totalStaff} caption="Accounts across all properties" icon={PeopleOutline} />
            {isOwner && subscription && (
              <MetricCard
                label={subscription.billingCycle === 'ANNUAL' ? 'Billed this year' : 'Billed this month'}
                value={naira(subscription.total)}
                caption={subscription.renewsAt ? `Renews ${new Date(subscription.renewsAt).toLocaleDateString()}` : undefined}
                icon={ReceiptLongOutlined}
              />
            )}
          </MetricGrid>
        </Box>

        <Tabs value={tab} onChange={(_e, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
          <Tab value="properties" label="Properties" sx={{ textTransform: 'none', fontWeight: 600 }} />
          {isOwner && <Tab value="roles" label="Group roles" sx={{ textTransform: 'none', fontWeight: 600 }} />}
          {isOwner && <Tab value="defaults" label="Group defaults" sx={{ textTransform: 'none', fontWeight: 600 }} />}
          {isOwner && <Tab value="billing" label="Billing" sx={{ textTransform: 'none', fontWeight: 600 }} />}
        </Tabs>

        {tab === 'properties' && (
          <SectionCard icon={ApartmentOutlined} title="Your properties" subtitle="Switch to a property to work in it: every screen then shows that property's rooms, bookings, staff and activity.">
            <TableContainer>
              <Table>
                <TableHead sx={headSx}>
                  <TableRow>
                    <TableCell>Property</TableCell>
                    <TableCell align="right">Rooms</TableCell>
                    <TableCell align="right">Staff</TableCell>
                    <TableCell>Follows group defaults</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {properties.map((p) => {
                    const current = p.id === data?.activeHotelId;
                    return (
                      <TableRow key={p.id} hover>
                        <TableCell>
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <Avatar variant="rounded" sx={{ width: 36, height: 36, bgcolor: current ? 'primary.main' : 'action.selected', color: current ? 'primary.contrastText' : 'text.primary', fontWeight: 700, fontSize: 15 }}>
                              {String(p.name || '?').trim().charAt(0).toUpperCase()}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Typography sx={{ fontWeight: 600 }}>{p.name}</Typography>
                                {current && <Chip size="small" color="primary" label="You are here" />}
                              </Stack>
                              <Typography variant="caption" color="text.secondary">
                                {p.address}
                              </Typography>
                            </Box>
                          </Stack>
                        </TableCell>
                        <TableCell align="right">{p.rooms}</TableCell>
                        <TableCell align="right">{p.users}</TableCell>
                        <TableCell sx={{ maxWidth: 340 }}>
                          {p.inherits.length ? (
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              {p.inherits.slice(0, 3).map((s: string) => (
                                <Chip key={s} size="small" variant="outlined" label={sectionName(s)} />
                              ))}
                              {p.inherits.length > 3 && <Chip size="small" variant="outlined" label={`+${p.inherits.length - 3} more`} />}
                            </Stack>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              Own settings
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                            {!current && (
                              <Button size="small" variant="outlined" startIcon={<SwapHorizRounded />} disabled={switching !== null} onClick={() => switchTo(p)}>
                                {switching === p.id ? 'Switching…' : 'Switch to'}
                              </Button>
                            )}
                            <RowActionsMenu
                              subject={p.name}
                              size="small"
                              actions={[
                                { key: 'staff', label: 'Manage staff', icon: <PeopleOutline fontSize="small" />, onClick: () => setRoster(p) },
                                { key: 'defaults', label: 'Group defaults', icon: <TuneRounded fontSize="small" />, hidden: !isOwner, onClick: () => setEditingInherit(p) },
                                {
                                  key: 'archive',
                                  label: 'Archive property',
                                  icon: <Inventory2Outlined fontSize="small" />,
                                  destructive: true,
                                  hidden: !isOwner || properties.length < 2,
                                  disabled: current,
                                  disabledReason: 'Switch to another property first',
                                  onClick: () =>
                                    setConfirm({
                                      title: `Archive ${p.name}?`,
                                      message: `${p.name} is closed: its staff can no longer sign in to it and it is taken off your group bill. Its bookings, guests and accounts are kept on record.`,
                                      confirmLabel: 'Archive',
                                      run: () => void act(() => organizationService.archiveProperty(p.id), `${p.name} archived.`)
                                    })
                                }
                              ]}
                            />
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </SectionCard>
        )}

        {tab === 'roles' && isOwner && (
          <Stack spacing={3}>
            <SectionCard
              icon={ManageAccountsOutlined}
              title="Add a regional manager"
              subtitle="A regional manager runs the properties you give them, sees them together in the Group views, and can appoint their GMs. Billing stays with you."
            >
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ p: 2.5 }}>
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
                    ).then((ok) => ok && setRegional({ person: null, propertyIds: [] }))
                  }
                >
                  Save
                </Button>
              </Stack>
            </SectionCard>
            <SectionCard icon={BadgeOutlined} title="Group roles" subtitle="Owners see every property; regional managers see the ones listed.">
              <TableContainer>
                <Table size="small">
                  <TableHead sx={headSx}>
                    <TableRow>
                      <TableCell>Person</TableCell>
                      <TableCell>Group role</TableCell>
                      <TableCell>Properties</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {members.map((m) => {
                      const name = `${m.user.firstName ?? ''} ${m.user.lastName ?? ''}`.trim() || m.user.email;
                      const removable = m.role !== 'OWNER' || members.filter((x) => x.role === 'OWNER').length > 1;
                      return (
                        <TableRow key={m.id} hover>
                          <TableCell>
                            {name}
                            <Typography variant="caption" display="block" color="text.secondary">
                              {m.user.email}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip size="small" color={m.role === 'OWNER' ? 'primary' : 'default'} variant={m.role === 'OWNER' ? 'filled' : 'outlined'} label={m.role === 'OWNER' ? 'Owner' : 'Regional manager'} />
                          </TableCell>
                          <TableCell>{m.role === 'OWNER' ? 'All' : m.propertyIds.map((id: string) => properties.find((p) => p.id === id)?.name ?? id).join(', ')}</TableCell>
                          <TableCell align="right">
                            {removable && (
                              <Tooltip title="Remove group role">
                                <IconButton
                                  size="small"
                                  aria-label={`Remove the group role of ${name}`}
                                  onClick={() =>
                                    setConfirm({
                                      title: `Remove ${name}'s group role?`,
                                      message: `${name} keeps their account at their home property but loses access to the Group views and the other properties.`,
                                      confirmLabel: 'Remove',
                                      run: () => void act(() => organizationService.removeOrganizationMember(m.user.id), 'Group role removed.')
                                    })
                                  }
                                >
                                  <DeleteOutlineRounded fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </SectionCard>
          </Stack>
        )}

        {tab === 'defaults' && isOwner && (
          <SectionCard
            icon={TuneRounded}
            title="Set group defaults"
            subtitle="Take these settings from one property and make them the group defaults. Properties that follow a section get the change straight away; the others keep their own."
          >
            <Stack spacing={2} sx={{ p: 2.5 }}>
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
                  onClick={() =>
                    setConfirm({
                      title: 'Apply these group defaults?',
                      message: `The chosen sections are copied from ${properties.find((p) => p.id === defaults.from)?.name ?? 'that property'} to every property that follows them.`,
                      confirmLabel: 'Apply',
                      run: () => void act(() => organizationService.setDefaults({ fromHotelId: defaults.from, sections: defaults.sections }), 'Group defaults saved and applied.')
                    })
                  }
                >
                  Save defaults
                </Button>
              </Box>
            </Stack>
          </SectionCard>
        )}

        {tab === 'billing' && isOwner && subscription && (
          <SectionCard icon={ReceiptLongOutlined} title="Billing" subtitle="One subscription for the group, with a line for each property.">
            <TableContainer>
              <Table>
                <TableHead sx={headSx}>
                  <TableRow>
                    <TableCell>Property</TableCell>
                    <TableCell>Plan</TableCell>
                    <TableCell align="right">Per month</TableCell>
                    <TableCell align="right">This {subscription.billingCycle === 'ANNUAL' ? 'year' : 'month'}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {subscription.lines.map((l: any) => (
                    <TableRow key={l.hotelId} hover>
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
          </SectionCard>
        )}

        {adding && <AddPropertyDialog open properties={properties} sections={sections} onClose={() => setAdding(false)} onDone={() => act(async () => undefined, 'Property created. Add its GM from Manage staff.')} />}
        {roster && <MembersDialog property={roster} canAppointAdmin={canAppointAdmin} onClose={() => setRoster(null)} />}
        {editingInherit && (
          <InheritDialog
            property={editingInherit}
            sections={sections}
            onClose={() => setEditingInherit(null)}
            onSave={(inherit: string[]) => {
              const property = editingInherit;
              setEditingInherit(null);
              void act(() => organizationService.updateProperty(property.id, { inherit }), `${property.name} updated.`);
            }}
          />
        )}
        <ConfirmationDialog
          open={Boolean(confirm)}
          title={confirm?.title ?? ''}
          message={confirm?.message ?? ''}
          confirmLabel={confirm?.confirmLabel}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const run = confirm?.run;
            setConfirm(null);
            run?.();
          }}
        />
      </Container>
    </Layout>
  );
};

export default OrganizationPage;
