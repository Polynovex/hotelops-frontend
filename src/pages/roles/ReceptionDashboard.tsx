import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import { BlockRounded, EventAvailableOutlined, EventNoteOutlined, KingBedOutlined, MeetingRoomOutlined } from '@mui/icons-material';
import { format } from 'date-fns';
import { designTokens as dt } from '../../theme/theme';
import { useNavigate } from 'react-router-dom';
import LoginRounded from '@mui/icons-material/LoginRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import HotelRounded from '@mui/icons-material/HotelRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import PeopleAltRounded from '@mui/icons-material/PeopleAltRounded';
import CleaningServicesRounded from '@mui/icons-material/CleaningServicesRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import BadgeRounded from '@mui/icons-material/BadgeRounded';
import {
  DashboardShell,
  MetricCard,
  MetricGrid,
  QuickActions,
  SectionBlock,
  ShiftStatusBar,
  StatRows,
  RoomStatusPanel,
  panelSx
} from '../../components/dashboard';
import type { QuickAction, StatRowItem } from '../../components/dashboard';
import { DashboardOverview, dashboardService } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { getApiErrorMessage } from '../../utils/apiError';

/**
 * The front desk's landing screen.
 *
 * Receptionists and front office managers previously signed in to the shift
 * page — an otherwise empty screen holding one button — and had to find
 * arrivals, departures and room status through the sidebar. This answers the
 * questions the desk actually opens the day with: who is arriving, who is
 * leaving, how full are we, and which rooms are ready to sell.
 *
 * Every figure comes from the same /dashboard payload the owner's view uses;
 * front-desk roles are authorised for it, so nothing here is estimated.
 */
const ReceptionDashboard = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOverview(await dashboardService.getOverview());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load today’s figures.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const widgets = overview?.widgets;
  const rooms = overview?.roomStatus;

  const firstName = user?.firstName?.trim() || 'there';

  const actions: QuickAction[] = [
    {
      label: 'New reservation',
      hint: 'Walk-in or phone booking',
      icon: CalendarMonthRounded,
      primary: true,
      onClick: () => navigate('/business/reservations/create')
    },
    {
      label: 'Check in',
      hint: 'Today’s arrivals',
      icon: LoginRounded,
      onClick: () => navigate('/business/reservations/arrivals')
    },
    {
      label: 'Check out',
      hint: 'Due to leave',
      icon: LogoutRounded,
      onClick: () => navigate('/business/reservations/departures')
    },
    {
      label: 'Stay view',
      hint: 'Room-by-room calendar',
      icon: EventAvailableRounded,
      onClick: () => navigate('/reception/stay-view')
    },
    {
      label: 'In-house',
      hint: 'Guests staying now',
      icon: HotelRounded,
      onClick: () => navigate('/business/reservations/in-house')
    },
    {
      label: 'Guest profiles',
      hint: 'Search and history',
      icon: BadgeRounded,
      onClick: () => navigate('/business/profiles')
    }
  ];

  /**
   * Rooms that cannot be sold until somebody does something.
   *
   * Surfaced as a single figure because it is the one number on this screen
   * that is a task rather than a statistic.
   */
  const needsAttention = (rooms?.dirty ?? 0) + (rooms?.outOfOrder ?? 0);

  const sellable = rooms?.vacant ?? 0;
  const occupancy = widgets?.occupancyRate ?? 0;

  const activityIcon = (type: string) =>
    type === 'CHECK_IN'
      ? { icon: LoginRounded, color: dt.green }
      : type === 'CHECK_OUT'
        ? { icon: LogoutRounded, color: dt.violet }
        : type === 'CANCEL_RESERVATION'
          ? { icon: BlockRounded, color: dt.red }
          : type === 'UPDATE_RESERVATION'
            ? { icon: EventNoteOutlined, color: dt.blue }
            : { icon: KingBedOutlined, color: '#E8A317' };

  const deskRows: StatRowItem[] = [
    { label: 'Ready to sell', helper: 'Vacant and clean', value: sellable, icon: MeetingRoomOutlined, color: dt.green, onClick: () => navigate('/business/rooms/status-board') },
    { label: 'Needs housekeeping', helper: 'Dirty or out of order', value: needsAttention, icon: CleaningServicesRounded, color: needsAttention > 0 ? dt.red : dt.textMuted, onClick: () => navigate('/business/rooms/status-board') },
    { label: 'Arrivals today', helper: 'Guests expected today', value: widgets?.arrivalsToday ?? 0, icon: EventAvailableOutlined, color: '#E8A317', onClick: () => navigate('/business/reservations/arrivals') },
    { label: 'In-house guests', helper: 'Currently staying', value: widgets?.inHouseGuests ?? 0, icon: KingBedOutlined, color: dt.green, onClick: () => navigate('/business/reservations/in-house') },
    { label: 'Due out', helper: 'Requires attention', value: rooms?.dueOut ?? 0, icon: LogoutRounded, color: '#F08A24', onClick: () => navigate('/business/reservations/departures') }
  ];

  return (
    <DashboardShell
      eyebrow="Front desk"
      title={`Welcome back, ${firstName}`}
      subtitle="Everything the desk needs for today, in the order the day happens."
      onRefresh={() => void load()}
      refreshing={loading}
    >
      <ShiftStatusBar />

      {error ? (
        <Alert severity="warning" action={<Button size="small" onClick={() => void load()}>Retry</Button>}>
          {error}
        </Alert>
      ) : null}

      <SectionBlock title="Today at a glance">
        <MetricGrid>
          <MetricCard
            label="Arrivals today"
            value={widgets?.arrivalsToday ?? 0}
            caption="Guests expected"
            icon={LoginRounded}
            loading={loading}
            tone={(widgets?.arrivalsToday ?? 0) > 0 ? 'primary' : 'neutral'}
            onClick={() => navigate('/business/reservations/arrivals')}
          />
          <MetricCard
            label="Due out"
            value={rooms?.dueOut ?? 0}
            caption="Checking out today"
            icon={LogoutRounded}
            loading={loading}
            tone={(rooms?.dueOut ?? 0) > 0 ? 'attention' : 'neutral'}
            onClick={() => navigate('/business/reservations/departures')}
          />
          <MetricCard
            label="In house"
            value={widgets?.inHouseGuests ?? 0}
            caption="Guests staying tonight"
            icon={PeopleAltRounded}
            loading={loading}
            onClick={() => navigate('/business/reservations/in-house')}
          />
          <MetricCard
            label="Occupancy"
            value={`${Math.round(occupancy)}%`}
            caption={`${widgets?.occupiedRooms ?? 0} of ${widgets?.totalRooms ?? 0} rooms`}
            icon={HotelRounded}
            loading={loading}
            tone={occupancy >= 80 ? 'good' : 'neutral'}
          />
        </MetricGrid>
      </SectionBlock>

      <SectionBlock title="Quick actions">
        <QuickActions actions={actions} />
      </SectionBlock>

      {/* Room status + front desk, as on the owner dashboard */}
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} alignItems="stretch">
        <RoomStatusPanel
          counts={{
            clean: rooms?.clean ?? 0,
            dirty: rooms?.dirty ?? 0,
            occupied: rooms?.occupied ?? 0,
            reserved: rooms?.reserved ?? 0,
            outOfOrder: rooms?.outOfOrder ?? 0,
            dueOut: rooms?.dueOut ?? 0
          }}
          description="What you can sell right now."
          onOpenBoard={() => navigate('/business/rooms/status-board')}
        />
        <Paper sx={{ ...panelSx, width: { xs: '100%', lg: 340 }, flexShrink: 0, p: 2.5 }}>
          <Box sx={{ pb: 1 }}>
            <Typography variant="h6">Front Desk · Today</Typography>
            <Typography variant="body2" color="text.secondary">Rooms and guests that need the desk.</Typography>
          </Box>
          <StatRows rows={deskRows} />
        </Paper>
      </Stack>

      <SectionBlock card dense title="Recent Activity" description="Check-ins, check-outs and bookings as they happen.">
        {overview?.recentActivity?.length ? (
          <StatRows
            inset
            rows={overview.recentActivity.slice(0, 8).map((entry) => {
              const a = activityIcon(entry.type);
              return {
                label: entry.label,
                helper: [entry.details, entry.actorName].filter(Boolean).join(' · '),
                value: (
                  <Typography component="span" sx={{ fontSize: '0.8125rem', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                    {format(new Date(entry.createdAt), 'MMM dd · HH:mm')}
                  </Typography>
                ),
                icon: a.icon,
                color: a.color,
                onClick: entry.entityId ? () => navigate(`/business/reservations/${entry.entityId}`) : undefined
              };
            })}
          />
        ) : (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <Typography variant="subtitle2">Nothing yet today</Typography>
            <Typography variant="caption">Check-ins, check-outs and new bookings will appear here as they happen.</Typography>
          </Box>
        )}
      </SectionBlock>
    </DashboardShell>
  );
};

export default ReceptionDashboard;
