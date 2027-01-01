import AddOnsDialog, { addOnsOf } from '../../../components/pos/AddOnsDialog';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import BlockIcon from '@mui/icons-material/Block';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PhotoCameraRoundedIcon from '@mui/icons-material/PhotoCameraRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import Layout from '../../../components/Layout';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { usePlanStore } from '../../../store/planStore';
import { useAuthStore } from '../../../store/authStore';
import DataTable from '../../../components/common/DataTable';
import { api } from '../../../services/api';
import { posItemImage } from '../../../utils/posItemImage';
import RowActionsMenu from '../../../components/common/RowActionsMenu';
import { Outlet, PosMenuItem, PosOrder, posService, kitchenStationService } from '../../../services/api';
import { posAdminOpsService, PosTableRecord } from '../../../services/posAdminOps';

const OUTLET_TYPES = [
  { value: 'RESTAURANT', label: 'Restaurant' },
  { value: 'BAR', label: 'Bar' },
  { value: 'ROOM_SERVICE', label: 'Room Service' },
  { value: 'BANQUET', label: 'Banquet' },
  { value: 'CAFE', label: 'Café' },
  { value: 'POOLSIDE', label: 'Poolside' },
  { value: 'SPA', label: 'Spa' },
  { value: 'GYM', label: 'Gym' },
  { value: 'SWIMMING_POOL', label: 'Swimming pool' },
  { value: 'LAUNDRY', label: 'Laundry' },
  { value: 'SALON', label: 'Salon / Barber' }
];

/** The Banquet outlet comes with Events & Banquet and is set up automatically. */
const NEW_OUTLET_TYPES = OUTLET_TYPES.filter((entry) => entry.value !== 'BANQUET');

/**
 * The plan's outlet allowance (Starter 1, Professional 5). Banquet and add-on
 * outlets are not counted. The server refuses the extra outlet either way.
 */
const useOutletAllowance = () => {
  const limits = usePlanStore((state) => state.limits);
  const userId = useAuthStore((state) => state.user?.id);
  const loadPlan = usePlanStore((state) => state.load);
  const outlets = limits?.outlets;
  const atLimit = Boolean(outlets && outlets.limit !== null && outlets.used >= outlets.limit);
  const note = outlets && outlets.limit !== null
    ? atLimit
      ? `Your plan includes ${outlets.limit} outlet${outlets.limit === 1 ? '' : 's'}. Upgrade to create more outlets.`
      : `${outlets.used} of ${outlets.limit} outlet${outlets.limit === 1 ? '' : 's'} on your plan used.`
    : '';
  const refresh = () => (userId ? loadPlan(userId, true) : Promise.resolve());
  return { atLimit, note, refresh };
};

const outletTypeLabel = (value: string) =>
  OUTLET_TYPES.find((entry) => entry.value === value)?.label
  ?? value.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** Pulls the server's message out of an axios error, with a sensible fallback. */
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string; message?: string } } })
    .response?.data?.error
  ?? (err as { response?: { data?: { message?: string } } }).response?.data?.message
  ?? fallback;

const tableStatusColor = (status: PosTableRecord['status']) => {
  if (status === 'AVAILABLE') return 'success';
  if (status === 'OCCUPIED') return 'warning';
  if (status === 'RESERVED') return 'error';
  if (status === 'CLEANING') return 'info';
  return 'default';
};

export const PosOutletsPage = () => {
  const allowance = useOutletAllowance();
  const [rows, setRows] = useState<Outlet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState('RESTAURANT');

  const [editing, setEditing] = useState<Outlet | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('RESTAURANT');
  const [pendingDelete, setPendingDelete] = useState<Outlet | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Admin view: include deactivated outlets so they can be reactivated.
      setRows(await posService.getAllOutlets());
      setError('');
    } catch (err) {
      setError(errorMessage(err, 'Could not load outlets'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }

    setSaving(true);
    try {
      await posService.createOutlet({ name: name.trim(), type });
      void allowance.refresh();
      setToast(`${name.trim()} created`);
      setName('');
      setType('RESTAURANT');
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not create the outlet'));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (outlet: Outlet) => {
    setEditName(outlet.name);
    setEditType(outlet.type);
    setEditing(outlet);
  };

  const saveEdit = async () => {
    if (!editing || !editName.trim()) {
      return;
    }

    setSaving(true);
    try {
      await posService.updateOutlet(editing.id, {
        name: editName.trim(),
        type: editType
      });
      setToast('Outlet updated');
      setEditing(null);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not update the outlet'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (outlet: Outlet) => {
    try {
      await posService.updateOutlet(outlet.id, { isActive: !outlet.isActive });
      void allowance.refresh();
      setToast(outlet.isActive ? `${outlet.name} deactivated` : `${outlet.name} reactivated`);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not change the outlet status'));
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) {
      return;
    }

    try {
      await posService.deleteOutlet(pendingDelete.id);
      setToast(`${pendingDelete.name} deleted`);
      await load();
    } catch (err) {
      // Outlets with orders against them cannot be removed; the server says so.
      setError(errorMessage(err, 'Could not delete the outlet'));
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4, overflowX: 'hidden' }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>POS Outlets</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Outlet configuration for restaurant, bar, room-service and banquet streams.
          Every outlet you add here becomes selectable on order entry, menu setup, and QR codes.
        </Typography>

        {error && (
          <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Paper sx={{ p: 2, mb: 2 }}>
          <Box component="form" onSubmit={create}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Outlet Name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                fullWidth
                required
              />
              <TextField
                select
                label="Outlet Type"
                value={type}
                onChange={(event) => setType(event.target.value)}
                sx={{ minWidth: { md: 200 } }}
                fullWidth
              >
                {NEW_OUTLET_TYPES.map((entry) => (
                  <MenuItem key={entry.value} value={entry.value}>{entry.label}</MenuItem>
                ))}
              </TextField>
              <Button
                type="submit"
                variant="contained"
                disabled={saving || !name.trim() || allowance.atLimit}
                sx={{ minWidth: { md: 160 } }}
              >
                {saving ? 'Saving…' : 'Create Outlet'}
              </Button>
            </Stack>
            {allowance.note && (
              <Typography variant="caption" color={allowance.atLimit ? 'warning.main' : 'text.secondary'} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
                {allowance.atLimit && <LockOutlinedIcon sx={{ fontSize: 14 }} />}
                {allowance.note}
              </Typography>
            )}
          </Box>
        </Paper>

        <DataTable
          rows={rows}
          rowKey={(row) => row.id}
          defaultRowsPerPage={10}
          emptyText={loading ? 'Loading outlets…' : 'No outlets yet. Create your first one above.'}
          columns={[
            { key: 'name', label: 'Name', minWidth: 220 },
            {
              key: 'type',
              label: 'Type',
              minWidth: 160,
              render: (row) => outletTypeLabel(row.type)
            },
            {
              key: 'isActive',
              label: 'Status',
              minWidth: 120,
              render: (row) => (
                <Chip
                  size="small"
                  label={row.isActive ? 'Active' : 'Inactive'}
                  color={row.isActive ? 'success' : 'default'}
                  variant={row.isActive ? 'filled' : 'outlined'}
                />
              )
            },
            {
              key: 'actions',
              label: 'Actions',
              minWidth: 90,
              render: (row) => (
                <RowActionsMenu
                  subject={row.name}
                  actions={[
                    {
                      key: 'edit',
                      label: 'Edit outlet',
                      icon: <EditIcon fontSize="small" />,
                      onClick: () => openEdit(row)
                    },
                    {
                      key: 'reactivate',
                      label: 'Reactivate',
                      icon: <RestartAltIcon fontSize="small" />,
                      hidden: row.isActive,
                      onClick: () => void toggleActive(row)
                    },
                    {
                      key: 'deactivate',
                      label: 'Deactivate',
                      icon: <BlockIcon fontSize="small" />,
                      // The Banquet outlet feeds event catering; it stays on.
                      hidden: !row.isActive || String(row.type).toUpperCase() === 'BANQUET',
                      destructive: true,
                      onClick: () => void toggleActive(row)
                    },
                    {
                      key: 'delete',
                      label: 'Delete permanently',
                      icon: <DeleteOutlineIcon fontSize="small" />,
                      destructive: true,
                      hidden: String(row.type).toUpperCase() === 'BANQUET',
                      onClick: () => setPendingDelete(row)
                    }
                  ]}
                />
              )
            }
          ]}
        />

        <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} fullWidth maxWidth="sm">
          <DialogTitle>Edit outlet</DialogTitle>
          <DialogContent>
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              <TextField
                label="Outlet Name"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                fullWidth
                required
              />
              <TextField
                select
                label="Outlet Type"
                value={editType}
                onChange={(event) => setEditType(event.target.value)}
                fullWidth
              >
                {OUTLET_TYPES.map((entry) => (
                  <MenuItem key={entry.value} value={entry.value}>{entry.label}</MenuItem>
                ))}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              variant="contained"
              onClick={() => void saveEdit()}
              disabled={saving || !editName.trim()}
            >
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)}>
          <DialogTitle>Delete this outlet?</DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              <strong>{pendingDelete?.name}</strong> will be removed along with its menu
              items, tables, and QR codes. This cannot be undone.
            </Typography>
            <Alert severity="info" sx={{ mt: 2 }}>
              To stop taking orders while keeping the outlet's history, deactivate it
              instead of deleting.
            </Alert>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button color="error" variant="contained" onClick={() => void confirmDelete()}>
              Delete outlet
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={Boolean(toast)}
          autoHideDuration={3000}
          onClose={() => setToast('')}
          message={toast}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />
      </Container>
    </Layout>
  );
};

/**
 * The item's picture, and the control that replaces it.
 *
 * Upload is inline rather than behind an edit dialog: a business admin
 * photographing a menu works through the list one item at a time, and making
 * that a three-click round trip per dish is why menus stay imageless.
 */
const MenuItemImageCell = ({
  item,
  onUploaded
}: {
  item: PosMenuItem;
  onUploaded: (updated: { id: string; imageUrl: string | null }) => void;
}) => {
  const [busy, setBusy] = useState(false);
  const inputId = `menu-item-image-${item.id}`;

  const handleFile = async (file: File) => {
    setBusy(true);
    try {
      const form = new FormData();
      form.append('image', file);
      const { data } = await api.post(`/menu-items/${item.id}/image`, form);
      onUploaded(data);
    } catch {
      // The row keeps its current image; the table's own error surface reports
      // failures, and a broken thumbnail here would say less than nothing.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ position: 'relative', width: 48, height: 48 }}>
      <Box
        component="img"
        src={posItemImage(item.imageUrl, item.category)}
        alt=""
        sx={{
          width: 48,
          height: 48,
          borderRadius: 1.5,
          objectFit: 'cover',
          display: 'block',
          opacity: busy ? 0.4 : 1,
          bgcolor: 'action.hover'
        }}
      />
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
          // Cleared so choosing the same file twice still fires a change.
          event.target.value = '';
        }}
      />
      <Tooltip title={item.imageUrl ? 'Replace image' : 'Add an image'}>
        <IconButton
          component="label"
          htmlFor={inputId}
          size="small"
          disabled={busy}
          sx={{
            position: 'absolute',
            right: -8,
            bottom: -8,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            '&:hover': { bgcolor: 'background.paper' }
          }}
        >
          <PhotoCameraRoundedIcon sx={{ fontSize: 14 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
};

interface SetupRecord {
  id: string;
  name: string;
}

type SetupKind = 'outlet' | 'category' | 'station';

interface PendingSetupDelete extends SetupRecord {
  kind: SetupKind;
}

/**
 * What already exists in a setup card, so it is visible without opening a
 * dropdown. Each chip carries a delete control; removal is confirmed in a
 * dialog rather than happening on the click itself.
 */
const SetupChips = ({
  entries,
  emptyText,
  onDelete
}: {
  entries: Array<SetupRecord & { locked?: boolean; lockedReason?: string }>;
  emptyText: string;
  onDelete: (entry: SetupRecord) => void;
}) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 2 }}>
    {entries.length === 0 ? (
      <Typography variant="caption" color="text.secondary">{emptyText}</Typography>
    ) : (
      entries.map((entry) => (
        <Chip
          key={entry.id}
          label={entry.name}
          size="small"
          variant="outlined"
          {...(entry.locked
            ? { title: entry.lockedReason ?? 'Linked to events — cannot be deleted', color: 'primary' as const }
            : { onDelete: () => onDelete(entry), deleteIcon: <CloseRoundedIcon titleAccess={`Delete ${entry.name}`} /> })}
        />
      ))
    )}
  </Box>
);

export const PosMenuManagementPage = () => {
  const allowance = useOutletAllowance();
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [items, setItems] = useState<PosMenuItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [stations, setStations] = useState<string[]>([]);
  const [newOutletName, setNewOutletName] = useState('');
  const [newOutletType, setNewOutletType] = useState('RESTAURANT');

  const [outletId, setOutletId] = useState('');
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [kitchenStation, setKitchenStation] = useState('');
  /**
   * Held as text, not as a number.
   *
   * These were numbers initialised to 0, and the change handler ran the input
   * through Number(). Clearing the field gives an empty string, Number('')
   * is 0, so the zero reappeared the moment you deleted it — you could never
   * empty the box, and every price had to be typed around a leading zero.
   * The value is converted once, on submit.
   */
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');

  const [newCategory, setNewCategory] = useState('');
  const [newStation, setNewStation] = useState('');

  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PosMenuItem | null>(null);
  const [addOnsItem, setAddOnsItem] = useState<PosMenuItem | null>(null);

  /** Records carry the ids the delete calls need; the name lists feed the form. */
  const [categoryRecords, setCategoryRecords] = useState<SetupRecord[]>([]);
  const [stationRecords, setStationRecords] = useState<Array<SetupRecord & { locked?: boolean; lockedReason?: string }>>([]);
  /** Which setup entry the confirm dialog is asking about. */
  const [pendingSetupDelete, setPendingSetupDelete] = useState<PendingSetupDelete | null>(null);
  const [deletingSetup, setDeletingSetup] = useState(false);
  /** Table filter, separate from the outlet the form files new items under. */
  const [filterOutletId, setFilterOutletId] = useState('');

  const load = async () => {
    // Settled, not Promise.all: one failing list (a role without KDS access,
    // say) must not blank the outlets and items that did load.
    const settled = await Promise.allSettled([
      posService.getOutlets(),
      posService.getMenuItems(),
      posService.getMenuCategories(),
      posService.getKitchenStations(),
      posService.getMenuCategoryRecords(),
      kitchenStationService.list()
    ]);
    const valueOf = <T,>(result: PromiseSettledResult<T>, fallback: T): T =>
      result.status === 'fulfilled' ? result.value : fallback;
    const outletRows = valueOf(settled[0], [] as Outlet[]);
    const itemRows = valueOf(settled[1], [] as PosMenuItem[]);
    const categoryRows = valueOf(settled[2], [] as string[]);
    const stationRows = valueOf(settled[3], [] as string[]);
    setCategoryRecords(valueOf(settled[4], [] as SetupRecord[]));
    setStationRecords(
      valueOf(settled[5], [] as Array<{ id: string; name: string; isDefault?: boolean }>).map((row) => ({
        id: row.id,
        name: row.name,
        // Kitchen, Pastry and Grill are the standard stations; only added ones can be removed.
        locked: Boolean(row.isDefault),
        lockedReason: 'A standard station — always available, cannot be removed'
      }))
    );
    if (settled[0].status === 'rejected' || settled[1].status === 'rejected') {
      setError('Some menu data could not be loaded. Refresh to try again.');
    }

    setOutlets(outletRows);
    setItems(itemRows);

    const dedupedCategories = Array.from(
      new Set(
        [...categoryRows, ...itemRows.map((item) => item.category || '')]
          .map((entry) => entry.trim())
          .filter(Boolean)
      )
    );
    const dedupedStations = Array.from(
      new Set(
        [...stationRows, ...itemRows.map((item) => item.kitchenStation || '')]
          .map((entry) => entry.trim())
          .filter(Boolean)
      )
    );

    setCategories(dedupedCategories);
    setStations(dedupedStations);

    if (!outletId && outletRows[0]) {
      setOutletId(outletRows[0].id);
    }
    if (!category && dedupedCategories[0]) {
      setCategory(dedupedCategories[0]);
    }
    if (!kitchenStation && dedupedStations[0]) {
      setKitchenStation(dedupedStations[0]);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!outletId || !name.trim() || !sku.trim()) {
      return;
    }

    setSaving(true);
    try {
      await posService.createMenuItem({
        outletId,
        sku: sku.trim(),
        name: name.trim(),
        category,
        kitchenStation,
        // Converted here, once: an empty box means nothing was entered, which
        // is zero, rather than a number the form had to keep re-asserting.
        price: Number(price) || 0,
        cost: Number(cost) || 0,
        isActive: true,
        isAvailable: true
      });

      setToast(`${name.trim()} added to the menu`);
      setSku('');
      setName('');
      setPrice('');
      setCost('');
      await load();
    } catch (err) {
      // A duplicate SKU is the common case here and the server names it.
      setError(errorMessage(err, 'Could not add the menu item'));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Outlets can now be added where they are needed.
   *
   * The item form said "Create an outlet first", but the Outlets page was not
   * in the business admin menu, so there was no way to act on it from here —
   * while categories and stations, which depend on outlets far less, each had
   * their own inline Add.
   */
  const addOutlet = async () => {
    const outletName = newOutletName.trim();
    if (!outletName) {
      return;
    }
    try {
      const created = await posService.createOutlet({ name: outletName, type: newOutletType });
      void allowance.refresh();
      setToast(`Outlet "${outletName}" added`);
      setNewOutletName('');
      setNewOutletType('RESTAURANT');
      await load();
      // Select it straight away: adding an outlet is almost always the step
      // just before adding its first item.
      const createdId = (created as { id?: string } | undefined)?.id;
      if (createdId) setOutletId(createdId);
    } catch (err) {
      setError(errorMessage(err, 'Could not add the outlet'));
    }
  };

  const addCategory = async () => {
    if (!newCategory.trim()) {
      return;
    }
    try {
      await posService.createMenuCategory(newCategory.trim());
      setToast(`Category "${newCategory.trim()}" added`);
      setNewCategory('');
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not add the category'));
    }
  };

  /**
   * Persists the station rather than holding it in component state.
   *
   * Stations used to live only in this component (and localStorage elsewhere),
   * so a newly added one vanished on reload unless a menu item happened to be
   * saved against it, and other terminals never saw it at all.
   */
  const addStation = async () => {
    const name = newStation.trim();
    if (!name) {
      return;
    }

    try {
      await kitchenStationService.create(name);
      setToast(`Station "${name}" added`);
      setNewStation('');
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not add the station'));
    }
  };

  const SETUP_LABELS: Record<SetupKind, string> = {
    outlet: 'outlet',
    category: 'category',
    station: 'kitchen station'
  };

  const confirmSetupDelete = async () => {
    if (!pendingSetupDelete) {
      return;
    }
    const { kind, id, name } = pendingSetupDelete;
    setDeletingSetup(true);
    try {
      if (kind === 'outlet') {
        await posService.deleteOutlet(id);
      } else if (kind === 'category') {
        await posService.deleteMenuCategory(id);
      } else {
        await kitchenStationService.remove(id);
      }
      setPendingSetupDelete(null);
      setToast(`${name} removed`);
      if (kind === 'outlet') {
        if (outletId === id) {
          setOutletId('');
        }
        if (filterOutletId === id) {
          setFilterOutletId('');
        }
      }
      await load();
    } catch (err) {
      // The server refuses a delete that is still in use and says what is using
      // it; that message is worth more than a generic failure.
      setError(errorMessage(err, `Could not delete the ${SETUP_LABELS[kind]}`));
      setPendingSetupDelete(null);
    } finally {
      setDeletingSetup(false);
    }
  };

  const outletNameById = useMemo(() => {
    const map = new Map<string, string>();
    outlets.forEach((outlet) => map.set(outlet.id, outlet.name));
    return map;
  }, [outlets]);

  /*
    Every outlet's items by default. The table used to follow the item form's
    outlet, so choosing where to file a new item silently hid the rest of the
    menu; the filter below is now the only thing that narrows the table.
  */
  const visibleItems = useMemo(() => {
    if (!filterOutletId) {
      return items;
    }
    return items.filter((item) => item.outletId === filterOutletId);
  }, [items, filterOutletId]);

  const toggleAvailability = async (itemId: string, current: boolean) => {
    try {
      await posService.toggleMenuItemAvailability(itemId, !current);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not change availability'));
    }
  };

  const toggleActive = async (itemId: string, current: boolean) => {
    try {
      await posService.updateMenuItem(itemId, { isActive: !current });
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not change the item status'));
    }
  };

  const removeItem = async () => {
    if (!pendingDelete) {
      return;
    }
    try {
      await posService.deleteMenuItem(pendingDelete.id);
      setToast(`${pendingDelete.name} removed from the menu`);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Could not delete the menu item'));
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4, overflowX: 'hidden' }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Menu Management</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Configure menu items, categories, and kitchen stations for POS operations.
        </Typography>

        {error && (
          <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/*
          Setup first, in one row: the outlets, categories and stations an item
          is filed under. Stacked in a narrow side column they squeezed the item
          form into two-thirds of the page; side by side they share the width
          evenly and the form below gets the full width.
        */}
        <Grid container spacing={2} sx={{ mb: 2 }} alignItems="stretch">
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Outlets</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2, minHeight: { md: 60 } }}>
                Where you sell — restaurant, bar, pool bar. Each outlet has its own menu and sales.
              </Typography>
              <Stack direction="row" spacing={1}>
                <TextField size="small" label="New Outlet" value={newOutletName} onChange={(event) => setNewOutletName(event.target.value)} fullWidth />
                <Button variant="outlined" disabled={allowance.atLimit} onClick={() => void addOutlet()}>Add</Button>
              </Stack>
              {allowance.note && (
                <Typography variant="caption" color={allowance.atLimit ? 'warning.main' : 'text.secondary'} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.75 }}>
                  {allowance.atLimit && <LockOutlinedIcon sx={{ fontSize: 14 }} />}
                  {allowance.note}
                </Typography>
              )}
              <TextField select size="small" label="Type" value={newOutletType} onChange={(event) => setNewOutletType(event.target.value)} fullWidth sx={{ mt: 1.5 }}>
                {NEW_OUTLET_TYPES.map((entry) => (
                  <MenuItem key={entry.value} value={entry.value}>{entry.label}</MenuItem>
                ))}
              </TextField>
              <SetupChips
                entries={outlets.map((outlet) => ({ id: outlet.id, name: outlet.name, locked: String(outlet.type).toUpperCase() === 'BANQUET' }))}
                emptyText="No outlets yet"
                onDelete={(entry) => setPendingSetupDelete({ ...entry, kind: 'outlet' })}
              />
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Categories</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2, minHeight: { md: 60 } }}>
                How items are grouped on the POS and guest menu — mains, drinks, desserts.
              </Typography>
              <Stack direction="row" spacing={1}>
                <TextField size="small" label="New Category" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} fullWidth />
                <Button variant="outlined" onClick={() => void addCategory()}>Add</Button>
              </Stack>
              <SetupChips
                entries={categoryRecords}
                emptyText="No categories yet"
                onDelete={(entry) => setPendingSetupDelete({ ...entry, kind: 'category' })}
              />
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Kitchen Stations</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2, minHeight: { md: 60 } }}>
                Where it is prepared — grill, pastry, bar counter. Orders go to that station's kitchen screen.
              </Typography>
              <Stack direction="row" spacing={1}>
                <TextField size="small" label="New Station" value={newStation} onChange={(event) => setNewStation(event.target.value)} fullWidth />
                <Button variant="outlined" onClick={() => void addStation()}>Add</Button>
              </Stack>
              <SetupChips
                entries={stationRecords}
                emptyText="No stations yet"
                onDelete={(entry) => setPendingSetupDelete({ ...entry, kind: 'station' })}
              />
            </Paper>
          </Grid>
        </Grid>

        <Paper sx={{ p: 3, mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Create Menu Item</Typography>
          <Box component="form" onSubmit={createItem}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} lg={3}>
                <TextField
                  select
                  label="Outlet"
                  value={outletId}
                  onChange={(event) => setOutletId(event.target.value)}
                  fullWidth
                  error={outlets.length === 0}
                  helperText={outlets.length === 0 ? 'Add an outlet above first' : undefined}
                >
                  {outlets.map((outlet) => (
                    <MenuItem key={outlet.id} value={outlet.id}>{outlet.name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} lg={3}>
                <TextField select label="Category" value={category} onChange={(event) => setCategory(event.target.value)} fullWidth>
                  {categories.map((entry) => (
                    <MenuItem key={entry} value={entry}>{entry}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} lg={3}>
                <TextField select label="Kitchen Station" value={kitchenStation} onChange={(event) => setKitchenStation(event.target.value)} fullWidth>
                  {stations.map((entry) => (
                    <MenuItem key={entry} value={entry}>{entry}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} lg={3}>
                <TextField label="SKU" value={sku} onChange={(event) => setSku(event.target.value)} required fullWidth />
              </Grid>

              <Grid item xs={12} lg={6}>
                <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required fullWidth />
              </Grid>
              <Grid item xs={6} sm={4} lg={2}>
                <TextField
                  label="Price"
                  type="number"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="0"
                  inputProps={{ min: 0, step: '0.01', inputMode: 'decimal' }}
                  fullWidth
                />
              </Grid>
              <Grid item xs={6} sm={4} lg={2}>
                <TextField
                  label="Cost"
                  type="number"
                  value={cost}
                  onChange={(event) => setCost(event.target.value)}
                  placeholder="0"
                  inputProps={{ min: 0, step: '0.01', inputMode: 'decimal' }}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={4} lg={2}>
                <Button
                  type="submit"
                  variant="contained"
                  fullWidth
                  disabled={saving || outlets.length === 0}
                  sx={{ height: '56px', whiteSpace: 'nowrap', px: 1.5 }}
                >
                  {saving ? 'Adding…' : 'Add Item'}
                </Button>
              </Grid>
              {/*
                The explanation for Cost lives on its own full-width line. As the
                field's helper text it wrapped inside a narrow column, making that
                one field taller than its neighbours and breaking the row.
              */}
              <Grid item xs={12} sx={{ pt: '8px !important' }}>
                <Typography variant="caption" color="text.secondary">
                  Cost is what the item costs you to make or buy. It is used for margin reporting and never shown to guests.
                </Typography>
              </Grid>
            </Grid>
          </Box>
        </Paper>

        <Paper sx={{ p: 2, mb: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <TextField
              select
              size="small"
              label="Filter by outlet"
              value={filterOutletId}
              onChange={(event) => setFilterOutletId(event.target.value)}
              sx={{ minWidth: 240 }}
            >
              <MenuItem value="">All outlets</MenuItem>
              {outlets.map((outlet) => (
                <MenuItem key={outlet.id} value={outlet.id}>{outlet.name}</MenuItem>
              ))}
            </TextField>
            <Typography variant="body2" color="text.secondary">
              {filterOutletId
                ? `${visibleItems.length} item(s) in ${outletNameById.get(filterOutletId) || 'this outlet'}`
                : `${items.length} item(s) across ${outlets.length} outlet(s)`}
            </Typography>
          </Stack>
        </Paper>

        <DataTable
          rows={visibleItems}
          rowKey={(item) => item.id}
          defaultRowsPerPage={10}
          emptyText={filterOutletId ? 'No menu items in this outlet.' : 'No menu items yet.'}
          columns={[
            {
              /*
                Every item shows a picture: the uploaded photograph if there is
                one, otherwise a drawn plate or glass chosen from the category.
                The same image appears on the guest QR menu, so this column is
                where a business admin sees what their guests will see.
              */
              key: 'image',
              label: '',
              minWidth: 64,
              render: (item) => (
                <MenuItemImageCell
                  item={item}
                  onUploaded={(updated) =>
                    setItems((current) =>
                      current.map((row) =>
                        row.id === updated.id
                          ? { ...row, imageUrl: updated.imageUrl ?? undefined }
                          : row
                      )
                    )
                  }
                />
              )
            },
            { key: 'sku', label: 'SKU', minWidth: 120 },
            { key: 'name', label: 'Name', minWidth: 180 },
            {
              key: 'outletId',
              label: 'Outlet',
              minWidth: 150,
              render: (item) => outletNameById.get(item.outletId) || '—'
            },
            { key: 'category', label: 'Category', minWidth: 140 },
            { key: 'kitchenStation', label: 'Station', minWidth: 130 },
            {
              key: 'price',
              label: 'Price',
              minWidth: 130,
              render: (item) => {
                const extras = addOnsOf(item.modifiers);
                const prices = extras.map((a) => a.price);
                return (
                  <Box>
                    <Typography variant="body2">₦{item.price.toLocaleString()}</Typography>
                    {extras.length > 0 && (
                      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'none' }}>
                        {extras.length} add-on{extras.length === 1 ? '' : 's'}: +₦{Math.min(...prices).toLocaleString()}
                        {Math.max(...prices) !== Math.min(...prices) ? ` to +₦${Math.max(...prices).toLocaleString()}` : ''}
                      </Typography>
                    )}
                  </Box>
                );
              }
            },
            {
              key: 'status',
              label: 'Status',
              minWidth: 220,
              render: (item) => (
                <Stack direction="row" spacing={1}>
                  <Chip size="small" label={item.isActive ? 'Active' : 'Inactive'} color={item.isActive ? 'success' : 'default'} />
                  <Chip size="small" label={item.isAvailable ? 'Available' : 'Unavailable'} color={item.isAvailable ? 'info' : 'warning'} />
                </Stack>
              )
            },
            {
              key: 'action',
              label: 'Actions',
              minWidth: 90,
              render: (item) => (
                <RowActionsMenu
                  subject={item.name}
                  actions={[
                    {
                      key: 'addons',
                      label: `Add-ons${Array.isArray(item.modifiers) && item.modifiers.length ? ` (${item.modifiers.length})` : ''}`,
                      onClick: () => setAddOnsItem(item)
                    },
                    {
                      key: 'availability',
                      label: item.isAvailable ? 'Mark unavailable' : 'Mark available',
                      onClick: () => void toggleAvailability(item.id, item.isAvailable)
                    },
                    {
                      key: 'active',
                      label: item.isActive ? 'Disable item' : 'Enable item',
                      onClick: () => void toggleActive(item.id, item.isActive)
                    },
                    {
                      key: 'delete',
                      label: 'Delete item',
                      icon: <DeleteOutlineIcon fontSize="small" />,
                      destructive: true,
                      onClick: () => setPendingDelete(item)
                    }
                  ]}
                />
              )
            }
          ]}
        />

        <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)}>
          <DialogTitle>Delete this menu item?</DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              <strong>{pendingDelete?.name}</strong> ({pendingDelete?.sku}) will be removed
              from the menu permanently.
            </Typography>
            <Alert severity="info" sx={{ mt: 2 }}>
              To take it off the menu temporarily — out of stock, seasonal — mark it
              unavailable instead. That keeps its sales history intact.
            </Alert>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button color="error" variant="contained" onClick={() => void removeItem()}>
              Delete item
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog
          open={Boolean(pendingSetupDelete)}
          onClose={() => (deletingSetup ? undefined : setPendingSetupDelete(null))}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle>
            Delete this {pendingSetupDelete ? SETUP_LABELS[pendingSetupDelete.kind] : 'entry'}?
          </DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              <strong>{pendingSetupDelete?.name}</strong> will be removed.
            </Typography>
            <Alert severity="info" sx={{ mt: 2 }}>
              {pendingSetupDelete?.kind === 'outlet' &&
                'An outlet that still has menu items or past orders cannot be deleted.'}
              {pendingSetupDelete?.kind === 'category' &&
                'A category that still has menu items filed under it cannot be deleted.'}
              {pendingSetupDelete?.kind === 'station' &&
                'The station is retired rather than erased, so orders already routed to it stay readable.'}
            </Alert>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button disabled={deletingSetup} onClick={() => setPendingSetupDelete(null)}>Cancel</Button>
            <Button
              color="error"
              variant="contained"
              disabled={deletingSetup}
              onClick={() => void confirmSetupDelete()}
            >
              {deletingSetup ? 'Deleting…' : 'Delete'}
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={Boolean(toast)}
          autoHideDuration={3000}
          onClose={() => setToast('')}
          message={toast}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />
        <AddOnsDialog
          item={addOnsItem}
          onClose={() => setAddOnsItem(null)}
          onSaved={() => {
            setAddOnsItem(null);
            setToast('Add-ons saved');
            void load();
          }}
        />
      </Container>
    </Layout>
  );
};

export const PosTableManagementPage = () => {
  const [tables, setTables] = useState<PosTableRecord[]>(posAdminOpsService.listTables());
  const [orders, setOrders] = useState<PosOrder[]>([]);

  const load = async () => {
    setTables(posAdminOpsService.listTables());
    setOrders(await posService.getOrders());
  };

  useEffect(() => {
    void load();
  }, []);

  const setStatus = (tableId: string, status: PosTableRecord['status']) => {
    posAdminOpsService.updateTableStatus(tableId, status);
    void load();
  };

  const ordersByTable = useMemo(() => {
    return orders.reduce<Record<string, number>>((acc, order) => {
      const key = order.tableNumber || '';
      if (!key) {
        return acc;
      }
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }, [orders]);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4, overflowX: 'hidden' }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Table Management</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Visual table status board for dine-in operations.
        </Typography>

        <Grid container spacing={2}>
          {tables.map((table) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={table.id}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{table.tableNumber}</Typography>
                <Typography variant="body2" color="text.secondary">{table.floor} • {table.seats} seats</Typography>
                <Chip sx={{ mt: 1.2 }} label={table.status} color={tableStatusColor(table.status) as 'default'} />
                <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                  Active Orders: {ordersByTable[table.tableNumber] || 0}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1.2 }} flexWrap="wrap" useFlexGap>
                  <Button size="small" onClick={() => setStatus(table.id, 'AVAILABLE')}>Available</Button>
                  <Button size="small" onClick={() => setStatus(table.id, 'OCCUPIED')}>Occupied</Button>
                  <Button size="small" onClick={() => setStatus(table.id, 'RESERVED')}>Reserved</Button>
                  <Button size="small" onClick={() => setStatus(table.id, 'CLEANING')}>Cleaning</Button>
                </Stack>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Layout>
  );
};
