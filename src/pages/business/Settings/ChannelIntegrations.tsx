import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import SyncRounded from '@mui/icons-material/SyncRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import AutorenewRounded from '@mui/icons-material/AutorenewRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { format, formatDistanceToNow, parseISO, differenceInCalendarDays } from 'date-fns';
import { useSnackbar } from 'notistack';
import Layout from '../../../components/Layout';
import LogoLoader from '../../../components/LogoLoader';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import RowActionsMenu from '../../../components/common/RowActionsMenu';
import { getApiErrorMessage } from '../../../utils/apiError';
import {
  CalendarSource,
  ChannelBlock,
  ChannelCalendar,
  ChannelOverview,
  channelCalendars,
  ImportResult,
  SOURCE_HELP,
  useChannelPermissions
} from '../../../services/channelCalendars';
import { SettingsTabs } from './SettingsTabs';

/**
 * Settings → Channel integrations.
 *
 * Two-way iCal per room: HotelOpX publishes a calendar address for each room
 * (paste it into the channel), and reads the channel's address back (paste it
 * here) every few minutes, holding those dates so the desk cannot sell them
 * twice. Anything that overlaps is reported, never cancelled.
 */

const ago = (value: string | null) =>
  value ? formatDistanceToNow(new Date(value), { addSuffix: true }) : 'never';
const day = (ymd: string) => format(parseISO(ymd), 'EEE d MMM yyyy');
const nights = (block: ChannelBlock) =>
  differenceInCalendarDays(parseISO(block.endDate), parseISO(block.startDate));

const importSummary = (result: ImportResult | null) => {
  if (!result) return null;
  if (!result.ok)
    return {
      variant: 'error' as const,
      text: result.error || 'Could not read the channel calendar.'
    };
  const parts = [`${result.added} new`, `${result.changed} changed`, `${result.removed} removed`];
  if (result.conflicts)
    parts.push(`${result.conflicts} possible double booking${result.conflicts === 1 ? '' : 's'}`);
  return {
    variant: result.conflicts ? ('warning' as const) : ('success' as const),
    text: `Calendar read: ${parts.join(', ')}.`
  };
};

const SyncStatus = ({ calendar }: { calendar: ChannelCalendar }) => {
  if (!calendar.isActive) return <Chip size="small" label="Paused" variant="outlined" />;
  if (!calendar.importConfigured) {
    return (
      <Tooltip
        describeChild
        title="HotelOpX publishes this room's dates, but is not reading the channel's calendar back."
      >
        <Chip size="small" label="Export only" variant="outlined" color="warning" />
      </Tooltip>
    );
  }
  if (calendar.lastImportError) {
    return (
      <Tooltip
        describeChild
        title={`${calendar.lastImportError} Last good read ${ago(calendar.lastImportOkAt)}.`}
      >
        <Chip
          size="small"
          label={calendar.importFailures >= 3 ? 'Failing' : 'Last read failed'}
          color="error"
        />
      </Tooltip>
    );
  }
  return (
    <Tooltip
      describeChild
      title={`Read from ${calendar.importHost ?? 'the channel'} ${ago(calendar.lastImportOkAt)}.`}
    >
      <Chip
        size="small"
        label={
          calendar.lastImportOkAt
            ? `Synced ${ago(calendar.lastImportOkAt)}`
            : 'Waiting for first read'
        }
        color={calendar.lastImportOkAt ? 'success' : 'default'}
      />
    </Tooltip>
  );
};

const BlockState = ({ block }: { block: ChannelBlock }) => {
  if (block.convertedBookingNumber)
    return (
      <Chip size="small" color="success" label={`Booked as ${block.convertedBookingNumber}`} />
    );
  if (block.status === 'REMOVED')
    return <Chip size="small" variant="outlined" label="Removed by channel" />;
  if (block.dismissedAt) {
    return (
      <Tooltip describeChild title={block.dismissReason || 'Released by a manager'}>
        <Chip size="small" variant="outlined" color="warning" label="Released" />
      </Tooltip>
    );
  }
  if (block.matchesExisting) {
    return (
      <Tooltip
        describeChild
        title="The same dates as a booking already in HotelOpX, most likely that booking coming back from the channel."
      >
        <Chip size="small" variant="outlined" label="Matches a booking" />
      </Tooltip>
    );
  }
  return <Chip size="small" color="info" label="Holds the room" />;
};

// ─── Dialogs ────────────────────────────────────────────────────────────────

const CalendarDialog = ({
  open,
  overview,
  editing,
  onClose,
  onSaved
}: {
  open: boolean;
  overview: ChannelOverview;
  editing: ChannelCalendar | null;
  onClose: () => void;
  onSaved: (calendar: ChannelCalendar | undefined, result: ImportResult | null) => void;
}) => {
  const [roomId, setRoomId] = useState('');
  const [source, setSource] = useState<CalendarSource>('AIRBNB');
  const [label, setLabel] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [removeImport, setRemoveImport] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setRoomId(editing?.roomId ?? '');
    setSource(editing?.source ?? 'AIRBNB');
    setLabel(editing?.label ?? '');
    setImportUrl('');
    setRemoveImport(false);
    setIsActive(editing?.isActive ?? true);
    setError('');
  }, [open, editing]);

  const taken = useMemo(
    () => new Set(overview.calendars.map((c) => `${c.roomId}:${c.source}`)),
    [overview.calendars]
  );

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      if (editing) {
        const body: { label: string | null; isActive: boolean; importUrl?: string | null } = {
          label: label.trim() || null,
          isActive
        };
        if (removeImport) body.importUrl = null;
        else if (importUrl.trim()) body.importUrl = importUrl.trim();
        const data = await channelCalendars.update(editing.id, body);
        onSaved(data.calendar, data.import);
      } else {
        const data = await channelCalendars.create({
          roomId,
          source,
          label: label.trim() || null,
          importUrl: importUrl.trim() || null
        });
        onSaved(data.calendar, data.import);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the channel link.'));
    } finally {
      setSaving(false);
    }
  };

  const duplicate = !editing && roomId && taken.has(`${roomId}:${source}`);

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {editing
          ? `Room ${editing.room.roomNumber} · ${editing.sourceName}`
          : 'Link a room to a channel'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {!editing && (
            <>
              <TextField
                select
                label="Room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                required
              >
                {overview.rooms.map((room) => (
                  <MenuItem key={room.id} value={room.id}>
                    Room {room.roomNumber} · {room.roomTypeName ?? room.roomType}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Channel"
                value={source}
                onChange={(e) => setSource(e.target.value as CalendarSource)}
              >
                {overview.sources.map((s) => (
                  <MenuItem key={s.code} value={s.code}>
                    {s.name}
                  </MenuItem>
                ))}
              </TextField>
              <Alert
                severity={source === 'EXPEDIA' || source === 'BOOKING_COM' ? 'warning' : 'info'}
              >
                {SOURCE_HELP[source]}
              </Alert>
              {duplicate && (
                <Alert severity="error">
                  This room is already linked to that channel. Edit the existing link instead.
                </Alert>
              )}
            </>
          )}
          <TextField
            label="Name (optional)"
            placeholder="e.g. Airbnb – Sea view studio"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            inputProps={{ maxLength: 60 }}
          />
          <TextField
            label={
              editing?.importConfigured
                ? 'Replace the channel calendar address'
                : "The channel's calendar address (iCal)"
            }
            placeholder="https://…/calendar.ics"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            disabled={removeImport}
            helperText={
              editing?.importConfigured
                ? `Reading from ${editing.importHost}. Leave empty to keep it.`
                : 'Copy the export address from the channel. Leave empty to only publish HotelOpX dates for now.'
            }
            inputProps={{ maxLength: 2000, spellCheck: false, autoComplete: 'off' }}
          />
          {editing?.importConfigured && (
            <FormControlLabel
              control={
                <Switch
                  checked={removeImport}
                  onChange={(e) => setRemoveImport(e.target.checked)}
                />
              }
              label="Stop reading this channel (its blocked dates are released)"
            />
          )}
          {editing && (
            <FormControlLabel
              control={
                <Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              }
              label="Link is active"
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={save}
          disabled={saving || (!editing && (!roomId || Boolean(duplicate)))}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const ConvertDialog = ({
  block,
  onClose,
  onDone
}: {
  block: ChannelBlock | null;
  onClose: () => void;
  onDone: (bookingNumber: string) => void;
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [adults, setAdults] = useState('1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!block) return;
    setFirstName('');
    setLastName('');
    setPhone('');
    setEmail('');
    setAmount('');
    setAdults('1');
    setError('');
  }, [block]);

  const save = async () => {
    if (!block) return;
    setSaving(true);
    setError('');
    try {
      const data = await channelCalendars.convert(block.id, {
        guest: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim() || null,
          email: email.trim() || null
        },
        totalAmount: amount ? Number(amount) : null,
        adults: Number(adults) || 1
      });
      onDone(data.bookingNumber);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not create the booking.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(block)} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Book the channel’s guest</DialogTitle>
      <DialogContent>
        {block && (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info">
              Room {block.roomNumber}, {day(block.startDate)} to {day(block.endDate)} (
              {nights(block)} night{nights(block) === 1 ? '' : 's'}) from {block.sourceName}. iCal
              does not carry the guest’s details or the price: copy them from the channel’s
              reservation.
            </Alert>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                fullWidth
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                fullWidth
              />
              <TextField
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                fullWidth
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Total amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputProps={{ min: 0 }}
                fullWidth
                helperText="As sold on the channel"
              />
              <TextField
                label="Adults"
                type="number"
                value={adults}
                onChange={(e) => setAdults(e.target.value)}
                inputProps={{ min: 1, max: 20 }}
                fullWidth
              />
            </Stack>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={save}
          disabled={saving || !firstName.trim() || !lastName.trim()}
        >
          {saving ? 'Booking…' : 'Create booking'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ─── Page ───────────────────────────────────────────────────────────────────

/** Stand-in for the overview, which only channel viewers may load. */
const DESK_OVERVIEW: ChannelOverview = {
  importEveryMinutes: 10,
  sources: [],
  rooms: [],
  unmatchedRoomTypes: [],
  calendars: [],
  conflicts: []
};

type Pending = { title: string; message: string; confirmLabel: string; run: () => Promise<void> };

export default function ChannelIntegrationsPage() {
  const { enqueueSnackbar } = useSnackbar();
  const perms = useChannelPermissions();
  const [overview, setOverview] = useState<ChannelOverview | null>(null);
  const [blocks, setBlocks] = useState<ChannelBlock[]>([]);
  const [showAllBlocks, setShowAllBlocks] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; editing: ChannelCalendar | null }>({
    open: false,
    editing: null
  });
  const [converting, setConverting] = useState<ChannelBlock | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      // The desk (check-in rights only) sees the channel dates, not the links.
      const [data, list] = await Promise.all([
        perms.view ? channelCalendars.overview() : Promise.resolve(DESK_OVERVIEW),
        channelCalendars.blocks({ scope: showAllBlocks ? 'all' : 'current' })
      ]);
      setOverview(data);
      setBlocks(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load channel integrations.'));
    } finally {
      setLoading(false);
    }
  }, [showAllBlocks, perms.view]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (key: string, run: () => Promise<void>) => {
    setBusy(key);
    try {
      await run();
      await load();
    } catch (err) {
      enqueueSnackbar(getApiErrorMessage(err, 'That did not work. Try again.'), {
        variant: 'error'
      });
    } finally {
      setBusy(null);
    }
  };

  const reportImport = (result: ImportResult | null) => {
    const summary = importSummary(result);
    if (summary) enqueueSnackbar(summary.text, { variant: summary.variant });
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      enqueueSnackbar(
        'Calendar address copied. Paste it into the channel\u2019s import calendar.',
        { variant: 'success' }
      );
    } catch {
      enqueueSnackbar('Could not copy. Select the address and copy it by hand.', {
        variant: 'warning'
      });
    }
  };

  const calendarsByRoom = useMemo(() => {
    const map = new Map<string, ChannelCalendar[]>();
    for (const calendar of overview?.calendars ?? [])
      map.set(calendar.roomId, [...(map.get(calendar.roomId) ?? []), calendar]);
    return map;
  }, [overview]);

  const linkedRooms = (overview?.rooms ?? []).filter((room) => calendarsByRoom.has(room.id));
  const failing = (overview?.calendars ?? []).filter(
    (c) => c.isActive && c.importConfigured && c.lastImportError
  );

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 }, overflowX: 'hidden' }}>
        <SettingsTabs />
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          mb={2}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {perms.view ? 'Channel integrations' : 'Channel stays'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 760, mt: 0.5 }}>
              {perms.view
                ? 'Keep Airbnb, Booking.com, Vrbo and other channels in step with HotelOpX by calendar sync (iCal). Dates booked here close on the channel; dates sold there are held here so the desk cannot sell them twice.'
                : 'Stays sold on Airbnb, Booking.com and other channels. Those rooms cannot be booked here for those nights. When the guest arrives, book them in with the details from the channel reservation.'}
            </Typography>
          </Box>
          {perms.manage && (
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<SyncRounded />}
                disabled={
                  busy !== null ||
                  !overview?.calendars.some((c) => c.importConfigured && c.isActive)
                }
                onClick={() =>
                  act('sync-all', async () => {
                    const totals = await channelCalendars.syncAll();
                    const note = totals.notReached
                      ? ` ${totals.notReached} will be read on the next scheduled run.`
                      : '';
                    enqueueSnackbar(
                      `Read ${totals.ok} of ${totals.calendars} calendar${totals.calendars === 1 ? '' : 's'}${totals.failed ? `, ${totals.failed} failed` : ''}${
                        totals.conflicts
                          ? `, ${totals.conflicts} possible double booking${totals.conflicts === 1 ? '' : 's'}`
                          : ''
                      }.${note}`,
                      { variant: totals.failed || totals.conflicts ? 'warning' : 'success' }
                    );
                  })
                }
              >
                {busy === 'sync-all' ? 'Syncing…' : 'Sync all now'}
              </Button>
              <Button
                variant="contained"
                startIcon={<AddRounded />}
                disabled={!overview?.rooms.length}
                onClick={() => setDialog({ open: true, editing: null })}
              >
                Link a room
              </Button>
            </Stack>
          )}
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading || !overview ? (
          !error && <LogoLoader inline minHeight={200} />
        ) : (
          <Stack spacing={3}>
            {perms.view && (
              <Alert severity="info">
                <AlertTitle>How calendar sync works</AlertTitle>
                HotelOpX reads each channel calendar every {overview.importEveryMinutes} minutes;
                channels read HotelOpX on their own schedule, often every one to three hours. In
                that gap the same night can still be sold twice, so HotelOpX reports any overlap
                below for you to settle. It never cancels a booking by itself. iCal carries dates
                only: no guest names, prices or rates.
              </Alert>
            )}

            {failing.length > 0 && (
              <Alert severity="error">
                {failing.length} channel calendar{failing.length === 1 ? ' is' : 's are'} not being
                read:{' '}
                {failing
                  .map((c) => `Room ${c.room.roomNumber} (${c.label || c.sourceName})`)
                  .join(', ')}
                . Dates sold there are not held here until it reads again.
              </Alert>
            )}

            {overview.unmatchedRoomTypes.length > 0 && perms.manage && (
              <Alert severity="warning">
                Some rooms use a room type that is not set up under Rooms → Room Types:{' '}
                {overview.unmatchedRoomTypes.join(', ')}. Room-level calendar sync works regardless,
                but reservations from a channel manager are matched by room type.
              </Alert>
            )}

            {/* Possible double bookings */}
            {perms.view && (
              <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Possible double bookings{' '}
                  {overview.conflicts.length > 0 && (
                    <Chip
                      size="small"
                      color="error"
                      label={overview.conflicts.length}
                      sx={{ ml: 1 }}
                    />
                  )}
                </Typography>
                {overview.conflicts.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    None open.
                  </Typography>
                ) : (
                  <Stack spacing={1}>
                    {overview.conflicts.map((conflict) => (
                      <Alert
                        key={conflict.id}
                        severity="warning"
                        action={
                          perms.manage && (
                            <Button
                              color="inherit"
                              size="small"
                              disabled={busy !== null}
                              onClick={() =>
                                setPending({
                                  title: 'Mark as handled?',
                                  message:
                                    'Do this once the guest has been moved or one of the bookings cancelled on the channel. Nothing is changed in HotelOpX by marking it handled.',
                                  confirmLabel: 'Mark handled',
                                  run: () =>
                                    act(`resolve-${conflict.id}`, () =>
                                      channelCalendars.resolve(conflict.id)
                                    )
                                })
                              }
                            >
                              Handled
                            </Button>
                          )
                        }
                      >
                        {conflict.message}
                        <Typography variant="caption" display="block" color="text.secondary">
                          Found {ago(conflict.detectedAt)}
                        </Typography>
                      </Alert>
                    ))}
                  </Stack>
                )}
              </Paper>
            )}

            {/* Linked rooms */}
            {perms.view && (
              <Paper variant="outlined" sx={{ borderRadius: '12px' }}>
                <Box sx={{ p: 2, pb: 1 }}>
                  <Typography variant="h6">Linked rooms</Typography>
                  <Typography variant="body2" color="text.secondary">
                    One link per room and channel. Copy the HotelOpX address into the channel’s
                    import calendar, and paste the channel’s export address here.
                  </Typography>
                </Box>
                {linkedRooms.length === 0 ? (
                  <Box sx={{ p: 2, pt: 0 }}>
                    <Typography variant="body2" color="text.secondary">
                      {perms.manage
                        ? 'No rooms are linked yet. Choose "Link a room" to start with one listing.'
                        : 'No rooms are linked yet.'}
                    </Typography>
                  </Box>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Room</TableCell>
                          <TableCell>Channel</TableCell>
                          <TableCell>HotelOpX calendar address</TableCell>
                          <TableCell>Reading from channel</TableCell>
                          <TableCell align="right">Held dates</TableCell>
                          {perms.manage && <TableCell align="right">Actions</TableCell>}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {linkedRooms.flatMap((room) =>
                          (calendarsByRoom.get(room.id) ?? []).map((calendar, index) => (
                            <TableRow key={calendar.id} hover>
                              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                {index === 0 && (
                                  <>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                      Room {room.roomNumber}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      {room.roomTypeName ?? room.roomType}
                                    </Typography>
                                  </>
                                )}
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2">
                                  {calendar.label || calendar.sourceName}
                                </Typography>
                                {calendar.label && (
                                  <Typography variant="caption" color="text.secondary">
                                    {calendar.sourceName}
                                  </Typography>
                                )}
                              </TableCell>
                              <TableCell sx={{ maxWidth: 320 }}>
                                {calendar.exportUrl ? (
                                  <Stack direction="row" alignItems="center" spacing={0.5}>
                                    <Typography
                                      variant="caption"
                                      sx={{
                                        fontFamily: 'monospace',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap'
                                      }}
                                      title={calendar.exportUrl}
                                    >
                                      {calendar.exportUrl}
                                    </Typography>
                                    <Tooltip title="Copy address">
                                      <IconButton
                                        size="small"
                                        aria-label={`Copy the calendar address for room ${room.roomNumber}`}
                                        onClick={() => copy(calendar.exportUrl!)}
                                      >
                                        <ContentCopyRounded fontSize="inherit" />
                                      </IconButton>
                                    </Tooltip>
                                  </Stack>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">
                                    Shown to managers
                                  </Typography>
                                )}
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  display="block"
                                >
                                  Channel last read it {ago(calendar.lastExportAt)}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <SyncStatus calendar={calendar} />
                                {calendar.importHost && (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    display="block"
                                  >
                                    {calendar.importHost}
                                  </Typography>
                                )}
                              </TableCell>
                              <TableCell align="right">{calendar.activeBlocks}</TableCell>
                              {perms.manage && (
                                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                                  <Tooltip title="Read the channel calendar now">
                                    <span>
                                      <IconButton
                                        size="small"
                                        aria-label={`Sync room ${room.roomNumber} with ${calendar.sourceName}`}
                                        disabled={
                                          busy !== null ||
                                          !calendar.importConfigured ||
                                          !calendar.isActive
                                        }
                                        onClick={() =>
                                          act(`sync-${calendar.id}`, async () =>
                                            reportImport(await channelCalendars.sync(calendar.id))
                                          )
                                        }
                                      >
                                        <SyncRounded fontSize="small" />
                                      </IconButton>
                                    </span>
                                  </Tooltip>
                                  <RowActionsMenu
                                    subject={`Room ${room.roomNumber} ${calendar.sourceName}`}
                                    size="small"
                                    actions={[
                                      {
                                        key: 'edit',
                                        label: 'Edit link',
                                        icon: <EditRounded fontSize="small" />,
                                        onClick: () => setDialog({ open: true, editing: calendar })
                                      },
                                      {
                                        key: 'rotate',
                                        label: 'New HotelOpX address',
                                        icon: <AutorenewRounded fontSize="small" />,
                                        onClick: () =>
                                          setPending({
                                            title: 'Make a new calendar address?',
                                            message: `The current address for room ${room.roomNumber} stops working at once. Paste the new one into ${calendar.sourceName}, or it will stop receiving HotelOpX dates. Use this if the address was shared by mistake.`,
                                            confirmLabel: 'Make new address',
                                            run: () =>
                                              act(`rotate-${calendar.id}`, async () => {
                                                await channelCalendars.rotate(calendar.id);
                                                enqueueSnackbar(
                                                  'New address made. Copy it into the channel.',
                                                  { variant: 'success' }
                                                );
                                              })
                                          })
                                      },
                                      {
                                        key: 'delete',
                                        label: 'Remove link',
                                        icon: <DeleteOutlineRounded fontSize="small" />,
                                        destructive: true,
                                        onClick: () =>
                                          setPending({
                                            title: 'Remove this link?',
                                            message: `Room ${room.roomNumber} stops syncing with ${calendar.sourceName}. Dates held from that channel are released, and its copy of the HotelOpX address stops working. Remove the calendar on the channel too.`,
                                            confirmLabel: 'Remove',
                                            run: () =>
                                              act(
                                                `delete-${calendar.id}`,
                                                async () =>
                                                  void (await channelCalendars.remove(calendar.id))
                                              )
                                          })
                                      }
                                    ]}
                                  />
                                </TableCell>
                              )}
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Paper>
            )}

            {/* Dates held by channels */}
            <Paper variant="outlined" sx={{ borderRadius: '12px' }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ sm: 'center' }}
                sx={{ p: 2, pb: 1 }}
                spacing={1}
              >
                <Box>
                  <Typography variant="h6">Dates from channels</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Each is a stay sold or closed on the channel. While it holds the room, the desk
                    cannot book those nights.
                  </Typography>
                </Box>
                <FormControlLabel
                  control={
                    <Switch
                      checked={showAllBlocks}
                      onChange={(e) => setShowAllBlocks(e.target.checked)}
                    />
                  }
                  label="Include past and removed"
                />
              </Stack>
              {blocks.length === 0 ? (
                <Box sx={{ p: 2, pt: 0 }}>
                  <Typography variant="body2" color="text.secondary">
                    No dates from channels.
                  </Typography>
                </Box>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Room</TableCell>
                        <TableCell>Channel</TableCell>
                        <TableCell>Dates</TableCell>
                        <TableCell>Note from channel</TableCell>
                        <TableCell>Status</TableCell>
                        {(perms.manage || perms.book) && (
                          <TableCell align="right">Actions</TableCell>
                        )}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {blocks.map((block) => {
                        const canBook =
                          perms.book &&
                          block.status === 'ACTIVE' &&
                          !block.dismissedAt &&
                          !block.convertedBookingNumber &&
                          !block.matchesExisting;
                        return (
                          <TableRow key={block.id} hover>
                            <TableCell>Room {block.roomNumber}</TableCell>
                            <TableCell>{block.sourceName}</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {day(block.startDate)} → {day(block.endDate)}
                              <Typography variant="caption" color="text.secondary" display="block">
                                {nights(block)} night{nights(block) === 1 ? '' : 's'}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ maxWidth: 240 }}>
                              <Typography
                                variant="body2"
                                sx={{
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                                title={block.summary ?? ''}
                              >
                                {block.summary || '—'}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <BlockState block={block} />
                            </TableCell>
                            {(perms.manage || perms.book) && (
                              <TableCell align="right">
                                <RowActionsMenu
                                  subject={`Room ${block.roomNumber} ${block.startDate}`}
                                  size="small"
                                  actions={[
                                    {
                                      key: 'book',
                                      label: 'Book the guest',
                                      hidden: !canBook,
                                      onClick: () => setConverting(block)
                                    },
                                    {
                                      key: 'restore',
                                      label: 'Hold the room again',
                                      hidden:
                                        !perms.manage ||
                                        !block.dismissedAt ||
                                        block.status !== 'ACTIVE',
                                      onClick: () =>
                                        act(
                                          `restore-${block.id}`,
                                          async () =>
                                            void (await channelCalendars.restore(block.id))
                                        )
                                    },
                                    {
                                      key: 'release',
                                      label: 'Release the room',
                                      destructive: true,
                                      hidden: !perms.manage || !block.holdsRoom,
                                      onClick: () =>
                                        setPending({
                                          title: 'Release these dates?',
                                          message: `Room ${block.roomNumber} becomes bookable in HotelOpX for these nights even though ${block.sourceName} still shows them taken. Only do this if the dates are not really sold there (for example, the host closed them by hand). If the channel changes the dates, they are held again.`,
                                          confirmLabel: 'Release',
                                          run: () =>
                                            act(
                                              `release-${block.id}`,
                                              async () =>
                                                void (await channelCalendars.release(block.id))
                                            )
                                        })
                                    }
                                  ]}
                                />
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Paper>
          </Stack>
        )}

        {overview && (
          <CalendarDialog
            open={dialog.open}
            overview={overview}
            editing={dialog.editing}
            onClose={() => setDialog({ open: false, editing: null })}
            onSaved={(calendar, result) => {
              setDialog({ open: false, editing: null });
              enqueueSnackbar(
                calendar?.exportUrl
                  ? 'Link saved. Copy the HotelOpX address into the channel.'
                  : 'Link saved.',
                { variant: 'success' }
              );
              reportImport(result);
              void load();
            }}
          />
        )}

        <ConvertDialog
          block={converting}
          onClose={() => setConverting(null)}
          onDone={(bookingNumber) => {
            setConverting(null);
            enqueueSnackbar(`Booking ${bookingNumber} created.`, { variant: 'success' });
            void load();
          }}
        />

        <ConfirmationDialog
          open={Boolean(pending)}
          title={pending?.title ?? ''}
          message={pending?.message ?? ''}
          confirmLabel={pending?.confirmLabel}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const run = pending?.run;
            setPending(null);
            void run?.();
          }}
        />
      </Container>
    </Layout>
  );
}
