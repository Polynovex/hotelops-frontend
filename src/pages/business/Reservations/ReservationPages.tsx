import { formatCurrency } from '../../../utils/formatters';
import StayReceipts from '../../../components/receipts/StayReceipts';
import GuestExtrasSection from '../../../components/reservations/GuestExtrasSection';
import EventRoomsSection from '../../../components/reservations/EventRoomsSection';
import CheckoutSettlementDialog from '../../../components/reservations/CheckoutSettlementDialog';
import TakeStayPaymentDialog from '../../../components/reservations/TakeStayPaymentDialog';
import RowActionsMenu from '../../../components/common/RowActionsMenu';
import EventRoomBlocks from '../../../components/events/EventRoomBlocks';
import { useRoomTypeNames } from '../../../hooks/useRoomTypeNames';
import { EditReservationDialog, VoidReservationDialog, useRoomPromotions } from '../../../components/reservations/ReservationDialogs';
import { useAuthStore } from '../../../store/authStore';
import { promotionsApi, type ApplicableRoomPromotion } from '../../../services/promotions';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  CircularProgress,
  Divider,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/Layout';
import { FormSection, PageHeader } from '../../../components/premium';
import LogoLoader from '../../../components/LogoLoader';
import DataTable from '../../../components/common/DataTable';
import { useWebSocket } from '../../../hooks/useWebSocket';
import GuestKycForm from '../../../components/forms/GuestKycForm';
import { getApiErrorMessage } from '../../../utils/apiError';
import guestService, { guestFullName, type Guest } from '../../../services/guest.service';
import {
  QRoomRecord,
  ReservationRecord,
  RoomRecord,
  RoomTypeRecord,
  StayViewPayload,
  profileOpsService,
  reservationOpsService,
  roomOpsService
} from '../../../services/operations';

const statusColor = (status: string) => {
  if (status === 'CHECKED_IN') return 'success';
  if (status === 'CHECKED_OUT') return 'default';
  if (status === 'CANCELLED') return 'error';
  if (status === 'NO_SHOW') return 'warning';
  return 'info';
};

const todayDate = () => new Date().toISOString().slice(0, 10);
const tomorrowDate = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** Plain-language status, so Checked In and Checked Out read at a glance. */
const STATUS_LABEL: Record<string, string> = {
  CHECKED_IN: 'Checked in',
  CHECKED_OUT: 'Checked out',
  CANCELLED: 'Voided',
  NO_SHOW: 'No show',
  CONFIRMED: 'Confirmed',
  PENDING: 'Pending'
};
export const reservationStatusLabel = (status: string) => STATUS_LABEL[status] ?? status.replace(/_/g, ' ').toLowerCase();

const ReservationTable = ({
  rows,
  onCheckIn,
  onCheckOut,
  onView,
  onEdit,
  onVoid
}: {
  rows: ReservationRecord[];
  onCheckIn?: (reservationId: string) => void;
  onCheckOut?: (reservationId: string) => void;
  onView?: (reservationId: string) => void;
  onEdit?: (reservation: ReservationRecord) => void;
  onVoid?: (reservation: ReservationRecord) => void;
}) => {
  const roomTypeName = useRoomTypeNames();
  return (
    <DataTable
      rows={rows}
      rowKey={(reservation) => reservation.id}
      defaultRowsPerPage={10}
      emptyText="No reservations found."
      columns={[
        { key: 'bookingNumber', label: 'Booking #', minWidth: 140 },
        { key: 'guestName', label: 'Guest', minWidth: 170 },
        { key: 'roomNumber', label: 'Room', minWidth: 100 },
        // The name staff know the type by; the code stays the data.
        { key: 'requestedRoomType', label: 'Room type', minWidth: 150, render: (reservation) => roomTypeName(reservation.requestedRoomType) || '—' },
        {
          key: 'checkIn',
          label: 'Check In',
          minWidth: 140,
          render: (reservation) => new Date(reservation.checkIn).toLocaleDateString()
        },
        {
          key: 'checkOut',
          label: 'Check Out',
          minWidth: 140,
          render: (reservation) => new Date(reservation.checkOut).toLocaleDateString()
        },
        {
          key: 'status',
          label: 'Status',
          minWidth: 140,
          render: (reservation) => (
            <Chip size="small" label={reservationStatusLabel(reservation.status)} color={statusColor(reservation.status) as 'default'} />
          )
        },
        {
          key: 'totalAmount',
          label: 'Total',
          minWidth: 130,
          render: (reservation) => `₦${reservation.totalAmount.toLocaleString()}`
        },
        {
          key: 'actions',
          label: 'Action',
          minWidth: 320,
          render: (reservation) => {
            const canCheckIn = Boolean(onCheckIn) && reservation.status !== 'CHECKED_IN' && reservation.status !== 'CHECKED_OUT' && reservation.status !== 'CANCELLED';
            const canCheckOut = Boolean(onCheckOut) && reservation.status === 'CHECKED_IN';
            return (
              <Stack direction="row" spacing={0.5} alignItems="center">
                {/* The next step stays one click away; the rest is in the menu. */}
                {canCheckIn && <Button size="small" color="success" onClick={() => onCheckIn?.(reservation.id)}>Check In</Button>}
                {canCheckOut && <Button size="small" color="warning" onClick={() => onCheckOut?.(reservation.id)}>Check Out</Button>}
                <RowActionsMenu
                  subject={reservation.guestName ?? reservation.id}
                  actions={[
                    { key: 'view', label: 'View', hidden: !onView, onClick: () => onView?.(reservation.id) },
                    { key: 'edit', label: 'Edit', hidden: !onEdit || reservation.status === 'CHECKED_OUT' || reservation.status === 'CANCELLED', onClick: () => onEdit?.(reservation) },
                    { key: 'void', label: 'Void', destructive: true, hidden: !onVoid || ['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'].includes(reservation.status), onClick: () => onVoid?.(reservation) }
                  ]}
                />
              </Stack>
            );
          }
        }
      ]}
    />
  );
};

const StaySummaryCard = ({ label, value }: { label: string; value: string | number }) => (
  <Card>
    <CardContent>
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
      <Typography variant="h5" sx={{ fontWeight: 700 }}>
        {value}
      </Typography>
    </CardContent>
  </Card>
);

const RoomAssignmentDialog = ({
  open,
  reservation,
  title,
  onClose,
  onAssign
}: {
  open: boolean;
  reservation: ReservationRecord | null;
  title: string;
  onClose: () => void;
  onAssign: (roomId: string, reason?: string) => Promise<void>;
}) => {
  const roomTypeName = useRoomTypeNames();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [rooms, setRooms] = useState<Array<{ id: string; roomNumber: string; roomType: string; status: string }>>([]);
  const [roomId, setRoomId] = useState('');
  const [reason, setReason] = useState('');

  const isMove = !!reservation?.roomId;

  useEffect(() => {
    if (!open || !reservation) return;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const rows = await roomOpsService.listAvailableRooms(reservation.checkIn, reservation.checkOut);
        setRooms(rows);
        setRoomId(rows[0]?.id || '');
      } catch (err: unknown) {
        setError(getApiErrorMessage(err, 'Failed to load available rooms'));
      } finally {
        setLoading(false);
      }
    };
    void load();
    setReason('');
  }, [open, reservation]);

  const submit = async () => {
    if (!roomId) { setError('Select a room to continue'); return; }
    if (isMove && !reason.trim()) { setError('Reason for room change is required'); return; }
    setSaving(true);
    setError('');
    try {
      await onAssign(roomId, reason.trim() || undefined);
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to assign room'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {loading && <LogoLoader inline minHeight={140} label="Loading rooms" />}
          {error && <Alert severity="error">{error}</Alert>}
          {reservation && (
            <Typography variant="body2" color="text.secondary">
              {reservation.guestName} · {new Date(reservation.checkIn).toLocaleDateString()} to{' '}
              {new Date(reservation.checkOut).toLocaleDateString()}
            </Typography>
          )}
          <TextField
            select
            label="Available Room"
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
            fullWidth
            disabled={loading || rooms.length === 0}
          >
            {rooms.map((room) => (
              <MenuItem key={room.id} value={room.id}>
                {room.roomNumber} · {roomTypeName(room.roomType)} · {room.status}
              </MenuItem>
            ))}
          </TextField>
          {isMove && (
            <TextField
              label="Reason for Room Change *"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              fullWidth
              required
              multiline
              rows={2}
              placeholder="e.g. Guest request, maintenance issue…"
              helperText="Required for all room moves. This is logged in the audit trail."
            />
          )}
          {!loading && rooms.length === 0 && (
            <Alert severity="warning">No rooms are currently available for the selected stay window.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button onClick={() => void submit()} variant="contained" disabled={saving || !roomId || (isMove && !reason.trim())}>
          {isMove ? 'Change Room' : 'Assign Room'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const ReservationListCore = ({
  title,
  subtitle,
  loader
}: {
  title: string;
  subtitle: string;
  loader: (targetDate: string) => Promise<ReservationRecord[]>;
}) => {
  const navigate = useNavigate();
  const [editing, setEditing] = useState<ReservationRecord | null>(null);
  const [voiding, setVoiding] = useState<ReservationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [targetDate, setTargetDate] = useState(todayDate());
  const [rows, setRows] = useState<ReservationRecord[]>([]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await loader(targetDate));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load reservations'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetDate]);

  const checkIn = async (reservationId: string) => {
    await reservationOpsService.checkIn(reservationId);
    await load();
  };

  // Check-out goes through the bill: settle, then check out.
  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const checkOut = async (reservationId: string) => setCheckingOut(reservationId);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4, overflowX: 'hidden' }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>{title}</Typography>
            <Typography variant="body2" color="text.secondary">{subtitle}</Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} size="small" />
            <Button variant="outlined" onClick={() => void load()} disabled={loading}>Refresh</Button>
            <Button variant="contained" onClick={() => navigate('/business/reservations/create')}>New Reservation</Button>
          </Stack>
        </Stack>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <ReservationTable
          rows={rows}
          onCheckIn={(reservationId) => void checkIn(reservationId)}
          onCheckOut={(reservationId) => void checkOut(reservationId)}
          onView={(reservationId) => navigate(`/business/reservations/${reservationId}`)}
          onEdit={setEditing}
          onVoid={setVoiding}
        />
        <EditReservationDialog
          reservation={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
        <VoidReservationDialog
          reservation={voiding}
          onClose={() => setVoiding(null)}
          onVoided={() => {
            setVoiding(null);
            void load();
          }}
        />
        <CheckoutSettlementDialog
          reservationId={checkingOut}
          onClose={() => {
            setCheckingOut(null);
            void load();
          }}
          onCheckedOut={() => {
            setCheckingOut(null);
            void load();
          }}
        />
      </Container>
    </Layout>
  );
};

export const ReservationListPage = () => (
  <ReservationListCore
    title="Reservations"
    subtitle="Reservation pipeline with direct check-in/check-out actions."
    loader={() => reservationOpsService.listReservations()}
  />
);

export const ArrivalsPage = () => (
  <ReservationListCore
    title="Arrivals"
    subtitle="Guests expected today with quick front-desk actions."
    loader={(targetDate) => reservationOpsService.listArrivals(targetDate)}
  />
);

export const DeparturesPage = () => (
  <ReservationListCore
    title="Departures"
    subtitle="Guests expected to check out on selected date."
    loader={(targetDate) => reservationOpsService.listDepartures(targetDate)}
  />
);

export const InHousePage = () => (
  <ReservationListCore
    title="In-House Guests"
    subtitle="Currently checked-in guests for operations tracking."
    loader={(targetDate) => reservationOpsService.listInHouse(targetDate)}
  />
);

/** A label / value line in the create-reservation summary card. */
const SummaryRow = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <Stack direction="row" justifyContent="space-between" spacing={2}>
    <Typography variant="body2" color="text.secondary">{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: 500, textAlign: 'right', color: tone }} noWrap>
      {value}
    </Typography>
  </Stack>
);

export const CreateReservationPage = () => {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [guestOptions, setGuestOptions] = useState<Guest[]>([]);
  const [guestQuery, setGuestQuery] = useState('');
  const [guestSearching, setGuestSearching] = useState(false);
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomTypeRecord[]>([]);
  const [kycOpen, setKycOpen] = useState(false);

  const [guestId, setGuestId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [checkIn, setCheckIn] = useState(todayDate());
  const [checkOut, setCheckOut] = useState(tomorrowDate());
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [requestedRoomType, setRequestedRoomType] = useState('');

  /** Room types and rooms, refetched when a dropdown opens so new types appear. */
  const loadInventory = async () => {
    const [roomRows, typeRows] = await Promise.all([
      roomOpsService.listRooms(),
      roomOpsService.listRoomTypes().catch(() => [] as RoomTypeRecord[])
    ]);
    setRooms(roomRows);
    setRoomTypes(typeRows.filter((row) => row.isActive));
  };

  useEffect(() => {
    // Deliberately no default guest or room: pre-selecting whatever sorted
    // first made it far too easy to book the wrong person into the wrong room.
    void loadInventory();
  }, []);

  /**
   * Pricing is derived, never typed. The nightly rate comes from the chosen
   * room (or the type's base rate before a room is picked); nights from the
   * dates. The server prices the stay the same way and ignores the client.
   */
  const selectedType = roomTypes.find((row) => row.code === requestedRoomType);
  const selectedRoom = rooms.find((room) => room.id === roomId);
  const nightlyRate = selectedRoom?.rate ?? selectedType?.baseRate ?? 0;
  const nights = Math.max(
    Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000),
    0
  );
  const grossAmount = nightlyRate * nights;

  // Promotions for this stay, shown with the room's amenities; the desk can
  // add any eligible one from the quick-promotions dropdown.
  const [roomPromos, setRoomPromos] = useState<ApplicableRoomPromotion[]>([]);
  const [pickedPromoIds, setPickedPromoIds] = useState<string[]>([]);
  const promoTypeCode = selectedRoom?.roomType ?? requestedRoomType;
  useEffect(() => {
    if (!promoTypeCode || nights < 1) {
      setRoomPromos([]);
      return;
    }
    let cancelled = false;
    promotionsApi
      .applicableRoom({
        roomTypeCode: promoTypeCode,
        arrival: new Date(`${checkIn}T14:00:00`).toISOString(),
        departure: new Date(`${checkOut}T12:00:00`).toISOString(),
        ...(roomId ? { roomId } : {}),
        ...(guestId ? { guestId } : {})
      })
      .then((data) => {
        if (cancelled) return;
        setRoomPromos(data.promotions);
        setPickedPromoIds((current) => current.filter((id) => data.promotions.some((p) => p.id === id && p.eligible)));
      })
      .catch(() => !cancelled && setRoomPromos([]));
    return () => {
      cancelled = true;
    };
  }, [promoTypeCode, roomId, guestId, checkIn, checkOut, nights]);
  const appliedPromos = roomPromos.filter((p) => p.eligible && (p.autoApply || pickedPromoIds.includes(p.id)));
  // Best single promotion, or every stackable one together — as the server prices it.
  const stackSum = appliedPromos.filter((p) => p.stackable).reduce((sum, p) => sum + p.discount, 0);
  const bestSingle = appliedPromos.reduce((best, p) => Math.max(best, p.discount), 0);
  const promoDiscount = Math.min(Math.max(stackSum, bestSingle), grossAmount);
  const totalAmount = grossAmount - promoDiscount;

  // Rooms of the chosen type that can be sold; dirty or out-of-order rooms
  // stay visible on the room board but are not offered here.
  const roomChoices = rooms.filter(
    (room) =>
      (!requestedRoomType || room.roomType === requestedRoomType)
      && (room.status === 'AVAILABLE' || room.status === 'RESERVED' || room.id === roomId)
  );

  const capacityWarning =
    selectedType && (adults > selectedType.maxAdults || children > selectedType.maxChildren)
      ? `${selectedType.name} holds ${selectedType.maxAdults} adult${selectedType.maxAdults === 1 ? '' : 's'} and ${selectedType.maxChildren} child${selectedType.maxChildren === 1 ? '' : 'ren'}.`
      : '';

  /**
   * Search the guest book as the receptionist types. Debounced so a name is one
   * request rather than one per keystroke, and the in-flight request is marked
   * stale on unmount so a slow response cannot overwrite a newer one.
   */
  useEffect(() => {
    const term = guestQuery.trim();
    if (term.length < 2) {
      setGuestOptions([]);
      setGuestSearching(false);
      return;
    }

    let active = true;
    setGuestSearching(true);

    const timer = setTimeout(() => {
      guestService
        .search(term)
        .then((rows) => {
          if (active) {
            setGuestOptions(rows);
          }
        })
        .catch(() => {
          if (active) {
            setGuestOptions([]);
          }
        })
        .finally(() => {
          if (active) {
            setGuestSearching(false);
          }
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [guestQuery]);

  const handleGuestSelect = (guest: Guest | null) => {
    setSelectedGuest(guest);
    setGuestId(guest?.id ?? '');
    setGuestName(guest ? guestFullName(guest) : '');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!guestId) { setError('Please select a guest profile.'); return; }
    if (!requestedRoomType && !roomId) { setError('Choose a room type.'); return; }
    if (nights < 1) { setError('Check-out must be after check-in.'); return; }
    setSaving(true);
    setError('');
    try {
      const reservation = await reservationOpsService.createReservation({
        guestId,
        ...(roomId ? { roomId } : {}),
        ...(requestedRoomType ? { requestedRoomType } : {}),
        ...(pickedPromoIds.length ? { promotionIds: pickedPromoIds } : {}),
        checkIn,
        checkOut,
        adults,
        children
      });
      navigate(`/business/reservations/${reservation.id}`);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to create reservation'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ px: 0 }}>
        <PageHeader
          title="Create Reservation"
          subtitle="Pick the guest profile, the room and the dates. The guest's name comes from their profile, not free text."
        />

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Box component="form" onSubmit={submit}>
          <Grid container spacing={3} alignItems="flex-start">
            <Grid item xs={12} lg={8}>
              <Stack spacing={2.5}>
                <FormSection
                  step={1}
                  title="Guest"
                  hint="Search the guest book, or register a new guest."
                  action={
                    <Button variant="outlined" onClick={() => setKycOpen(true)} sx={{ whiteSpace: 'nowrap' }}>
                      + New guest
                    </Button>
                  }
                >
                  <Stack spacing={1.5}>
                      <Autocomplete
                        fullWidth
                        options={guestOptions}
                        value={selectedGuest}
                        onChange={(_e, value) => handleGuestSelect(value)}
                        onInputChange={(_e, value, reason) => {
                          // Ignore the input change that fires when a value is picked,
                          // otherwise selecting a guest kicks off another search.
                          if (reason === 'input') {
                            setGuestQuery(value);
                          }
                        }}
                        loading={guestSearching}
                        // The server already ranks and caps the results; re-filtering
                        // locally would hide matches it deliberately returned.
                        filterOptions={(options) => options}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        getOptionLabel={(option) => guestFullName(option)}
                        noOptionsText={
                          guestQuery.trim().length < 2
                            ? 'Type at least 2 characters to search'
                            : 'No matching guest — use + New Guest'
                        }
                        renderOption={(props, option) => (
                          <Box component="li" {...props} key={option.id}>
                            <Stack sx={{ width: '100%' }}>
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Typography variant="body2" fontWeight={600}>
                                  {guestFullName(option)}
                                </Typography>
                                {option.isBlacklisted && (
                                  <Chip size="small" color="error" label="Blacklisted" />
                                )}
                                {option.guestType === 'REGULAR' && !option.isBlacklisted && (
                                  <Chip size="small" color="success" label="Regular" />
                                )}
                              </Stack>
                              <Typography variant="caption" color="text.secondary">
                                {[option.phone, option.email].filter(Boolean).join(' · ')}
                              </Typography>
                            </Stack>
                          </Box>
                        )}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label="Guest profile"
                            required
                            placeholder="Search by name, phone, or email"
                            InputProps={{
                              ...params.InputProps,
                              endAdornment: (
                                <>
                                  {guestSearching && <CircularProgress color="inherit" size={18} />}
                                  {params.InputProps.endAdornment}
                                </>
                              )
                            }}
                          />
                        )}
                    />
                    {selectedGuest?.isBlacklisted && (
                      <Alert severity="error">
                        <strong>{guestName}</strong> is blacklisted.
                        {selectedGuest.blacklistReason
                          ? ` Reason: ${selectedGuest.blacklistReason}`
                          : ''}{' '}
                        Check with a manager before taking this booking.
                      </Alert>
                    )}

                    {guestName && !selectedGuest?.isBlacklisted && (
                      <Alert severity="info" sx={{ py: 0.5 }}>
                        Guest: <strong>{guestName}</strong>
                        {selectedGuest?.guestType === 'REGULAR'
                          ? ` · Regular guest, ${selectedGuest.stayCount} previous stay${selectedGuest.stayCount === 1 ? '' : 's'}`
                          : ''}
                      </Alert>
                    )}
                  </Stack>
                </FormSection>

                <FormSection step={2} title="Room" hint="Choose the room type; a specific room can be assigned now or at check-in.">
                  <Stack spacing={2}>
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                    <TextField
                      select
                      label="Room Type"
                      value={requestedRoomType}
                      onChange={(e) => {
                        setRequestedRoomType(e.target.value);
                        // A room of another type no longer fits the request.
                        const current = rooms.find((room) => room.id === roomId);
                        if (current && current.roomType !== e.target.value) setRoomId('');
                      }}
                      SelectProps={{ onOpen: () => void loadInventory() }}
                      required
                      fullWidth
                      helperText={roomTypes.length === 0 ? 'No room types yet — an admin adds them under Rooms → Room Types' : undefined}
                    >
                      {roomTypes.map((type) => (
                        <MenuItem key={type.id} value={type.code}>
                          {type.name}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField select label="Room" value={roomId} onChange={(e) => setRoomId(e.target.value)} disabled={!requestedRoomType} fullWidth>
                      <MenuItem value="">Assign later</MenuItem>
                      {roomChoices.map((room) => (
                        <MenuItem key={room.id} value={room.id}>
                          {room.roomNumber}{room.name ? ` · ${room.name}` : ''} — ₦{room.rate.toLocaleString()} ({room.status})
                        </MenuItem>
                      ))}
                    </TextField>
                    </Stack>
                    {selectedType && (selectedType.amenities?.length || selectedType.bedSize) ? (
                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                        {selectedType.bedSize && <Chip size="small" label={`${selectedType.bedSize} bed`} />}
                        {selectedType.amenities?.map((item) => <Chip key={item} size="small" variant="outlined" label={item} />)}
                      </Stack>
                    ) : null}
                    {roomPromos.length > 0 && (
                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
                        <LocalOfferRoundedIcon fontSize="small" color="secondary" />
                        {roomPromos.map((promo) => (
                          <Tooltip key={promo.id} title={promo.eligible ? `${promo.description ?? promo.name} — saves ₦${promo.discount.toLocaleString()}` : promo.reasons.join('; ')}>
                            <span>
                              <Chip
                                size="small"
                                color={promo.eligible ? 'secondary' : 'default'}
                                variant={appliedPromos.some((p) => p.id === promo.id) ? 'filled' : 'outlined'}
                                label={`${promo.name}${promo.autoApply ? ' (auto)' : ''}`}
                                disabled={!promo.eligible}
                              />
                            </span>
                          </Tooltip>
                        ))}
                      </Stack>
                    )}
                    <TextField
                      select
                      label="Quick promotions"
                      value={pickedPromoIds}
                      onChange={(e) => setPickedPromoIds(typeof e.target.value === 'string' ? e.target.value.split(',') : (e.target.value as unknown as string[]))}
                      SelectProps={{ multiple: true, renderValue: (ids) => roomPromos.filter((p) => (ids as string[]).includes(p.id)).map((p) => p.name).join(', ') }}
                      helperText={roomPromos.some((p) => p.eligible && !p.autoApply) ? 'Apply a promotion to this stay' : 'No promotions available for this room and dates'}
                      disabled={!roomPromos.some((p) => p.eligible && !p.autoApply)}
                      fullWidth
                    >
                      {roomPromos.filter((p) => p.eligible && !p.autoApply).map((promo) => (
                        <MenuItem key={promo.id} value={promo.id}>
                          {promo.name} — saves ₦{promo.discount.toLocaleString()}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>
                </FormSection>

                <FormSection step={3} title="Stay" hint="Dates of stay and the number of guests.">
                  <Stack spacing={2}>
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                      <TextField label="Check In" type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
                      <TextField label="Check Out" type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
                    </Stack>
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                      <TextField label="Adults" type="number" value={adults} onChange={(e) => setAdults(Number(e.target.value))} inputProps={{ min: 1 }} fullWidth />
                      <TextField label="Children" type="number" value={children} onChange={(e) => setChildren(Number(e.target.value))} inputProps={{ min: 0 }} fullWidth />
                    </Stack>
                    {capacityWarning && <Alert severity="warning">{capacityWarning}</Alert>}
                  </Stack>
                </FormSection>
              </Stack>
            </Grid>

            <Grid item xs={12} lg={4}>
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '12px', position: { lg: 'sticky' }, top: { lg: 96 } }}>
                <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Booking summary</Typography>
                <Typography variant="caption" color="text.secondary">
                  Worked out from the rate and the length of stay. It cannot be edited here.
                </Typography>

                <Stack spacing={1.25} sx={{ mt: 2 }}>
                  <SummaryRow label="Guest" value={guestName || '—'} />
                  <SummaryRow label="Room type" value={selectedType?.name || '—'} />
                  <SummaryRow
                    label="Room"
                    value={roomId ? rooms.find((room) => room.id === roomId)?.roomNumber ?? '—' : 'Assign later'}
                  />
                  <SummaryRow label="Rate per night" value={`₦${nightlyRate.toLocaleString()}`} />
                  <SummaryRow label="Nights" value={String(nights)} />
                  {promoDiscount > 0 && (
                    <>
                      <SummaryRow label="Subtotal" value={`₦${grossAmount.toLocaleString()}`} />
                      <SummaryRow label="Promotion" value={`−₦${promoDiscount.toLocaleString()}`} tone="success.main" />
                    </>
                  )}
                </Stack>

                <Divider sx={{ my: 2 }} />
                <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                  <Typography sx={{ fontWeight: 500, color: 'text.secondary' }}>Total</Typography>
                  <Typography sx={{ fontSize: 28, fontWeight: 600, lineHeight: 1.2 }} data-testid="reservation-total">
                    ₦{totalAmount.toLocaleString()}
                  </Typography>
                </Stack>

                <Stack spacing={1} sx={{ mt: 2.5 }}>
                  <Button type="submit" variant="contained" disabled={saving} fullWidth>
                    {saving ? 'Creating…' : 'Create reservation'}
                  </Button>
                  <Button variant="outlined" onClick={() => navigate(-1)} disabled={saving} fullWidth>
                    Cancel
                  </Button>
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        </Box>

        <GuestKycForm
          open={kycOpen}
          onClose={() => setKycOpen(false)}
          onCreated={(g) => {
            // A guest created here is brand new, so they are a one-time guest
            // with no stays and no blacklist history until proven otherwise.
            const created = {
              ...(g as Partial<Guest>),
              id: g.id,
              firstName: g.firstName,
              lastName: g.lastName,
              guestType: 'ONE_TIME',
              stayCount: 0,
              isBlacklisted: false
            } as Guest;

            setGuestOptions((prev) => [created, ...prev]);
            handleGuestSelect(created);
            setKycOpen(false);
          }}
        />
      </Container>
    </Layout>
  );
};

/**
 * The room's promotions for this stay, shown like amenities. Picking one is
 * done through Edit, which re-prices the stay on the server.
 */
const StayPromotions = ({ reservation }: { reservation: ReservationRecord }) => {
  const { promotions } = useRoomPromotions({
    roomTypeCode: reservation.requestedRoomType,
    roomId: reservation.roomId ?? null,
    guestId: reservation.guestId,
    checkIn: new Date(reservation.checkIn).toISOString().slice(0, 10),
    checkOut: new Date(reservation.checkOut).toISOString().slice(0, 10)
  });
  if (!promotions.length) return null;
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>Promotions for this room</Typography>
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
        {promotions.map((promo) => (
          <Tooltip key={promo.id} title={promo.eligible ? `Saves ₦${promo.discount.toLocaleString()}` : promo.reasons.join('; ')}>
            <span>
              <Chip size="small" color={promo.eligible ? 'secondary' : 'default'} variant="outlined" label={`${promo.name}${promo.autoApply ? ' (auto)' : ''}`} disabled={!promo.eligible} />
            </span>
          </Tooltip>
        ))}
      </Stack>
    </Box>
  );
};

export const ReservationDetailPage = () => {
  const navigate = useNavigate();
  const roomTypeName = useRoomTypeNames();
  const { id } = useParams();
  const { on } = useWebSocket();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reservation, setReservation] = useState<ReservationRecord | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [editing, setEditing] = useState<ReservationRecord | null>(null);
  const [voiding, setVoiding] = useState<ReservationRecord | null>(null);
  const [guestPhotoUrl, setGuestPhotoUrl] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [paidNote, setPaidNote] = useState('');

  /**
   * `background` skips the full-page spinner. Realtime events refresh this page
   * frequently, and flipping `loading` on every one made it look as though the
   * page never finished loading.
   */
  const load = async (background = false) => {
    if (!id) {
      setError('Reservation ID missing');
      setLoading(false);
      return;
    }

    if (!background) {
      setLoading(true);
    }
    setError('');
    try {
      const result = await reservationOpsService.getReservation(id);
      if (!result) {
        throw new Error('Reservation not found');
      }
      setReservation(result);
      if (result.guestId) {
        try {
          const docs = await profileOpsService.listDocuments(result.guestId);
          const photo = docs.find((d) =>
            d.fileType.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(d.fileName)
          );
          if (photo) setGuestPhotoUrl(`/api/profiles/${result.guestId}/documents/${photo.id}`);
        } catch (_) { /* photo optional */ }
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load reservation'));
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win || !reservation) return;
    /*
     * Everything below lands in raw HTML. Guest names can come from the public
     * self-registration form, so an unescaped value is stored XSS in a window
     * that shares the app's origin (and its saved session).
     */
    const esc = (value: unknown) =>
      String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const photoHtml = guestPhotoUrl
      ? `<img src="${esc(guestPhotoUrl)}" alt="Guest Photo" style="object-fit:cover;border-radius:8px;border:1px solid #ccc;" />`
      : '';
    win.document.write(`<!DOCTYPE html><html><head><title>Reservation ${esc(reservation.bookingNumber)}</title>
      <style>@page{margin:4mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:13px;color:#000;margin:0 auto;padding:0;max-width:600px}h2{margin:0 0 4px;font-size:1.3em;overflow-wrap:anywhere}.meta{color:#444;font-size:.9em;margin-bottom:14px}.row{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid #ddd}.row span:last-child{text-align:right;overflow-wrap:anywhere}.label{font-weight:600;flex-shrink:0}.photo-row{display:flex;gap:12px;align-items:flex-start;margin-bottom:14px}.photo-row img{width:100px;height:100px}@media screen{body{padding:24px}}@media print and (min-width:120mm){body{padding:8mm 4mm}}@media print and (max-width:90mm){body{font-size:11px}.photo-row{flex-direction:column}.photo-row>div{width:100%}.photo-row img{width:60px;height:60px}.brand{flex-direction:column;text-align:center}.brand img{margin:0 0 4px!important}}</style>
      </head><body>
      ${(() => {
        const owner = useAuthStore.getState().user;
        const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const logo = owner?.logoUrl && /^https:\/\//.test(owner.logoUrl) ? `<img src="${esc(owner.logoUrl)}" alt="" style="height:40px;max-width:160px;object-fit:contain;margin-right:12px" />` : '';
        return `<div class="brand" style="display:flex;align-items:center;margin-bottom:16px">${logo}<strong style="font-size:20px">${esc(owner?.hotelName || '')}</strong></div>`;
      })()}
      <h2>Reservation &#8212; ${esc(reservation.bookingNumber)}</h2>
      <p class="meta">Printed ${new Date().toLocaleString()}</p>
      <div class="photo-row">${photoHtml}<div style="flex:1">
        <div class="row"><span class="label">Guest</span><span>${esc(reservation.guestName)}</span></div>
        <div class="row"><span class="label">Room</span><span>${esc(reservation.roomNumber)}</span></div>
        <div class="row"><span class="label">Status</span><span>${esc(reservation.status)}</span></div>
      </div></div>
      <div class="row"><span class="label">Check In</span><span>${new Date(reservation.checkIn).toLocaleDateString()}</span></div>
      <div class="row"><span class="label">Check Out</span><span>${new Date(reservation.checkOut).toLocaleDateString()}</span></div>
      <div class="row"><span class="label">Room Type</span><span>${reservation.requestedRoomType ? esc(roomTypeName(reservation.requestedRoomType)) : '&#8212;'}</span></div>
      <div class="row"><span class="label">Adults</span><span>${esc(reservation.adults)}</span></div>
      <div class="row"><span class="label">Children</span><span>${esc(reservation.children)}</span></div>
      <div class="row"><span class="label">Total</span><span>&#8358;${reservation.totalAmount.toLocaleString()}</span></div>
      <div class="row"><span class="label">Balance</span><span>&#8358;${reservation.balance.toLocaleString()}</span></div>
      <p style="margin-top:28px;text-align:center;color:#94A1A8;font-size:11px">Powered by HotelOpX</p>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const unsubscribers = [
      on('hotel.reservation.updated', () => void load(true)),
      on('hotel.reservation.checked_in', () => void load(true)),
      on('hotel.reservation.checked_out', () => void load(true)),
      on('hotel.room.updated', () => void load(true))
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, id]);

  const performCheckIn = async () => {
    if (!id) return;
    await reservationOpsService.checkIn(id);
    await load();
  };

  const [settling, setSettling] = useState(false);
  const performCheckOut = async () => {
    if (!id) return;
    setSettling(true);
  };

  return (
    <Layout>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {reservation && (
          <Stack spacing={2}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>{reservation.bookingNumber}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Reservation detail with live room assignment, Q-room, and front-desk actions.
            </Typography>

            <Stack spacing={1.5}>
              <Typography><strong>Guest:</strong> {reservation.guestName}</Typography>
              <Typography><strong>Room:</strong> {reservation.roomNumber}</Typography>
              <Typography><strong>Room type:</strong> {roomTypeName(reservation.requestedRoomType) || '—'}</Typography>
              {reservation.event && (
                <Alert severity="info" sx={{ mt: 1 }} action={<Button color="inherit" size="small" onClick={() => navigate(`/business/events/${reservation.event!.id}`)}>Open event</Button>}>
                  Part of {reservation.event.name} ({reservation.event.reference}). The room is billed and paid on the event; only this room&apos;s own extras are paid here.
                </Alert>
              )}
              {reservation.paymentOverride && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  Checked in before the required payment by manager override on {new Date(reservation.paymentOverride.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}: {reservation.paymentOverride.reason}
                </Alert>
              )}
              {reservation.checkInPayment && !reservation.checkInPayment.met && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {formatCurrency(reservation.checkInPayment.required)} must be paid before check-in{reservation.checkInPayment.event ? ' on the event' : ''}; {formatCurrency(reservation.checkInPayment.paid)} paid so far.
                </Alert>
              )}
              <Typography><strong>Status:</strong> {reservation.status}</Typography>
              <Typography><strong>Dates:</strong> {new Date(reservation.checkIn).toLocaleDateString()} - {new Date(reservation.checkOut).toLocaleDateString()}</Typography>
              <Typography><strong>Total:</strong> ₦{reservation.totalAmount.toLocaleString()}</Typography>
              <Typography><strong>Balance:</strong> ₦{reservation.balance.toLocaleString()}</Typography>
              <Typography><strong>Q-Room:</strong> {reservation.isQRoom ? `Queued (priority ${reservation.qRoomPriority || 0})` : 'No'}</Typography>
            </Stack>

            <StayPromotions reservation={reservation} />

            <GuestExtrasSection bookingId={reservation.id} closed={['CHECKED_OUT', 'CANCELLED'].includes(String(reservation.status))} />

            <Stack direction="row" spacing={1.5} sx={{ mt: 3 }}>
              <Button variant="outlined" onClick={() => setAssignOpen(true)}>
                {reservation.roomId ? 'Change Room' : 'Assign Room'}
              </Button>
              {!reservation.isQRoom && reservation.status !== 'CHECKED_IN' && reservation.status !== 'CHECKED_OUT' && (
                <Button
                  variant="outlined"
                  onClick={() =>
                    void reservationOpsService
                      .setQRoom(reservation.id, { priority: 1, preStayCharging: true, releaseRoom: !reservation.roomId })
                      .then(() => load())
                  }
                >
                  Move To Q-Room
                </Button>
              )}
              {!reservation.event && reservation.balance > 0 && !['CHECKED_OUT', 'CANCELLED', 'NO_SHOW'].includes(reservation.status) && (
                <Button variant={reservation.checkInPayment && !reservation.checkInPayment.met ? 'contained' : 'outlined'} color="warning" onClick={() => setPaying(true)}>
                  Take payment
                </Button>
              )}
              {reservation.status !== 'CHECKED_IN' && reservation.status !== 'CHECKED_OUT' && (
                <Button variant="contained" color="success" onClick={() => void performCheckIn()}>
                  Check In
                </Button>
              )}
              {reservation.status === 'CHECKED_IN' && (
                <Button variant="contained" color="warning" onClick={() => void performCheckOut()}>
                  Check Out
                </Button>
              )}
              {reservation.status !== 'CHECKED_OUT' && reservation.status !== 'CANCELLED' && (
                <Button variant="outlined" onClick={() => setEditing(reservation)}>Edit</Button>
              )}
              {!['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'].includes(reservation.status) && (
                <Button variant="outlined" color="error" onClick={() => setVoiding(reservation)}>Void</Button>
              )}
              <Button variant="outlined" onClick={() => void load()}>Refresh</Button>
              <Button variant="outlined" color="secondary" onClick={handlePrint}>Print</Button>
            </Stack>
          </Paper>
          {paidNote && <Alert severity="success" onClose={() => setPaidNote('')}>{paidNote}</Alert>}
          <StayReceipts key={paidNote} bookingId={reservation.id} />
          <TakeStayPaymentDialog
            open={paying}
            reservation={{ id: reservation.id, guestName: reservation.guestName, roomNumber: reservation.roomNumber }}
            due={reservation.checkInPayment && !reservation.checkInPayment.met ? Math.max(reservation.checkInPayment.required - reservation.checkInPayment.paid, 0) : undefined}
            onClose={() => setPaying(false)}
            onPaid={(amount) => {
              setPaying(false);
              setPaidNote(`${formatCurrency(amount)} recorded.`);
              void load(true);
            }}
          />
          </Stack>
        )}

        <EditReservationDialog
          reservation={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
        <VoidReservationDialog
          reservation={voiding}
          onClose={() => setVoiding(null)}
          onVoided={() => {
            setVoiding(null);
            void load();
          }}
        />
        <CheckoutSettlementDialog
          reservationId={settling ? id ?? null : null}
          onClose={() => {
            setSettling(false);
            void load();
          }}
          onCheckedOut={() => {
            setSettling(false);
            void load();
          }}
        />

        <RoomAssignmentDialog
          open={assignOpen}
          reservation={reservation}
          title={reservation?.roomId ? 'Change Room' : 'Assign Room'}
          onClose={() => setAssignOpen(false)}
          onAssign={async (roomId, reason) => {
            if (!reservation) return;
            if (reservation.roomId) {
              await reservationOpsService.moveRoom(reservation.id, roomId, reason);
            } else {
              await reservationOpsService.assignRoom(reservation.id, roomId);
            }
            await load();
          }}
        />
      </Container>
    </Layout>
  );
};

export const CheckInPage = () => {
  const roomTypeName = useRoomTypeNames();
  const { on } = useWebSocket();
  const [targetDate, setTargetDate] = useState(todayDate());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<ReservationRecord[]>([]);
  const [selectedReservation, setSelectedReservation] = useState<ReservationRecord | null>(null);
  const [overriding, setOverriding] = useState<ReservationRecord | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.user?.role);
  const canOverride = role === 'MANAGER' || role === 'BUSINESS_ADMIN';
  // Unassigned event rooms are listed in their own section above.
  const standardRows = rows.filter((row) => !(row.eventBookingId && !row.roomId));
  const checkIn = (reservation: ReservationRecord) =>
    reservationOpsService
      .checkIn(reservation.id)
      .then(() => load())
      .catch((err: unknown) => setError(getApiErrorMessage(err, 'Check-in failed')));
  const [paying, setPaying] = useState<ReservationRecord | null>(null);
  // Guest add-ons (breakfast, extra bed...) sold at check-in.
  const [extrasFor, setExtrasFor] = useState<ReservationRecord | null>(null);
  const takePayment = (reservation: ReservationRecord) =>
    reservation.event ? navigate(`/business/events/${reservation.event.id}`) : setPaying(reservation);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await reservationOpsService.listArrivals(targetDate));
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load arrivals'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetDate]);

  useEffect(() => {
    const unsubscribers = [
      on('hotel.reservation.updated', () => void load()),
      on('hotel.reservation.checked_in', () => void load()),
      on('hotel.room.updated', () => void load())
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, targetDate]);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', md: 'center' }}
          spacing={2}
          sx={{ mb: 3 }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Check-In Queue
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Assign rooms, move early arrivals to Q-room, and complete check-in from one queue.
            </Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} size="small" />
            <Button variant="outlined" onClick={() => void load()} disabled={loading}>
              Refresh
            </Button>
          </Stack>
        </Stack>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <EventRoomsSection refreshKey={refreshKey} onChanged={() => void load()} />

        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Arrivals</Typography>
        <DataTable
          rows={standardRows}
          rowKey={(reservation) => reservation.id}
          defaultRowsPerPage={10}
          emptyText="No arrivals found for the selected date."
          columns={[
            { key: 'bookingNumber', label: 'Booking #', minWidth: 140 },
            {
              key: 'guestName',
              label: 'Guest',
              minWidth: 180,
              render: (reservation) => (
                <Box>
                  {reservation.guestName}
                  {reservation.event && <Chip size="small" color="secondary" label={`Event: ${reservation.event.name}`} sx={{ ml: 1 }} />}
                </Box>
              )
            },
            {
              key: 'roomNumber',
              label: 'Room / Type',
              minWidth: 180,
              render: (reservation) => reservation.roomId ? reservation.roomNumber : roomTypeName(reservation.requestedRoomType) || 'Unassigned'
            },
            {
              key: 'status',
              label: 'Status',
              minWidth: 120,
              render: (reservation) => (
                <Chip size="small" label={reservationStatusLabel(reservation.status)} color={statusColor(reservation.status) as 'default'} />
              )
            },
            {
              key: 'checkInPayment',
              label: 'Paid to check in',
              minWidth: 190,
              render: (reservation) => {
                const pay = reservation.checkInPayment;
                if (!pay) return '—';
                if (pay.override) return <Chip size="small" color="warning" label="Manager override" />;
                return pay.met ? (
                  <Chip size="small" color="success" label={pay.event ? 'Paid on event' : 'Paid'} />
                ) : (
                  <Tooltip title={pay.event ? `${pay.event.eventName} has paid ${formatCurrency(pay.paid)} of the ${formatCurrency(pay.required)} its rooms need` : `${formatCurrency(pay.paid)} of ${formatCurrency(pay.required)} paid`}>
                    <Chip size="small" color="error" label={`${formatCurrency(Math.max(pay.required - pay.paid, 0))} due${pay.event ? ' on event' : ''}`} />
                  </Tooltip>
                );
              }
            },
            {
              key: 'actions',
              label: 'Actions',
              minWidth: 300,
              render: (reservation) => (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  {reservation.roomId ? (
                    reservation.checkInPayment && !reservation.checkInPayment.met ? (
                      <Button size="small" variant="contained" color="warning" onClick={() => takePayment(reservation)}>
                        {reservation.event ? 'Pay on event' : 'Take payment'}
                      </Button>
                    ) : (
                      <Button size="small" color="success" onClick={() => void checkIn(reservation)}>
                        Check In
                      </Button>
                    )
                  ) : (
                    <Button size="small" onClick={() => setSelectedReservation(reservation)}>Assign Room</Button>
                  )}
                  <Button size="small" onClick={() => setExtrasFor(reservation)}>Extras</Button>
                  <RowActionsMenu
                    subject={reservation.guestName ?? reservation.id}
                    actions={[
                      { key: 'change', label: 'Change room', hidden: !reservation.roomId, onClick: () => setSelectedReservation(reservation) },
                      {
                        key: 'override',
                        label: 'Let in without payment',
                        hidden: !canOverride || !reservation.checkInPayment || reservation.checkInPayment.met,
                        onClick: () => { setOverrideReason(''); setOverriding(reservation); }
                      },
                      {
                        key: 'qroom',
                        label: 'Move to Q-Room',
                        hidden: Boolean(reservation.isQRoom),
                        onClick: () =>
                          void reservationOpsService
                            .setQRoom(reservation.id, { priority: 1, preStayCharging: true, releaseRoom: !reservation.roomId })
                            .then(() => load())
                      }
                    ]}
                  />
                </Stack>
              )
            }
          ]}
        />

        <TakeStayPaymentDialog
          open={Boolean(paying)}
          reservation={paying ? { id: paying.id, guestName: paying.guestName, roomNumber: paying.roomNumber } : null}
          due={paying?.checkInPayment ? Math.max(paying.checkInPayment.required - paying.checkInPayment.paid, 0) : undefined}
          onClose={() => setPaying(null)}
          onPaid={() => {
            setPaying(null);
            void load();
          }}
        />

        <RoomAssignmentDialog
          open={Boolean(selectedReservation)}
          reservation={selectedReservation}
          title={selectedReservation?.roomId ? 'Change Room' : 'Assign Room'}
          onClose={() => setSelectedReservation(null)}
          onAssign={async (roomId, reason) => {
            if (!selectedReservation) return;
            if (selectedReservation.roomId) {
              await reservationOpsService.moveRoom(selectedReservation.id, roomId, reason);
            } else {
              await reservationOpsService.assignRoom(selectedReservation.id, roomId);
            }
            await load();
          }}
        />
        <Dialog open={Boolean(extrasFor)} onClose={() => setExtrasFor(null)} fullWidth maxWidth="sm">
          <DialogTitle>Guest add-ons — {extrasFor?.guestName}</DialogTitle>
          <DialogContent>
            {extrasFor && <GuestExtrasSection bookingId={extrasFor.id} />}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setExtrasFor(null)}>Done</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={Boolean(overriding)} onClose={() => setOverriding(null)} fullWidth maxWidth="xs">
          <DialogTitle>Check in without the required payment</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Alert severity="warning">
                {overriding?.guestName}: {formatCurrency(overriding?.checkInPayment?.paid ?? 0)} of {formatCurrency(overriding?.checkInPayment?.required ?? 0)} paid. This is recorded in the audit trail and shown on the folio.
              </Alert>
              <TextField autoFocus fullWidth multiline minRows={2} label="Reason *" placeholder="e.g. Corporate guest; company transfer confirmed but not yet cleared" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOverriding(null)}>Cancel</Button>
            <Button
              variant="contained"
              color="warning"
              disabled={overrideReason.trim().length < 5}
              onClick={async () => {
                if (!overriding) return;
                try {
                  await reservationOpsService.overrideCheckInPayment(overriding.id, overrideReason.trim());
                  setOverriding(null);
                  await load();
                } catch (err) {
                  setError(getApiErrorMessage(err, 'Could not record the override'));
                }
              }}
            >
              Allow check-in
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  );
};

export const CheckOutPage = () => {
  const navigate = useNavigate();
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const { on } = useWebSocket();
  const [targetDate, setTargetDate] = useState(todayDate());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<ReservationRecord[]>([]);
  const [zeroBalanceOnly, setZeroBalanceOnly] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await reservationOpsService.listDepartures(targetDate));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load departures'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetDate]);

  useEffect(() => {
    const unsubscribers = [
      on('hotel.reservation.checked_out', () => void load()),
      on('hotel.reservation.updated', () => void load())
    ];
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, targetDate]);

  const filteredRows = zeroBalanceOnly ? rows.filter((reservation) => reservation.balance <= 0) : rows;

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', md: 'center' }}
          spacing={2}
          sx={{ mb: 3 }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Check-Out Queue
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Departures with quick checkout for zero-balance guests.
            </Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} size="small" />
            <TextField
              select
              label="Filter"
              value={zeroBalanceOnly ? 'ZERO' : 'ALL'}
              onChange={(event) => setZeroBalanceOnly(event.target.value === 'ZERO')}
              size="small"
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="ALL">All Departures</MenuItem>
              <MenuItem value="ZERO">Zero Balance Only</MenuItem>
            </TextField>
          </Stack>
        </Stack>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <DataTable
          rows={filteredRows}
          rowKey={(reservation) => reservation.id}
          defaultRowsPerPage={10}
          emptyText="No departures found for the selected date."
          columns={[
            { key: 'bookingNumber', label: 'Booking #', minWidth: 140 },
            { key: 'guestName', label: 'Guest', minWidth: 180 },
            {
              key: 'roomNumber',
              label: 'Room',
              minWidth: 220,
              render: (reservation) => (
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <span>{reservation.roomNumber}</span>
                  {/* Event rooms are reconciled on their event, so the tag names it. */}
                  {reservation.event && (
                    <Chip size="small" color="secondary" label={`Event: ${reservation.event.name}`} onClick={() => navigate(`/business/events/${reservation.event!.id}`)} />
                  )}
                </Stack>
              )
            },
            {
              key: 'balance',
              label: 'Balance',
              minWidth: 130,
              render: (reservation) => `₦${reservation.balance.toLocaleString()}`
            },
            {
              key: 'status',
              label: 'Status',
              minWidth: 130,
              render: (reservation) => (
                <Chip size="small" label={reservationStatusLabel(reservation.status)} color={statusColor(reservation.status) as 'default'} />
              )
            },
            {
              key: 'actions',
              label: 'Action',
              minWidth: 180,
              render: (reservation) => (
                <Stack direction="row" spacing={1}>
                  {reservation.event && (
                    <Button size="small" variant="outlined" color="secondary" onClick={() => navigate(`/business/events/${reservation.event!.id}`)}>
                      Collect payment
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={reservation.status !== 'CHECKED_IN'}
                    onClick={() => navigate(`/business/reservations/${reservation.id}/checkout`)}
                  >
                    Review charges
                  </Button>
                  <Button
                    size="small"
                    color="warning"
                    disabled={reservation.status !== 'CHECKED_IN'}
                    onClick={() => setCheckoutId(reservation.id)}
                  >
                    Settle & check out
                  </Button>
                </Stack>
              )
            }
          ]}
        />
        <CheckoutSettlementDialog
          reservationId={checkoutId}
          onClose={() => {
            setCheckoutId(null);
            void load();
          }}
          onCheckedOut={() => {
            setCheckoutId(null);
            void load();
          }}
        />
      </Container>
    </Layout>
  );
};

export const QRoomPage = () => {
  const roomTypeName = useRoomTypeNames();
  const { on } = useWebSocket();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<QRoomRecord[]>([]);
  const [eligible, setEligible] = useState<ReservationRecord[]>([]);
  const [selectedReservation, setSelectedReservation] = useState<ReservationRecord | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [queueRows, arrivalRows] = await Promise.all([
        reservationOpsService.listQRoomQueue(),
        reservationOpsService.listArrivals(todayDate())
      ]);
      // Event rooms have their own section; these lists are ordinary reservations.
      setQueue(queueRows.filter((reservation) => !reservation.eventBookingId));
      setEligible(arrivalRows.filter((reservation) => !reservation.eventBookingId && !reservation.isQRoom && reservation.status !== 'CHECKED_IN'));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load Q-room data'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const unsubscribers = [
      on('hotel.reservation.updated', () => void load()),
      on('hotel.room.updated', () => void load()),
      on('hotel.stay_view.updated', () => void load())
    ];
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Q-Room
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Early arrivals and pre-stay charging queue with direct room assignment.
            </Typography>
          </Box>
          <Button variant="outlined" onClick={() => void load()} disabled={loading}>
            Refresh
          </Button>
        </Stack>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={12} md={4}>
            <StaySummaryCard label="Queued Reservations" value={queue.length} />
          </Grid>
          <Grid item xs={12} md={4}>
            <StaySummaryCard label="Pre-Stay Charging Enabled" value={queue.filter((row) => row.preStayCharging).length} />
          </Grid>
          <Grid item xs={12} md={4}>
            <StaySummaryCard label="Eligible Arrivals" value={eligible.length} />
          </Grid>
        </Grid>

        <EventRoomsSection onChanged={() => void load()} />

        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
            Queue Candidates
          </Typography>
          <DataTable
            rows={eligible}
            rowKey={(reservation) => reservation.id}
            defaultRowsPerPage={5}
            emptyText="No arrivals available to move into Q-room."
            columns={[
              { key: 'guestName', label: 'Guest', minWidth: 180 },
              {
                key: 'roomNumber',
                label: 'Current Room',
                minWidth: 150,
                render: (reservation) => reservation.roomId ? reservation.roomNumber : 'Unassigned'
              },
              {
                key: 'requestedRoomType',
                label: 'Requested Type',
                minWidth: 150,
                render: (reservation) => roomTypeName(reservation.requestedRoomType) || '—'
              },
              {
                key: 'action',
                label: 'Action',
                minWidth: 220,
                render: (reservation) => (
                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small"
                      onClick={() =>
                        void reservationOpsService
                          .setQRoom(reservation.id, {
                            priority: 1,
                            preStayCharging: true,
                            releaseRoom: !reservation.roomId
                          })
                          .then(() => load())
                      }
                    >
                      Queue
                    </Button>
                    {!reservation.roomId && (
                      <Button size="small" onClick={() => setSelectedReservation(reservation)}>
                        Assign
                      </Button>
                    )}
                  </Stack>
                )
              }
            ]}
          />
        </Paper>

        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
            Q-Room Queue
          </Typography>
          <DataTable
            rows={queue}
            rowKey={(reservation) => reservation.id}
            defaultRowsPerPage={10}
            emptyText="Q-room queue is empty."
            columns={[
              { key: 'guestName', label: 'Guest', minWidth: 180 },
              {
                key: 'requestedRoomType',
                label: 'Requested Type',
                minWidth: 150,
                render: (reservation) => roomTypeName(reservation.requestedRoomType) || '—'
              },
              {
                key: 'priority',
                label: 'Priority',
                minWidth: 120,
                render: (reservation) => reservation.priority
              },
              {
                key: 'createdAt',
                label: 'Queued',
                minWidth: 180,
                render: (reservation) => new Date(reservation.createdAt).toLocaleString()
              },
              {
                key: 'preStayCharging',
                label: 'Pre-Stay',
                minWidth: 120,
                render: (reservation) => (reservation.preStayCharging ? 'Enabled' : 'Off')
              },
              {
                key: 'action',
                label: 'Action',
                minWidth: 220,
                render: (reservation) => (
                  <Stack direction="row" spacing={1}>
                    <Button size="small" onClick={() => setSelectedReservation(reservation)}>
                      Assign Room
                    </Button>
                    <Button
                      size="small"
                      color="success"
                      disabled={!reservation.roomId}
                      onClick={() => void reservationOpsService.checkIn(reservation.id).then(() => load())}
                    >
                      Check In
                    </Button>
                  </Stack>
                )
              }
            ]}
          />
        </Paper>

        <RoomAssignmentDialog
          open={Boolean(selectedReservation)}
          reservation={selectedReservation}
          title="Assign Q-Room Reservation"
          onClose={() => setSelectedReservation(null)}
          onAssign={async (roomId) => {
            if (!selectedReservation) return;
            if (selectedReservation.isQRoom) {
              await reservationOpsService.assignFromQRoom(selectedReservation.id, roomId);
            } else {
              await reservationOpsService.assignRoom(selectedReservation.id, roomId);
            }
            await load();
          }}
        />
        <EventRoomBlocks />
      </Container>
    </Layout>
  );
};

export const StayViewPage = () => {
  const roomTypeName = useRoomTypeNames();
  const { on } = useWebSocket();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState(todayDate());
  const [days, setDays] = useState(7);
  const [stayView, setStayView] = useState<StayViewPayload | null>(null);
  const [dragReservation, setDragReservation] = useState<ReservationRecord | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setStayView(await reservationOpsService.listStayView(startDate, days));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load stay view'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, days]);

  useEffect(() => {
    const unsubscribers = [
      on('hotel.stay_view.updated', () => void load()),
      on('hotel.reservation.updated', () => void load()),
      on('hotel.reservation.created', () => void load()),
      on('hotel.reservation.checked_in', () => void load()),
      on('hotel.reservation.checked_out', () => void load()),
      on('hotel.room.updated', () => void load())
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, startDate, days]);

  const dates = useMemo(() => {
    const start = new Date(startDate);
    return Array.from({ length: days }).map((_, idx) => {
      const date = new Date(start);
      date.setDate(start.getDate() + idx);
      return date.toISOString().slice(0, 10);
    });
  }, [startDate, days]);

  const handleDrop = async (roomId: string) => {
    if (!dragReservation) {
      return;
    }

    if (dragReservation.isQRoom) {
      await reservationOpsService.assignFromQRoom(dragReservation.id, roomId);
    } else if (dragReservation.roomId) {
      await reservationOpsService.moveRoom(dragReservation.id, roomId);
    } else {
      await reservationOpsService.assignRoom(dragReservation.id, roomId);
    }

    setDragReservation(null);
    await load();
  };

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', md: 'center' }}
          spacing={2}
          sx={{ mb: 3 }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Stay View
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Real occupancy board with unassigned bookings and drag-to-assign room moves.
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} size="small" />
            <TextField
              select
              label="Days"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
              size="small"
              sx={{ minWidth: 120 }}
            >
              <MenuItem value={7}>7 Days</MenuItem>
              <MenuItem value={14}>14 Days</MenuItem>
              <MenuItem value={30}>30 Days</MenuItem>
            </TextField>
          </Stack>
        </Stack>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {stayView && (
          <>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={12} sm={6} md={2}>
                <StaySummaryCard label="Total Rooms" value={stayView.summary.totalRooms} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <StaySummaryCard label="Vacant" value={stayView.summary.vacant} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <StaySummaryCard label="Occupied" value={stayView.summary.occupied} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <StaySummaryCard label="Dirty" value={stayView.summary.dirty} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <StaySummaryCard label="Due Out" value={stayView.summary.dueOut} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <StaySummaryCard label="Blocked" value={stayView.summary.blocked} />
              </Grid>
            </Grid>

            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={12} lg={4}>
                <Paper sx={{ p: 2, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
                    Unassigned Bookings
                  </Typography>
                  <Stack spacing={1.25}>
                    {stayView.unassignedBookings.length === 0 && (
                      <Typography variant="body2" color="text.secondary">
                        No unassigned bookings for the selected window.
                      </Typography>
                    )}
                    {stayView.unassignedBookings.map((reservation) => (
                      <Paper
                        key={reservation.id}
                        variant="outlined"
                        draggable
                        onDragStart={() => setDragReservation(reservation)}
                        sx={{ p: 1.5, cursor: 'grab' }}
                      >
                        <Typography sx={{ fontWeight: 700 }}>{reservation.guestName}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {roomTypeName(reservation.requestedRoomType) || 'Open type'} · {new Date(reservation.checkIn).toLocaleDateString()}
                        </Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Paper>
              </Grid>

              <Grid item xs={12} lg={8}>
                <Paper sx={{ p: 2, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
                    Rate Lookup
                  </Typography>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700 }}>Room Type</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Base Rate</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Available</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {stayView.rates.map((rate) => (
                        <TableRow key={rate.roomType}>
                          <TableCell>{roomTypeName(rate.roomType)}</TableCell>
                          <TableCell>₦{rate.baseRate.toLocaleString()}</TableCell>
                          <TableCell>{rate.availableRooms}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Paper>
              </Grid>
            </Grid>

            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
                Room Grid
              </Typography>
              <Grid container spacing={2}>
                {stayView.rooms.map((room) => (
                  <Grid item xs={12} sm={6} lg={4} xl={3} key={room.id}>
                    <Paper
                      variant="outlined"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => void handleDrop(room.id)}
                      sx={{
                        p: 2,
                        minHeight: 220,
                        borderColor:
                          room.status === 'AVAILABLE'
                            ? 'success.light'
                            : room.status === 'CLEANING'
                              ? 'warning.light'
                              : room.status === 'OCCUPIED'
                                ? 'info.light'
                                : room.status === 'MAINTENANCE'
                                  ? 'error.light'
                                  : 'divider'
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {room.roomNumber}
                        </Typography>
                        <Chip size="small" label={room.status} color={room.status === 'MAINTENANCE' ? 'error' : room.status === 'CLEANING' ? 'warning' : room.status === 'OCCUPIED' ? 'info' : 'success'} />
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        {roomTypeName(room.roomType)} · Floor {room.floor}
                      </Typography>
                      <Divider sx={{ mb: 1.5 }} />
                      <Stack spacing={1}>
                        {room.reservations.length === 0 && (
                          <Typography variant="body2" color="text.secondary">
                            No reservations in this window.
                          </Typography>
                        )}
                        {room.reservations.map((reservation) => (
                          <Paper
                            key={reservation.id}
                            variant="outlined"
                            draggable
                            onDragStart={() => setDragReservation(reservation)}
                            sx={{ p: 1.25, cursor: 'grab' }}
                          >
                            <Typography sx={{ fontWeight: 700 }}>{reservation.guestName}</Typography>
                            <Typography variant="body2" color="text.secondary">
                              {new Date(reservation.checkIn).toLocaleDateString()} - {new Date(reservation.checkOut).toLocaleDateString()}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {dates[0]} to {dates[dates.length - 1]} · {reservation.status}
                            </Typography>
                          </Paper>
                        ))}
                      </Stack>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Paper>
          </>
        )}
      </Container>
    </Layout>
  );
};
