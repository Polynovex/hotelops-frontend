import React, { startTransition, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { alpha, darken } from '@mui/material/styles';
import {
  ApartmentOutlined,
  BlockRounded,
  CalendarTodayOutlined,
  EventAvailableOutlined,
  EventNoteOutlined,
  KingBedOutlined,
  LockOutlined,
  LoginRounded,
  LogoutRounded,
  MeetingRoomOutlined,
  MoreHorizRounded,
  RefreshRounded,
  ScheduleRounded,
  AutoAwesomeOutlined
} from '@mui/icons-material';
import { format } from 'date-fns';
import ChannelAlerts from '../components/dashboard/ChannelAlerts';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import Layout from '../components/Layout';
import LogoLoader from '../components/LogoLoader';
import { DashboardActivityType, DashboardOverview, dashboardService } from '../services/api';
import { useAuthStore } from '../store/authStore';
import PerformanceMetrics from '../components/PerformanceMetrics';
import { designTokens as dt } from '../theme/theme';

const defaultOverview: DashboardOverview = {
  generatedAt: new Date(0).toISOString(),
  widgets: {
    arrivalsToday: 0,
    inHouseGuests: 0,
    occupancyRate: 0,
    totalRooms: 0,
    occupiedRooms: 0
  },
  roomStatus: {
    clean: 0,
    dirty: 0,
    occupied: 0,
    reserved: 0,
    outOfOrder: 0,
    vacant: 0,
    blocked: 0,
    dueOut: 0,
    total: 0
  },
  revenue: {
    today: 0,
    month: 0,
    posSales: 0
  },
  recentActivity: []
};

const activityOptions: Array<{
  value: 'ALL' | DashboardActivityType;
  label: string;
}> = [
  { value: 'ALL', label: 'All activity' },
  { value: 'CREATE_RESERVATION', label: 'New bookings' },
  { value: 'UPDATE_RESERVATION', label: 'Amendments' },
  { value: 'CANCEL_RESERVATION', label: 'Cancellations' },
  { value: 'CHECK_IN', label: 'Check-ins' },
  { value: 'CHECK_OUT', label: 'Check-outs' }
];

const DashboardPage: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const user = useAuthStore((state) => state.user);
  const [overview, setOverview] = useState<DashboardOverview>(defaultOverview);
  const [loading, setLoading] = useState(true);
  const [runningAudit, setRunningAudit] = useState(false);
  const [error, setError] = useState('');
  const [activityFilter, setActivityFilter] = useState<'ALL' | DashboardActivityType>('ALL');
  // TablePagination counts pages from 0; the API counts from 1.
  const [activityPage, setActivityPage] = useState(0);
  const [activityPageSize, setActivityPageSize] = useState(10);
  const [activityLoading, setActivityLoading] = useState(false);
  const isDark = theme.palette.mode === 'dark';
  const occupancyPercent = Number(overview.widgets.occupancyRate || 0);
  const canRunNightAudit = user?.role === 'ACCOUNTANT';

  const loadDashboard = async (nextFilter: 'ALL' | DashboardActivityType = activityFilter) => {
    setLoading(true);
    setError('');
    try {
      const response = await dashboardService.getOverview(nextFilter, { page: activityPage + 1, pageSize: activityPageSize });
      startTransition(() => setOverview(response));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard(activityFilter);
  }, [activityFilter]);

  // Paging only refreshes the activity table, not the whole dashboard.
  const loadActivityPage = async (page: number, pageSize: number) => {
    setActivityLoading(true);
    try {
      const response = await dashboardService.getOverview(activityFilter, { page: page + 1, pageSize });
      startTransition(() =>
        setOverview((current) => ({
          ...current,
          recentActivity: response.recentActivity,
          recentActivityPagination: response.recentActivityPagination
        }))
      );
      // The server moves a page past the end back to the last page.
      setActivityPage((response.recentActivityPagination?.page ?? page + 1) - 1);
    } catch (err: unknown) {
      enqueueSnackbar(err instanceof Error ? err.message : 'Failed to load activity', { variant: 'error' });
    } finally {
      setActivityLoading(false);
    }
  };

  const activityTotal = overview.recentActivityPagination?.total ?? overview.recentActivity.length;
  // Older servers ignore paging and send one list, so split it here instead.
  const activityRows = overview.recentActivityPagination
    ? overview.recentActivity
    : overview.recentActivity.slice(activityPage * activityPageSize, (activityPage + 1) * activityPageSize);

  const runNightAudit = async () => {
    setRunningAudit(true);
    try {
      await dashboardService.runNightAudit();
      enqueueSnackbar('Night audit completed', { variant: 'success' });
      await loadDashboard(activityFilter);
    } catch (err: unknown) {
      enqueueSnackbar(err instanceof Error ? err.message : 'Night audit failed', { variant: 'error' });
    } finally {
      setRunningAudit(false);
    }
  };

  /** Soft tile colours from the design; dark mode uses translucent tints. */
  const soft = (light: string, accent: string) => (isDark ? alpha(accent, 0.18) : light);
  const rs = overview.roomStatus;

  const statusTiles = [
    { label: 'Available clean', count: rs.clean, bg: soft(dt.greenSoft, dt.green), color: dt.green, icon: MeetingRoomOutlined },
    { label: 'Dirty', count: rs.dirty, bg: soft(dt.redSoft, dt.red), color: dt.red, icon: AutoAwesomeOutlined },
    { label: 'Occupied', count: rs.occupied, bg: soft(dt.blueSoft, dt.blue), color: dt.blue, icon: KingBedOutlined },
    { label: 'Reserved', count: rs.reserved, bg: soft(dt.amberSoft, dt.amber), color: dt.amber, icon: CalendarTodayOutlined },
    { label: 'Out of order', count: rs.outOfOrder, bg: isDark ? alpha('#FFFFFF', 0.06) : dt.subtle, color: dt.textMuted, icon: LockOutlined },
    { label: 'Due out', count: rs.dueOut, bg: soft(dt.orangeSoft, '#F08A24'), color: '#F08A24', icon: LogoutRounded }
  ];

  // One tick per room, coloured by status, as on the design's room strip.
  const ticks = [
    ...Array(rs.clean).fill(dt.green),
    ...Array(rs.dirty).fill(dt.red),
    ...Array(rs.occupied).fill(dt.blue),
    ...Array(rs.reserved).fill(dt.amber),
    ...Array(rs.outOfOrder).fill(dt.textMuted)
  ].slice(0, 120) as string[];

  const usage = overview.packageUsage;
  const frontDeskRows = [
    { label: 'Arrivals today', helper: 'Guests expected today', value: overview.widgets.arrivalsToday, icon: EventAvailableOutlined, color: '#E8A317', path: '/business/reservations/arrivals' },
    { label: 'In-house guests', helper: 'Currently staying', value: overview.widgets.inHouseGuests, icon: KingBedOutlined, color: dt.green, path: '/business/reservations/in-house' },
    { label: 'Occupancy', helper: `${overview.widgets.occupiedRooms}/${overview.widgets.totalRooms} rooms`, value: `${occupancyPercent.toFixed(1)}%`, icon: ApartmentOutlined, color: dt.blue, path: '/business/rooms/status-board' },
    {
      label: 'Package usage',
      helper: usage?.planName ?? 'Your plan',
      value: usage?.limit != null ? `${usage.used} of ${usage.limit}` : `${usage?.used ?? overview.widgets.totalRooms} rooms`,
      icon: MeetingRoomOutlined,
      color: usage?.limit != null && usage.used >= usage.limit ? dt.red : dt.violet,
      path: '/business/subscription'
    },
    { label: 'Due out', helper: 'Requires attention', value: rs.dueOut, icon: LogoutRounded, color: '#F08A24', path: '/business/rooms/status-board' }
  ];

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

  const card = {
    bgcolor: 'background.paper',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: '12px',
    boxShadow: 'none'
  } as const;
  const iconTile = (color: string) => ({
    width: 36,
    height: 36,
    borderRadius: '10px',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    color,
    bgcolor: isDark ? alpha(color, 0.18) : 'transparent',
    '& svg': { fontSize: 18 }
  });

  return (
    <Layout>
      <Stack spacing={3}>
        {/* Greeting */}
        <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ md: 'center' }} justifyContent="space-between" spacing={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h4" component="h1">
              Welcome back, {user?.firstName || user?.name || 'team'}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              A quick view of your hotel&apos;s current performance.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexShrink: 0 }}>
            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ ...card, borderRadius: '10px', px: 1.5, py: 1.25 }}
            >
              <CalendarTodayOutlined sx={{ fontSize: 16 }} />
              <Typography sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Month</Typography>
              <Box sx={{ width: '1px', height: 16, bgcolor: 'divider' }} />
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{format(new Date(), 'dd MMM yyyy')}</Typography>
            </Stack>
            <Button
              variant="contained"
              color="secondary"
              startIcon={<RefreshRounded />}
              onClick={() => void loadDashboard(activityFilter)}
              disabled={loading || runningAudit}
            >
              Refresh
            </Button>
          </Stack>
        </Stack>

        {/* Performance this month (shared KPI cards) */}
        <Box sx={{ position: 'relative' }}>
          <Stack direction="row" alignItems="center" spacing={0.75} sx={{ position: 'absolute', right: 0, top: 2 }}>
            <ScheduleRounded sx={{ fontSize: 14, color: 'primary.main' }} />
            <Typography variant="caption" color="text.primary">
              Updated {format(new Date(overview.generatedAt), 'MMM dd, HH:mm')}
            </Typography>
          </Stack>
          <Box sx={{ '& > .MuiBox-root': { mb: 0 } }}>
            <PerformanceMetrics />
          </Box>
        </Box>

        {(loading || runningAudit) && <LogoLoader inline minHeight={80} label={runningAudit ? 'Running night audit' : 'Refreshing dashboard'} />}
        {error && <Alert severity="error">{error}</Alert>}
        <ChannelAlerts />

        {/* Room status + front desk */}
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} alignItems="stretch">
          <Paper sx={{ ...card, flex: 1, minWidth: 0, p: 2.5 }}>
            <Stack direction="row" alignItems="center" sx={{ mb: 2.25 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h6">Room Status</Typography>
                <Typography variant="body2" color="text.secondary">Live inventory overview.</Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                onClick={() => navigate('/business/rooms/status-board')}
                sx={{ color: 'primary.main', borderColor: 'primary.main', '&:hover': { borderColor: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.06) } }}
              >
                Open board
              </Button>
            </Stack>

            {/* Room strip */}
            <Stack spacing={1} sx={{ mb: 2.25 }}>
              <Stack direction="row" spacing="3px" sx={{ height: 32 }}>
                {ticks.length > 0 ? (
                  ticks.map((color, i) => <Box key={i} sx={{ flex: 1, minWidth: 0, borderRadius: '2px', bgcolor: color }} />)
                ) : (
                  <Box sx={{ flex: 1, borderRadius: '2px', bgcolor: 'divider' }} />
                )}
              </Stack>
              <Box sx={{ height: 4, borderRadius: '2px', bgcolor: isDark ? alpha('#FFFFFF', 0.1) : '#E6E6E6' }} />
            </Stack>
            <Stack direction="row" spacing={2.25} flexWrap="wrap" useFlexGap sx={{ mb: 2.25 }}>
              {[
                { label: 'Available clean', value: rs.clean, color: dt.green },
                { label: 'Dirty', value: rs.dirty, color: dt.red },
                { label: 'Occupied', value: rs.occupied, color: dt.blue }
              ].map((l) => (
                <Stack key={l.label} direction="row" spacing={0.75} alignItems="center">
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: l.color }} />
                  <Typography variant="caption">
                    {l.label} · {l.value}
                  </Typography>
                </Stack>
              ))}
            </Stack>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' }, gap: 1.5, mb: 2.25 }}>
              {statusTiles.map((tile) => (
                <Box key={tile.label} sx={{ p: 1.75, borderRadius: '12px', bgcolor: tile.bg }}>
                  <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                    <Typography sx={{ flex: 1, fontSize: '0.6875rem', fontWeight: 500, lineHeight: '16px', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
                      {tile.label}
                    </Typography>
                    <tile.icon sx={{ fontSize: 16, color: tile.color }} />
                  </Stack>
                  <Typography sx={{ fontSize: '1.375rem', fontWeight: 600, lineHeight: '28px', fontVariantNumeric: 'tabular-nums' }}>{tile.count}</Typography>
                </Box>
              ))}
            </Box>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip size="small" variant="outlined" color="success" label={`Vacant ${rs.vacant}`} />
              <Chip size="small" variant="outlined" label={`Blocked ${rs.blocked}`} />
              <Chip size="small" variant="outlined" label={`Today ₦${overview.revenue.today.toLocaleString()}`} />
              <Chip size="small" variant="outlined" label={`POS ₦${overview.revenue.posSales.toLocaleString()}`} />
            </Stack>
          </Paper>

          <Paper sx={{ ...card, width: { xs: '100%', lg: 340 }, flexShrink: 0, p: 2.5 }}>
            <Box sx={{ pb: 1 }}>
              <Typography variant="h6">Front Desk · Today</Typography>
              <Typography variant="body2" color="text.secondary">Everything your front desk needs, in one place.</Typography>
            </Box>
            {frontDeskRows.map((row, i) => (
              <Stack
                key={row.label}
                direction="row"
                spacing={1.5}
                alignItems="center"
                onClick={() => navigate(row.path)}
                sx={{
                  py: 1.5,
                  cursor: 'pointer',
                  borderBottom: i < frontDeskRows.length - 1 ? `1px solid ${theme.palette.divider}` : 'none',
                  '&:hover .fd-label': { color: 'primary.main' }
                }}
              >
                <Box sx={iconTile(row.color)}>
                  <row.icon />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography className="fd-label" sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: '20px' }}>{row.label}</Typography>
                  <Typography noWrap sx={{ fontSize: '0.75rem', lineHeight: '16px', color: 'text.disabled' }}>{row.helper}</Typography>
                </Box>
                <Typography sx={{ fontSize: '1rem', fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{row.value}</Typography>
              </Stack>
            ))}
          </Paper>
        </Stack>

        {/* Recent activity */}
        <Paper sx={{ ...card, p: 2.5, pb: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 1.75 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h6">Recent Activity</Typography>
              <Typography variant="body2" color="text.secondary">Latest front-office reservation activity.</Typography>
            </Box>
            <TextField
              select
              size="small"
              value={activityFilter}
              onChange={(e) => {
                setActivityPage(0);
                setActivityFilter(e.target.value as 'ALL' | DashboardActivityType);
              }}
              sx={{ minWidth: 160, '& .MuiInputBase-input': { fontSize: '0.8125rem', fontWeight: 500 } }}
            >
              {activityOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          {overview.recentActivity.length === 0 ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography variant="subtitle2">No recent activity</Typography>
              <Typography variant="caption">No activity matched the current filter.</Typography>
            </Box>
          ) : (
            <>
            <TableContainer
              sx={{
                border: `1px solid ${isDark ? theme.palette.divider : '#DDDDDD'}`,
                borderRadius: 0,
                maxHeight: 'none',
                opacity: activityLoading ? 0.55 : 1,
                transition: 'opacity 150ms'
              }}
              aria-busy={activityLoading}
            >
              <Table size="small" stickyHeader={false}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ py: 1.5, fontSize: '0.875rem !important' }}>Activity</TableCell>
                    <TableCell sx={{ width: 200, fontSize: '0.875rem !important', display: { xs: 'none', md: 'table-cell' } }}>Reservation</TableCell>
                    <TableCell sx={{ width: 160, fontSize: '0.875rem !important', display: { xs: 'none', sm: 'table-cell' } }}>Staff</TableCell>
                    <TableCell sx={{ width: 200, fontSize: '0.875rem !important' }}>Date &amp; time</TableCell>
                    <TableCell sx={{ width: 56 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {activityRows.map((item) => {
                    const a = activityIcon(item.type);
                    const open = () => item.entityId && navigate(`/business/reservations/${item.entityId}`);
                    return (
                      <TableRow key={item.id} hover sx={{ height: 50, cursor: item.entityId ? 'pointer' : 'default' }} onClick={open}>
                        <TableCell sx={{ py: 0.75 }}>
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <Box sx={iconTile(a.color)}>
                              <a.icon />
                            </Box>
                            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{item.label}</Typography>
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ color: 'text.secondary', display: { xs: 'none', md: 'table-cell' } }}>{item.details || '—'}</TableCell>
                        <TableCell sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'table-cell' } }}>{item.actorName}</TableCell>
                        <TableCell sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>{format(new Date(item.createdAt), 'MMM dd, yyyy · HH:mm')}</TableCell>
                        <TableCell align="center" sx={{ px: 1 }}>
                          {item.entityId && (
                            <Tooltip title="Open reservation">
                              <IconButton
                                size="small"
                                aria-label="Open reservation"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  open();
                                }}
                                sx={{ borderRadius: '8px', ...(isDark ? { border: `1px solid ${alpha('#FFFFFF', 0.6)}` } : {}) }}
                              >
                                <MoreHorizRounded sx={{ fontSize: 16 }} />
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
            <TablePagination
              component="div"
              count={activityTotal}
              page={activityTotal === 0 ? 0 : Math.min(activityPage, Math.max(Math.ceil(activityTotal / activityPageSize) - 1, 0))}
              onPageChange={(_event, nextPage) => {
                setActivityPage(nextPage);
                void loadActivityPage(nextPage, activityPageSize);
              }}
              rowsPerPage={activityPageSize}
              rowsPerPageOptions={[10, 20, 50]}
              onRowsPerPageChange={(event) => {
                const size = Number(event.target.value);
                setActivityPageSize(size);
                setActivityPage(0);
                void loadActivityPage(0, size);
              }}
              labelRowsPerPage="Rows"
              sx={{ mb: 0.5, '& .MuiTablePagination-toolbar': { px: 0.5 } }}
            />
            </>
          )}
        </Paper>

        {canRunNightAudit && (
          <Paper sx={{ ...card, px: 2.5, py: 2 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5}>
              <Box>
                <Typography variant="subtitle2">Accounting Operations</Typography>
                <Typography variant="caption">Run the nightly audit when the day&apos;s front-office operations are complete.</Typography>
              </Box>
              <Button
                variant="contained"
                disabled={loading || runningAudit}
                onClick={() => void runNightAudit()}
                sx={{ '&:hover': { bgcolor: darken(theme.palette.primary.main, 0.12) } }}
              >
                {runningAudit ? 'Running...' : 'Run Night Audit'}
              </Button>
            </Stack>
          </Paper>
        )}
      </Stack>
    </Layout>
  );
};

export default DashboardPage;
