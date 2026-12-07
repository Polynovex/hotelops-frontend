import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useAuthStore } from '../../../store/authStore';
import { useRoomTypeNames } from '../../../hooks/useRoomTypeNames';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  FormControlLabel,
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
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  BuildOutlined,
  CheckCircleOutline,
  CleaningServicesOutlined,
  ErrorOutline,
  HotelOutlined,
  MeetingRoomOutlined,
  Refresh,
  Search,
  Tune
} from '@mui/icons-material';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/Layout';
import LogoLoader from '../../../components/LogoLoader';
import DataTable from '../../../components/common/DataTable';
import RowActionsMenu from '../../../components/common/RowActionsMenu';
import { useSnackbar } from 'notistack';
import { useWebSocket } from '../../../hooks/useWebSocket';
import { getApiErrorMessage } from '../../../utils/apiError';
import {
  ReservationRecord,
  RoomRecord,
  RoomTypeRecord,
  reservationOpsService,
  roomOpsService
} from '../../../services/operations';


/** MUI Chip colour for a room status. Used by the list and detail pages. */
const roomStatusColor = (status: string) => {
  if (status === 'AVAILABLE' || status === 'READY') return 'success';
  if (status === 'OCCUPIED') return 'info';
  if (status === 'CLEANING' || status === 'DIRTY') return 'warning';
  if (status === 'MAINTENANCE') return 'error';
  if (status === 'RESERVED') return 'secondary';
  return 'default';
};

export const RoomStatusBoardPage = () => {
  const roomTypeName = useRoomTypeNames();
  /*
   * Housekeepers only take a room out of order here. Dirty, cleaning and
   * ready follow the tasks a manager assigns, and the server holds them to it.
   */
  const isHousekeeper = useAuthStore((state) => String(state.user?.role || '').toUpperCase()) === 'HOUSEKEEPING';
  const { on } = useWebSocket();
  const { enqueueSnackbar } = useSnackbar();

  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');

  const load = async () => {
    try {
      setLoading(true);
      const data = await roomOpsService.listRooms();
      setRooms(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const unsubscribers = [
      on('hotel.room.updated', () => void load()),
      on('hotel.stay_view.updated', () => void load())
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  /**
   * The server enforces the lifecycle (a housekeeper cannot mark a room ready
   * without inspection, an occupied room can only go dirty or out of order),
   * so its refusal is shown rather than logged to the console.
   */
  const setStatus = async (roomId: string, status: string) => {
    try {
      await roomOpsService.updateRoomStatus(roomId, status);
      await load();
    } catch (error) {
      const data = (error as { response?: { data?: { message?: string; error?: string } } }).response?.data;
      enqueueSnackbar(data?.message || data?.error || 'Could not update the room status', { variant: 'warning' });
    }
  };

  const counts = useMemo(() => {
    return {
      total: rooms.length,
      available: rooms.filter(
        (room) => room.status === 'AVAILABLE' || room.status === 'READY'
      ).length,
      occupied: rooms.filter((room) => room.status === 'OCCUPIED').length,
      dirty: rooms.filter((room) => room.status === 'DIRTY').length,
      cleaning: rooms.filter((room) => room.status === 'CLEANING').length,
      maintenance: rooms.filter(
        (room) => room.status === 'MAINTENANCE'
      ).length,
      reserved: rooms.filter((room) => room.status === 'RESERVED').length
    };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rooms.filter((room) => {
      const matchesSearch =
        !query ||
        room.roomNumber.toLowerCase().includes(query) ||
        room.roomType.toLowerCase().includes(query);

      const matchesFilter =
        filter === 'ALL' ||
        (filter === 'AVAILABLE' &&
          (room.status === 'AVAILABLE' || room.status === 'READY')) ||
        room.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [rooms, search, filter]);

  /**
   * Status badge colours from the theme, so they read correctly in light and
   * dark mode: the status colour as text, a soft tint of it behind.
   */
  const muiTheme = useTheme();
  const tone = (main: string) => ({
    color: main,
    background: alpha(main, muiTheme.palette.mode === 'dark' ? 0.2 : 0.1),
    border: alpha(main, muiTheme.palette.mode === 'dark' ? 0.45 : 0.3)
  });
  const reservedTone = muiTheme.palette.mode === 'dark' ? '#C9A2E8' : '#7154a5';

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
      case 'READY':
        return { label: status === 'READY' ? 'READY' : 'AVAILABLE', ...tone(muiTheme.palette.success.main), icon: <CheckCircleOutline sx={{ fontSize: 18 }} /> };
      case 'OCCUPIED':
        return { label: 'OCCUPIED', ...tone(muiTheme.palette.mode === 'dark' ? '#7FB8D6' : '#2457a6'), icon: <HotelOutlined sx={{ fontSize: 18 }} /> };
      case 'DIRTY':
        return { label: 'DIRTY', ...tone(muiTheme.palette.error.main), icon: <CleaningServicesOutlined sx={{ fontSize: 18 }} /> };
      case 'CLEANING':
        return { label: 'CLEANING', ...tone(muiTheme.palette.warning.main), icon: <CleaningServicesOutlined sx={{ fontSize: 18 }} /> };
      case 'MAINTENANCE':
        return { label: 'OUT OF ORDER', ...tone(muiTheme.palette.error.main), icon: <BuildOutlined sx={{ fontSize: 18 }} /> };
      case 'RESERVED':
        return { label: 'RESERVED', ...tone(reservedTone), icon: <MeetingRoomOutlined sx={{ fontSize: 18 }} /> };
      default:
        return { label: status, color: 'card.body', background: 'card.muted', border: muiTheme.palette.divider, icon: <ErrorOutline sx={{ fontSize: 18 }} /> };
    }
  };

  const statCards = [
    {
      label: 'Total Rooms',
      value: counts.total,
      icon: <MeetingRoomOutlined />,
      accent: '#12304d'
    },
    {
      label: 'Available',
      value: counts.available,
      icon: <CheckCircleOutline />,
      accent: '#16805c'
    },
    {
      label: 'Occupied',
      value: counts.occupied,
      icon: <HotelOutlined />,
      accent: '#2457a6'
    },
    {
      label: 'Dirty',
      value: counts.dirty,
      icon: <CleaningServicesOutlined />,
      accent: '#b4472a'
    },
    {
      label: 'Cleaning',
      value: counts.cleaning,
      icon: <CleaningServicesOutlined />,
      accent: '#b77714'
    },
    {
      label: 'Maintenance',
      value: counts.maintenance,
      icon: <BuildOutlined />,
      accent: '#c0392b'
    }
  ];

  return (
    <Layout>
      <Box
        sx={{
          minHeight: '100%',
          bgcolor: 'background.default',
          py: { xs: 2.5, md: 4 }
        }}
      >
        <Container maxWidth="xl">

          {/* =========================================================
              PAGE HEADER
          ========================================================= */}
          <Paper
            elevation={0}
            sx={{
              borderRadius: 3,
              border: '1px solid', borderColor: 'card.border',
              background:
                (t: { palette: { card: { bg: string; muted: string } } }) => `linear-gradient(135deg, ${t.palette.card.bg} 0%, ${t.palette.card.bg} 100%)`,
              p: { xs: 2.5, md: 3.5 },
              mb: 2.5
            }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', md: 'center' }}
              spacing={2}
            >
              <Box>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{ mb: 0.8 }}
                >
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: '#20a66a',
                      boxShadow: '0 0 0 4px rgba(32,166,106,0.12)'
                    }}
                  />

                  <Typography
                    sx={{
                      fontSize: 12,
                      fontWeight: 800,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: '#16805c'
                    }}
                  >
                    Live Operations
                  </Typography>
                </Stack>

                <Typography
                  sx={{
                    fontSize: { xs: 26, md: 32 },
                    fontWeight: 800,
                    letterSpacing: '-0.025em',
                    color: 'card.header'
                  }}
                >
                  Room Status Board
                </Typography>

                <Typography
                  sx={{
                    mt: 0.6,
                    color: 'card.body',
                    fontSize: 14
                  }}
                >
                  Monitor room readiness and update housekeeping status
                  in real time.
                </Typography>
              </Box>

              <Button
                variant="outlined"
                startIcon={<Refresh />}
                onClick={() => void load()}
                disabled={loading}
                sx={{
                  minWidth: 120,
                  height: 42,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 700,
                  borderColor: 'card.border',
                  color: 'primary.main',
                  backgroundColor: '#fff',
                  '&:hover': {
                    borderColor: 'primary.main',
                    backgroundColor: 'card.muted'
                  }
                }}
              >
                Refresh
              </Button>
            </Stack>
          </Paper>

          {/* =========================================================
              SUMMARY CARDS
          ========================================================= */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                lg: 'repeat(5, 1fr)'
              },
              gap: 1.8,
              mb: 3
            }}
          >
            {statCards.map((stat) => (
              <Paper
                key={stat.label}
                elevation={0}
                sx={{
                  position: 'relative',
                  overflow: 'hidden',
                  p: 2.2,
                  borderRadius: 2.5,
                  border: '1px solid', borderColor: 'card.border',
                  bgcolor: 'card.bg',
                  transition: 'all 180ms ease',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: '0 12px 28px rgba(15, 34, 52, 0.08)',
                    borderColor: 'card.border'
                  }
                }}
              >
                <Box
                  sx={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 4,
                    background: stat.accent
                  }}
                />

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      sx={{
                        fontSize: 12,
                        color: 'card.body',
                        fontWeight: 700,
                        mb: 0.8
                      }}
                    >
                      {stat.label}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 28,
                        lineHeight: 1,
                        fontWeight: 800,
                        color: 'card.header'
                      }}
                    >
                      {stat.value}
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: 1.8,
                      display: 'grid',
                      placeItems: 'center',
                      color: stat.accent,
                      backgroundColor: `${stat.accent}12`
                    }}
                  >
                    {stat.icon}
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Box>

          {/* =========================================================
              ROOM BOARD
          ========================================================= */}
          <Paper
            elevation={0}
            sx={{
              borderRadius: 3,
              border: '1px solid', borderColor: 'card.border',
              bgcolor: 'card.bg',
              overflow: 'hidden'
            }}
          >

            {/* Board toolbar */}
            <Box
              sx={{
                p: { xs: 2, md: 2.5 },
                borderBottom: '1px solid', borderBottomColor: 'card.border'
              }}
            >
              <Stack
                direction={{ xs: 'column', lg: 'row' }}
                spacing={2}
                justifyContent="space-between"
              >
                <Box>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      color: 'card.header',
                      fontSize: 17
                    }}
                  >
                    Room Operations
                  </Typography>

                  <Typography
                    sx={{
                      color: 'card.body',
                      fontSize: 13,
                      mt: 0.4
                    }}
                  >
                    Select a room to update its operational status.
                  </Typography>
                </Box>

                <TextField
                  size="small"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search room or room type..."
                  sx={{
                    width: { xs: '100%', lg: 300 },
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                      backgroundColor: 'card.muted'
                    }
                  }}
                  InputProps={{
                    startAdornment: (
                      <Search
                        sx={{
                          mr: 1,
                          color: 'card.body',
                          fontSize: 20
                        }}
                      />
                    )
                  }}
                />
              </Stack>

              {/* Filters */}
              <Stack
                direction="row"
                spacing={1}
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: 2 }}
              >
                <Button
                  size="small"
                  startIcon={<Tune sx={{ fontSize: 17 }} />}
                  onClick={() => setFilter('ALL')}
                  sx={{
                    borderRadius: 1.8,
                    textTransform: 'none',
                    fontWeight: 700,
                    px: 1.5,
                    backgroundColor:
                      filter === 'ALL' ? 'primary.main' : 'card.muted',
                    color: filter === 'ALL' ? 'primary.contrastText' : 'card.body',
                    '&:hover': {
                      backgroundColor:
                        filter === 'ALL' ? 'primary.dark' : 'card.muted'
                    }
                  }}
                >
                  All Rooms ({counts.total})
                </Button>

                <Button
                  size="small"
                  onClick={() => setFilter('AVAILABLE')}
                  sx={{
                    borderRadius: 1.8,
                    textTransform: 'none',
                    fontWeight: 700,
                    backgroundColor:
                      filter === 'AVAILABLE' ? (theme) => alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.24 : 0.12) : 'card.muted',
                    color:
                      filter === 'AVAILABLE' ? 'success.main' : 'card.body'
                  }}
                >
                  Available ({counts.available})
                </Button>

                <Button
                  size="small"
                  onClick={() => setFilter('OCCUPIED')}
                  sx={{
                    borderRadius: 1.8,
                    textTransform: 'none',
                    fontWeight: 700,
                    backgroundColor:
                      filter === 'OCCUPIED' ? (theme) => alpha(theme.palette.info.main, theme.palette.mode === 'dark' ? 0.24 : 0.12) : 'card.muted',
                    color:
                      filter === 'OCCUPIED' ? 'info.main' : 'card.body'
                  }}
                >
                  Occupied ({counts.occupied})
                </Button>

                <Button
                  size="small"
                  onClick={() => setFilter('DIRTY')}
                  sx={{
                    borderRadius: 1.8,
                    textTransform: 'none',
                    fontWeight: 700,
                    backgroundColor: filter === 'DIRTY' ? (theme) => alpha(theme.palette.error.main, theme.palette.mode === 'dark' ? 0.24 : 0.12) : 'card.muted',
                    color: filter === 'DIRTY' ? 'error.main' : 'card.body'
                  }}
                >
                  Dirty ({counts.dirty})
                </Button>

                <Button
                  size="small"
                  onClick={() => setFilter('CLEANING')}
                  sx={{
                    borderRadius: 1.8,
                    textTransform: 'none',
                    fontWeight: 700,
                    backgroundColor:
                      filter === 'CLEANING' ? (theme) => alpha(theme.palette.warning.main, theme.palette.mode === 'dark' ? 0.24 : 0.12) : 'card.muted',
                    color:
                      filter === 'CLEANING' ? 'warning.main' : 'card.body'
                  }}
                >
                  Cleaning ({counts.cleaning})
                </Button>

                <Button
                  size="small"
                  onClick={() => setFilter('MAINTENANCE')}
                  sx={{
                    borderRadius: 1.8,
                    textTransform: 'none',
                    fontWeight: 700,
                    backgroundColor:
                      filter === 'MAINTENANCE' ? '#fff0ef' : 'card.muted',
                    color:
                      filter === 'MAINTENANCE' ? '#c0392b' : 'card.body'
                  }}
                >
                  Maintenance ({counts.maintenance})
                </Button>
              </Stack>
            </Box>

            {/* Room grid */}
            <Box sx={{ p: { xs: 2, md: 2.5 } }}>
              {loading ? (
                <Box
                  sx={{
                    py: 8,
                    textAlign: 'center',
                    color: 'card.body'
                  }}
                >
                  <Typography fontWeight={700}>
                    Loading room operations...
                  </Typography>
                </Box>
              ) : filteredRooms.length === 0 ? (
                <Box
                  sx={{
                    py: 8,
                    textAlign: 'center'
                  }}
                >
                  <Box
                    sx={{
                      width: 56,
                      height: 56,
                      mx: 'auto',
                      mb: 1.5,
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      backgroundColor: 'card.muted',
                      color: 'card.body'
                    }}
                  >
                    <HotelOutlined />
                  </Box>

                  <Typography
                    sx={{
                      fontWeight: 800,
                      color: 'card.header'
                    }}
                  >
                    No rooms found
                  </Typography>

                  <Typography
                    sx={{
                      mt: 0.5,
                      color: 'card.body',
                      fontSize: 13
                    }}
                  >
                    Try changing your search or status filter.
                  </Typography>
                </Box>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: '1fr',
                      sm: 'repeat(2, minmax(0, 1fr))',
                      md: 'repeat(3, minmax(0, 1fr))',
                      lg: 'repeat(4, minmax(0, 1fr))',
                      xl: 'repeat(5, minmax(0, 1fr))'
                    },
                    gap: 2
                  }}
                >
                  {filteredRooms.map((room) => {
                    const config = getStatusConfig(room.status);

                    return (
                      <Paper
                        key={room.id}
                        elevation={0}
                        sx={{
                          position: 'relative',
                          overflow: 'hidden',
                          borderRadius: 2.5,
                          border: '1px solid', borderColor: 'card.border',
                          background: '#fff',
                          transition:
                            'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
                          '&:hover': {
                            transform: 'translateY(-3px)',
                            borderColor: 'primary.light',
                            boxShadow:
                              '0 14px 32px rgba(15, 34, 52, 0.09)'
                          }
                        }}
                      >
                        {/* Status bar */}
                        <Box
                          sx={{
                            height: 5,
                            background: config.color
                          }}
                        />

                        <Box sx={{ p: 2 }}>
                          {/* Room heading */}
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="flex-start"
                          >
                            <Box>
                              <Typography
                                sx={{
                                  fontSize: 25,
                                  lineHeight: 1,
                                  fontWeight: 850,
                                  color: 'card.header',
                                  letterSpacing: '-0.02em'
                                }}
                              >
                                {room.roomNumber}
                              </Typography>

                              <Typography
                                sx={{
                                  mt: 0.7,
                                  fontSize: 13,
                                  fontWeight: 600,
                                  color: 'card.body'
                                }}
                              >
                                {roomTypeName(room.roomType)}
                              </Typography>
                            </Box>

                            <Box
                              sx={{
                                width: 38,
                                height: 38,
                                borderRadius: 1.8,
                                display: 'grid',
                                placeItems: 'center',
                                color: config.color,
                                backgroundColor: config.background
                              }}
                            >
                              {config.icon}
                            </Box>
                          </Stack>

                          {/* Room metadata */}
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ mt: 1.7 }}
                          >
                            <Chip
                              label={`Floor ${room.floor}`}
                              size="small"
                              sx={{
                                height: 26,
                                borderRadius: 1.3,
                                fontSize: 11,
                                fontWeight: 700,
                                color: 'card.body',
                                backgroundColor: 'card.muted'
                              }}
                            />

                            <Chip
                              label={config.label}
                              size="small"
                              icon={config.icon}
                              sx={{
                                height: 26,
                                borderRadius: 1.3,
                                fontSize: 10,
                                fontWeight: 800,
                                color: config.color,
                                backgroundColor: config.background,
                                border: `1px solid ${config.border}`,
                                '& .MuiChip-icon': {
                                  color: config.color
                                }
                              }}
                            />
                          </Stack>

                          {/* Divider */}
                          <Box
                            sx={{
                              height: 1,
                              backgroundColor: 'card.muted',
                              my: 1.8
                            }}
                          />

                          {/* Room rate */}
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{ mb: 1.5 }}
                          >
                            <Typography
                              sx={{
                                fontSize: 12,
                                color: 'card.body'
                              }}
                            >
                              Room rate
                            </Typography>

                            <Typography
                              sx={{
                                fontWeight: 800,
                                fontSize: 14,
                                color: 'card.header'
                              }}
                            >
                              ₦{room.rate.toLocaleString()}
                            </Typography>
                          </Stack>

                          {/* Actions */}
                          <Stack spacing={1}>
                            {!isHousekeeper && (<>
                            <Button
                              fullWidth
                              size="small"
                              variant="contained"
                              startIcon={<CheckCircleOutline />}
                              onClick={() =>
                                void setStatus(room.id, 'AVAILABLE')
                              }
                              sx={{
                                height: 36,
                                borderRadius: 1.7,
                                textTransform: 'none',
                                fontWeight: 750,
                                backgroundColor: 'primary.main',
                                boxShadow: 'none',
                                '&:hover': {
                                  backgroundColor: 'primary.dark',
                                  boxShadow: 'none'
                                }
                              }}
                            >
                              Mark Ready
                            </Button>

                            {/* Front desk may flag an occupied room dirty to
                                request a clean during the stay. */}
                            <Button
                              fullWidth
                              size="small"
                              variant="outlined"
                              onClick={() => void setStatus(room.id, 'DIRTY')}
                              disabled={room.status === 'DIRTY'}
                              sx={{
                                height: 32,
                                borderRadius: 1.6,
                                textTransform: 'none',
                                fontWeight: 700,
                                fontSize: 12,
                                color: '#b4472a',
                                borderColor: '#f0c3b2',
                                backgroundColor: '#fff6f2'
                              }}
                            >
                              {room.status === 'OCCUPIED' ? 'Request clean (mark dirty)' : 'Mark Dirty'}
                            </Button>
                            </>)}

                            <Stack direction="row" spacing={1}>
                              {!isHousekeeper && (
                              <Button
                                fullWidth
                                size="small"
                                variant="outlined"
                                startIcon={<CleaningServicesOutlined />}
                                onClick={() =>
                                  void setStatus(room.id, 'CLEANING')
                                }
                                sx={{
                                  height: 34,
                                  minWidth: 0,
                                  px: 1,
                                  borderRadius: 1.6,
                                  textTransform: 'none',
                                  fontWeight: 700,
                                  fontSize: 12,
                                  // "Out of Order" is long enough to wrap at
                                  // half-card width, which pushed the label off
                                  // centre inside the fixed height.
                                  whiteSpace: 'nowrap',
                                  // A smaller, tighter icon leaves room for the
                                  // label instead of squeezing it.
                                  '& .MuiButton-startIcon': {
                                    mr: 0.6,
                                    ml: 0,
                                    '& > *:first-of-type': { fontSize: 16 }
                                  },
                                  color: '#a86600',
                                  borderColor: '#efd49f',
                                  backgroundColor: '#fffaf0',
                                  '&:hover': {
                                    borderColor: '#d9b66f',
                                    backgroundColor: '#fff6df'
                                  }
                                }}
                              >
                                Cleaning
                              </Button>
                              )}

                              <Button
                                fullWidth
                                size="small"
                                variant="outlined"
                                startIcon={<BuildOutlined />}
                                onClick={() =>
                                  void setStatus(
                                    room.id,
                                    'MAINTENANCE'
                                  )
                                }
                                sx={{
                                  height: 34,
                                  minWidth: 0,
                                  px: 1,
                                  borderRadius: 1.6,
                                  textTransform: 'none',
                                  fontWeight: 700,
                                  fontSize: 12,
                                  // "Out of Order" is long enough to wrap at
                                  // half-card width, which pushed the label off
                                  // centre inside the fixed height.
                                  whiteSpace: 'nowrap',
                                  // A smaller, tighter icon leaves room for the
                                  // label instead of squeezing it.
                                  '& .MuiButton-startIcon': {
                                    mr: 0.6,
                                    ml: 0,
                                    '& > *:first-of-type': { fontSize: 16 }
                                  },
                                  color: '#c0392b',
                                  borderColor: '#efc5c1',
                                  backgroundColor: '#fff8f7',
                                  '&:hover': {
                                    borderColor: '#dca09a',
                                    backgroundColor: '#fff1ef'
                                  }
                                }}
                              >
                                Out of Order
                              </Button>
                            </Stack>
                          </Stack>
                        </Box>
                      </Paper>
                    );
                  })}
                </Box>
              )}
            </Box>

            {/* Footer */}
            {!loading && filteredRooms.length > 0 && (
              <Box
                sx={{
                  px: { xs: 2, md: 2.5 },
                  py: 1.5,
                  borderTop: '1px solid #edf1f5',
                  backgroundColor: '#fafbfd'
                }}
              >
                <Typography
                  sx={{
                    fontSize: 12,
                    color: 'card.body'
                  }}
                >
                  Showing{' '}
                  <strong>{filteredRooms.length}</strong> of{' '}
                  <strong>{rooms.length}</strong> rooms
                </Typography>
              </Box>
            )}
          </Paper>
        </Container>
      </Box>
    </Layout>
  );
};



export const RoomListPage = () => {
  const roomTypeName = useRoomTypeNames();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomType, setRoomType] = useState('');
  const [floor, setFloor] = useState(1);
  const [rate, setRate] = useState<number | ''>('');
  /**
   * The hotel's room types, loaded live so a type created a moment ago in
   * another tab is selectable without a reload (the list is refetched whenever
   * the dropdown opens).
   */
  const [roomTypes, setRoomTypes] = useState<RoomTypeRecord[]>([]);

  const loadRoomTypes = async () => {
    try {
      const rows = await roomOpsService.listRoomTypes();
      setRoomTypes(rows.filter((row) => row.isActive));
    } catch {
      // The form still shows the last list it had.
    }
  };

  const selectedType = roomTypes.find((row) => row.code === roomType);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRooms(await roomOpsService.listRooms());
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load rooms'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    void loadRoomTypes();
  }, []);

  const roomGroups = useMemo(() => {
    const byType = new Map<string, typeof rooms>();
    for (const room of rooms) byType.set(room.roomType, [...(byType.get(room.roomType) ?? []), room]);
    return [...byType.entries()]
      .map(([code, list]) => ({
        code,
        name: roomTypes.find((type) => type.code === code)?.name ?? code,
        rooms: [...list].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }))
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rooms, roomTypes]);

  // One table for every room, filtered by type ("All" by default).
  const [typeFilter, setTypeFilter] = useState('ALL');
  const visibleRooms = useMemo(
    () =>
      typeFilter === 'ALL'
        ? roomGroups.flatMap((group) => group.rooms).sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }))
        : roomGroups.find((group) => group.code === typeFilter)?.rooms ?? [],
    [roomGroups, typeFilter]
  );
  // A filter on a type that no longer has rooms falls back to All.
  useEffect(() => {
    if (typeFilter !== 'ALL' && !roomGroups.some((group) => group.code === typeFilter)) setTypeFilter('ALL');
  }, [roomGroups, typeFilter]);

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomType) {
      setError('Choose a room type. Create one under Room Types first if the list is empty.');
      return;
    }
    try {
      await roomOpsService.createRoom({
        roomNumber: roomNumber.trim() || undefined,
        name: roomName.trim() || undefined,
        roomType,
        floor,
        rate: rate === '' ? undefined : rate
      });
      setRoomNumber('');
      setRoomName('');
      setFloor(1);
      setRate(selectedType?.baseRate ?? '');
      await load();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to create room'));
    }
  };

  const updateStatus = async (roomId: string, nextStatus: string) => {
    try {
      await roomOpsService.updateRoomStatus(roomId, nextStatus);
      await load();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to update room status'));
    }
  };

  // Edit and delete. A room can be deleted once nothing is booked in it; its
  // room type can be deleted once it has no rooms left.
  const [editingRoom, setEditingRoom] = useState<RoomRecord | null>(null);
  const [roomEdit, setRoomEdit] = useState({ roomNumber: '', name: '', roomType: '', floor: 1, rate: 0 });
  const [deletingRoom, setDeletingRoom] = useState<RoomRecord | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomDialogError, setRoomDialogError] = useState('');

  const startEditRoom = (room: RoomRecord) => {
    setRoomEdit({ roomNumber: room.roomNumber, name: room.name ?? '', roomType: room.roomType, floor: room.floor, rate: room.rate });
    setRoomDialogError('');
    setEditingRoom(room);
  };

  const saveRoom = async () => {
    if (!editingRoom) return;
    setRoomBusy(true);
    setRoomDialogError('');
    try {
      await roomOpsService.updateRoom(editingRoom.id, {
        roomNumber: roomEdit.roomNumber.trim(),
        name: roomEdit.name.trim() || null,
        roomType: roomEdit.roomType,
        floor: Number(roomEdit.floor),
        rate: Number(roomEdit.rate)
      });
      setEditingRoom(null);
      await load();
    } catch (err: unknown) {
      setRoomDialogError(getApiErrorMessage(err, 'Could not save the room'));
    } finally {
      setRoomBusy(false);
    }
  };

  const confirmDeleteRoom = async () => {
    if (!deletingRoom) return;
    setRoomBusy(true);
    setRoomDialogError('');
    try {
      await roomOpsService.deleteRoom(deletingRoom.id);
      setDeletingRoom(null);
      await load();
    } catch (err: unknown) {
      setRoomDialogError(getApiErrorMessage(err, 'Could not delete the room'));
    } finally {
      setRoomBusy(false);
    }
  };

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Dialog open={Boolean(editingRoom)} onClose={() => !roomBusy && setEditingRoom(null)} fullWidth maxWidth="xs">
          <DialogTitle>Edit room {editingRoom?.roomNumber}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {roomDialogError && <Alert severity="error">{roomDialogError}</Alert>}
              <TextField label="Room number" value={roomEdit.roomNumber} onChange={(e) => setRoomEdit({ ...roomEdit, roomNumber: e.target.value })} />
              <TextField label="Name (optional)" value={roomEdit.name} onChange={(e) => setRoomEdit({ ...roomEdit, name: e.target.value })} />
              <TextField select label="Room type" value={roomEdit.roomType} onChange={(e) => setRoomEdit({ ...roomEdit, roomType: e.target.value })}>
                {[...roomTypes, ...(roomTypes.some((t) => t.code === roomEdit.roomType) ? [] : [{ code: roomEdit.roomType, name: roomTypeName(roomEdit.roomType) } as RoomTypeRecord])].map((t) => (
                  <MenuItem key={t.code} value={t.code}>{t.name}</MenuItem>
                ))}
              </TextField>
              <TextField type="number" label="Floor" value={roomEdit.floor} onChange={(e) => setRoomEdit({ ...roomEdit, floor: Number(e.target.value) })} />
              <TextField type="number" label="Rate (₦)" value={roomEdit.rate} onChange={(e) => setRoomEdit({ ...roomEdit, rate: Number(e.target.value) })} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditingRoom(null)} disabled={roomBusy}>Cancel</Button>
            <Button variant="contained" onClick={() => void saveRoom()} disabled={roomBusy || !roomEdit.roomNumber.trim()}>Save</Button>
          </DialogActions>
        </Dialog>
        <Dialog open={Boolean(deletingRoom)} onClose={() => !roomBusy && setDeletingRoom(null)} fullWidth maxWidth="xs">
          <DialogTitle>Delete room {deletingRoom?.roomNumber}?</DialogTitle>
          <DialogContent>
            {roomDialogError && <Alert severity="error" sx={{ mb: 1.5 }}>{roomDialogError}</Alert>}
            <Typography variant="body2">
              The room is removed from inventory. Past reservations keep their records. A room with an active reservation cannot be deleted.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeletingRoom(null)} disabled={roomBusy}>Keep it</Button>
            <Button color="error" variant="contained" onClick={() => void confirmDeleteRoom()} disabled={roomBusy}>Delete</Button>
          </DialogActions>
        </Dialog>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Room List</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Room inventory and status operations wired to room APIs.
        </Typography>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Paper sx={{ p: 2, mb: 2 }}>
          <Box component="form" onSubmit={createRoom}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField label="Room Number (optional)" value={roomNumber} onChange={(event) => setRoomNumber(event.target.value)} helperText="Blank: numbered from the floor" />
              <TextField label="Room Name (optional)" value={roomName} onChange={(event) => setRoomName(event.target.value)} />
              <TextField
                select
                label="Room Type"
                value={roomType}
                onChange={(event) => {
                  const code = event.target.value;
                  setRoomType(code);
                  // Pre-fill the type's rate; it can still be adjusted per room.
                  const type = roomTypes.find((row) => row.code === code);
                  setRate(type ? type.baseRate : '');
                }}
                SelectProps={{ onOpen: () => void loadRoomTypes() }}
                required
                sx={{ minWidth: 200 }}
                helperText={roomTypes.length === 0 ? 'No room types yet — add one under Room Types' : undefined}
              >
                {roomTypes.map((type) => (
                  <MenuItem key={type.id} value={type.code}>
                    {type.name} ({type.code}) — ₦{type.baseRate.toLocaleString()}
                  </MenuItem>
                ))}
              </TextField>
              <TextField label="Floor" type="number" value={floor} onChange={(event) => setFloor(Number(event.target.value))} required />
              <TextField
                label="Rate"
                type="number"
                value={rate}
                onChange={(event) => setRate(event.target.value === '' ? '' : Number(event.target.value))}
                helperText={selectedType ? `Type rate ₦${selectedType.baseRate.toLocaleString()}` : undefined}
              />
              <Button type="submit" variant="contained">Create Room</Button>
            </Stack>
          </Box>
        </Paper>

        {roomGroups.length === 0 && !loading && <Alert severity="info">No rooms yet.</Alert>}
        {roomGroups.length > 0 && (
          <Box sx={{ mb: 3 }}>
            {/* Filter by room type; every room is in the one table below. */}
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }} role="group" aria-label="Filter rooms by type">
              {[{ code: 'ALL', name: 'All', rooms: roomGroups.flatMap((group) => group.rooms) }, ...roomGroups].map((group) => (
                <Chip
                  key={group.code}
                  label={`${group.name} (${group.rooms.length})`}
                  color={typeFilter === group.code ? 'primary' : 'default'}
                  variant={typeFilter === group.code ? 'filled' : 'outlined'}
                  onClick={() => setTypeFilter(group.code)}
                  aria-pressed={typeFilter === group.code}
                />
              ))}
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {visibleRooms.length} room{visibleRooms.length === 1 ? '' : 's'} · {visibleRooms.filter((room) => room.status === 'AVAILABLE').length} available
            </Typography>
          <DataTable
          key={typeFilter}
          rows={visibleRooms}
          rowKey={(room) => room.id}
          defaultRowsPerPage={25}
          emptyText="No rooms of this type."
          columns={[
            {
              key: 'roomNumber',
              label: 'Room',
              minWidth: 120,
              render: (room) => (room.name ? `${room.roomNumber} · ${room.name}` : room.roomNumber)
            },
            { key: 'roomType', label: 'Type', minWidth: 140, render: (room) => roomTypeName(room.roomType) },
            { key: 'floor', label: 'Floor', minWidth: 90 },
            {
              key: 'rate',
              label: 'Rate',
              minWidth: 130,
              render: (room) => `₦${room.rate.toLocaleString()}`
            },
            {
              key: 'status',
              label: 'Status',
              minWidth: 140,
              render: (room) => (
                <Chip size="small" label={room.status} color={roomStatusColor(room.status) as 'default'} />
              )
            },
            {
              key: 'actions',
              label: 'Action',
              minWidth: 400,
              render: (room) => (
                <RowActionsMenu
                  subject={`Room ${room.roomNumber}`}
                  actions={[
                    { key: 'detail', label: 'Detail', onClick: () => navigate(`/business/rooms/${room.id}`) },
                    { key: 'ready', label: 'Mark ready', onClick: () => void updateStatus(room.id, 'AVAILABLE') },
                    { key: 'dirty', label: 'Mark dirty', onClick: () => void updateStatus(room.id, 'DIRTY') },
                    { key: 'edit', label: 'Edit', onClick: () => startEditRoom(room) },
                    { key: 'delete', label: 'Delete', destructive: true, onClick: () => { setRoomDialogError(''); setDeletingRoom(room); } }
                  ]}
                />
              )
            }
          ]}
        />
          </Box>
        )}
      </Container>
    </Layout>
  );
};

export const RoomDetailPage = () => {
  const roomTypeName = useRoomTypeNames();
  const { id } = useParams();
  const [room, setRoom] = useState<RoomRecord | null>(null);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [roomRows, reservationRows] = await Promise.all([
        roomOpsService.listRooms(),
        reservationOpsService.listReservations()
      ]);

      const selectedRoom = roomRows.find((entry) => entry.id === id) || null;
      setRoom(selectedRoom);
      setReservations(reservationRows.filter((reservation) => reservation.roomNumber === selectedRoom?.roomNumber));
      setLoading(false);
    };

    void load();
  }, [id]);

  return (
    <Layout>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        {loading && <LogoLoader inline minHeight={160} />}

        {room && (
          <Stack spacing={2}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>{`Room ${room.roomNumber}`}</Typography>
              <Stack spacing={1.2} sx={{ mt: 2 }}>
                <Typography><strong>Type:</strong> {roomTypeName(room.roomType)}</Typography>
                <Typography><strong>Floor:</strong> {room.floor}</Typography>
                <Typography><strong>Rate:</strong> ₦{room.rate.toLocaleString()}</Typography>
                <Typography><strong>Status:</strong> {room.status}</Typography>
              </Stack>
            </Paper>

            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>Reservation History</Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Booking #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Guest</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Check In</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Check Out</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reservations.map((reservation) => (
                    <TableRow key={reservation.id}>
                      <TableCell>{reservation.bookingNumber}</TableCell>
                      <TableCell>{reservation.guestName}</TableCell>
                      <TableCell>{new Date(reservation.checkIn).toLocaleDateString()}</TableCell>
                      <TableCell>{new Date(reservation.checkOut).toLocaleDateString()}</TableCell>
                      <TableCell>{reservation.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Paper>
          </Stack>
        )}
      </Container>
    </Layout>
  );
};

/** Pulls the server's explanation out of an axios error, with a fallback. */
const actionError = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message
  ?? (err as { response?: { data?: { error?: string } } }).response?.data?.error
  ?? (err instanceof Error ? err.message : fallback);

export const RoomTypeListPage = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [rows, setRows] = useState<RoomTypeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<RoomTypeRecord | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await roomOpsService.listRoomTypes());
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load room types'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  /**
   * These previously ran as `void toggle(row)` with no catch, so a rejected
   * request disappeared and the buttons simply appeared to do nothing. Every
   * outcome is now reported.
   */
  const toggle = async (row: RoomTypeRecord) => {
    try {
      await roomOpsService.updateRoomType(row.id, { isActive: !row.isActive });
      enqueueSnackbar(
        `${row.name} ${row.isActive ? 'deactivated' : 'activated'}`,
        { variant: 'success' }
      );
      await load();
    } catch (err) {
      enqueueSnackbar(actionError(err, 'Could not change the room type status'), {
        variant: 'error'
      });
    }
  };

  const confirmRemove = async () => {
    if (!pendingDelete) {
      return;
    }

    try {
      await roomOpsService.deleteRoomType(pendingDelete.id);
      enqueueSnackbar(`${pendingDelete.name} deleted`, { variant: 'success' });
      await load();
    } catch (err) {
      // Deleting a type that rooms still reference fails at the database; the
      // server explains why, so show that rather than a generic message.
      enqueueSnackbar(
        actionError(err, 'Could not delete this room type. Rooms may still be using it.'),
        { variant: 'error' }
      );
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Room Types</Typography>
            <Typography variant="body2" color="text.secondary">Room configuration catalog for PMS setup.</Typography>
          </Box>
          <Button variant="contained" onClick={() => navigate('/business/rooms/types/create')}>Add Room Type</Button>
        </Stack>

        {loading && <LogoLoader inline minHeight={160} />}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <DataTable
          rows={rows}
          rowKey={(row) => row.id}
          defaultRowsPerPage={10}
          emptyText="No room types configured."
          columns={[
            { key: 'code', label: 'Code', minWidth: 100 },
            { key: 'name', label: 'Name', minWidth: 180 },
            {
              key: 'occupancy',
              label: 'Occupancy',
              minWidth: 200,
              render: (row) => `${row.maxAdults} adults / ${row.maxChildren} children`
            },
            {
              key: 'baseRate',
              label: 'Base Rate',
              minWidth: 140,
              render: (row) => `₦${row.baseRate.toLocaleString()}`
            },
            {
              key: 'isActive',
              label: 'Active',
              minWidth: 100,
              render: (row) => (row.isActive ? 'Yes' : 'No')
            },
            {
              key: 'actions',
              label: 'Action',
              minWidth: 90,
              render: (row) => (
                <RowActionsMenu
                  subject={row.name}
                  actions={[
                    {
                      key: 'edit',
                      label: 'Edit room type',
                      onClick: () => navigate(`/business/rooms/types/${row.id}/edit`)
                    },
                    {
                      key: 'toggle',
                      label: row.isActive ? 'Deactivate' : 'Activate',
                      destructive: row.isActive,
                      onClick: () => void toggle(row)
                    },
                    {
                      key: 'delete',
                      label: 'Delete permanently',
                      destructive: true,
                      onClick: () => setPendingDelete(row)
                    }
                  ]}
                />
              )
            }
          ]}
        />

        <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)}>
          <DialogTitle>Delete this room type?</DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              <strong>{pendingDelete?.name}</strong> will be removed permanently.
            </Typography>
            <Alert severity="info" sx={{ mt: 2 }}>
              Rooms already assigned to it will block the delete. To stop using it
              for new bookings while keeping its history, deactivate it instead.
            </Alert>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button color="error" variant="contained" onClick={() => void confirmRemove()}>
              Delete
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  );
};

/** Pulls the server's message out of an axios error, with a sensible fallback. */
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string; message?: string } } })
    .response?.data?.error
  ?? (err as { response?: { data?: { message?: string } } }).response?.data?.message
  ?? fallback;

/** The standard amenity checklist. Anything else is added with "Add amenity". */
const STANDARD_AMENITIES = ['AC', 'Water Heater', 'TV', 'Balcony', 'Sit-out', 'Microwave', 'Cushion'];
const BED_SIZES = ['Single', 'Double', 'Queen', 'King', 'Twin', 'Super King'];

const RoomTypeForm = ({
  initial,
  onSubmit,
  submitLabel,
  allowFirstRoom = false
}: {
  initial?: Partial<RoomTypeRecord>;
  onSubmit: (payload: Omit<RoomTypeRecord, 'id'>) => void | Promise<void>;
  submitLabel: string;
  /** Offers the optional Room Number / Room Name fields (create only). */
  allowFirstRoom?: boolean;
}) => {
  const [code, setCode] = useState(initial?.code || '');
  const [name, setName] = useState(initial?.name || '');
  const [maxAdults, setMaxAdults] = useState(initial?.maxAdults || 2);
  const [maxChildren, setMaxChildren] = useState(initial?.maxChildren || 0);
  const [baseRate, setBaseRate] = useState(initial?.baseRate || 0);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [amenities, setAmenities] = useState<string[]>(initial?.amenities ?? []);
  const [bedSize, setBedSize] = useState(initial?.bedSize ?? '');
  const [customAmenity, setCustomAmenity] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [roomName, setRoomName] = useState('');

  // Custom amenities are the ones not in the standard list; they render as
  // removable chips beneath the checkboxes.
  const custom = amenities.filter(
    (item) => !STANDARD_AMENITIES.some((standard) => standard.toLowerCase() === item.toLowerCase())
  );

  const toggleAmenity = (label: string) =>
    setAmenities((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label]
    );

  const addCustom = () => {
    const label = customAmenity.trim();
    if (!label) return;
    if (!amenities.some((item) => item.toLowerCase() === label.toLowerCase())) {
      setAmenities((current) => [...current, label]);
    }
    setCustomAmenity('');
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSubmit({
      code,
      name,
      maxAdults,
      maxChildren,
      baseRate,
      isActive,
      amenities,
      bedSize: bedSize || null,
      ...(allowFirstRoom && roomNumber.trim()
        ? { roomNumber: roomNumber.trim(), roomName: roomName.trim() || undefined }
        : {})
    });
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Box component="form" onSubmit={submit}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField label="Code" value={code} onChange={(event) => setCode(event.target.value)} required fullWidth helperText="Short code, e.g. DLX" />
            <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required fullWidth helperText="e.g. Deluxe Room" />
          </Stack>

          <Typography variant="subtitle2" fontWeight={700}>Capacity and price</Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField label="Max Adults" type="number" value={maxAdults} onChange={(event) => setMaxAdults(Number(event.target.value))} inputProps={{ min: 0, max: 20 }} fullWidth />
            <TextField label="Max Children" type="number" value={maxChildren} onChange={(event) => setMaxChildren(Number(event.target.value))} inputProps={{ min: 0, max: 20 }} fullWidth />
            <TextField label="Base Rate (₦ / night)" type="number" value={baseRate} onChange={(event) => setBaseRate(Number(event.target.value))} inputProps={{ min: 0 }} fullWidth />
          </Stack>

          <Typography variant="subtitle2" fontWeight={700}>Amenities</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 0.5 }}>
            {STANDARD_AMENITIES.map((label) => (
              <FormControlLabel
                key={label}
                control={<Checkbox checked={amenities.includes(label)} onChange={() => toggleAmenity(label)} size="small" />}
                label={label}
              />
            ))}
          </Box>
          <TextField select label="Bed Size" value={bedSize} onChange={(event) => setBedSize(event.target.value)} sx={{ maxWidth: 260 }}>
            <MenuItem value="">Not specified</MenuItem>
            {BED_SIZES.map((size) => (
              <MenuItem key={size} value={size}>{size}</MenuItem>
            ))}
          </TextField>
          {custom.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {custom.map((label) => (
                <Chip key={label} label={label} onDelete={() => toggleAmenity(label)} />
              ))}
            </Stack>
          )}
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <TextField
              size="small"
              label="Other amenity"
              value={customAmenity}
              onChange={(event) => setCustomAmenity(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addCustom();
                }
              }}
              placeholder="e.g. Mini fridge"
            />
            <Button variant="outlined" onClick={addCustom} disabled={!customAmenity.trim()}>
              Add amenity
            </Button>
          </Stack>

          {allowFirstRoom && (
            <>
              <Typography variant="subtitle2" fontWeight={700}>First room (optional)</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
                Fill these to create a room of this type at the same time. Leave blank to add rooms later.
              </Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                <TextField label="Room Number" value={roomNumber} onChange={(event) => setRoomNumber(event.target.value)} fullWidth />
                <TextField label="Room Name" value={roomName} onChange={(event) => setRoomName(event.target.value)} fullWidth disabled={!roomNumber.trim()} />
              </Stack>
            </>
          )}

          <TextField select label="Active" value={isActive ? 'YES' : 'NO'} onChange={(event) => setIsActive(event.target.value === 'YES')}>
            <MenuItem value="YES">Yes</MenuItem>
            <MenuItem value="NO">No</MenuItem>
          </TextField>
          <Button type="submit" variant="contained">{submitLabel}</Button>
        </Stack>
      </Box>
    </Paper>
  );
};

export const CreateRoomTypePage = () => {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  return (
    <Layout>
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 2 }}>Create Room Type</Typography>
        {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
        <RoomTypeForm
          submitLabel="Create"
          allowFirstRoom
          onSubmit={async (payload) => {
            setError('');
            try {
              await roomOpsService.createRoomType(payload);
              navigate('/business/rooms/types');
            } catch (err) {
              setError(errorMessage(err, 'Could not create the room type'));
            }
          }}
        />
      </Container>
    </Layout>
  );
};

export const EditRoomTypePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [roomType, setRoomType] = useState<RoomTypeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const rows = await roomOpsService.listRoomTypes();
      setRoomType(rows.find((entry) => entry.id === id) || null);
      setLoading(false);
    };

    void load();
  }, [id]);

  if (loading) {
    return (
      <Layout>
        <Container maxWidth="md" sx={{ py: 4 }}>
          <LogoLoader label="Loading room type" />
        </Container>
      </Layout>
    );
  }

  if (!roomType) {
    return (
      <Layout>
        <Container maxWidth="md" sx={{ py: 4 }}>
          <Alert severity="error">Room type not found.</Alert>
        </Container>
      </Layout>
    );
  }

  return (
    <Layout>
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 2 }}>Edit Room Type</Typography>
        {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
        <RoomTypeForm
          initial={roomType}
          submitLabel="Save Changes"
          onSubmit={async (payload) => {
            setError('');
            try {
              await roomOpsService.updateRoomType(roomType.id, payload);
              navigate('/business/rooms/types');
            } catch (err) {
              setError(errorMessage(err, 'Could not save the room type'));
            }
          }}
        />
      </Container>
    </Layout>
  );
};

export const RoomCalendarPage = () => {
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const load = async () => {
      const [roomRows, reservationRows] = await Promise.all([
        roomOpsService.listRooms(),
        reservationOpsService.listReservations()
      ]);
      setRooms(roomRows);
      setReservations(reservationRows);
    };

    void load();
  }, []);

  const dates = useMemo(() => {
    const base = new Date(startDate);
    return Array.from({ length: 14 }).map((_, index) => {
      const day = new Date(base);
      day.setDate(base.getDate() + index);
      return day.toISOString().slice(0, 10);
    });
  }, [startDate]);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Room Calendar</Typography>
            <Typography variant="body2" color="text.secondary">14-day occupancy timeline by room.</Typography>
          </Box>
          <TextField type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} size="small" />
        </Stack>

        <Paper sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ backgroundColor: '#f5f7fa' }}>
                <TableCell sx={{ fontWeight: 700, minWidth: 140 }}>Room</TableCell>
                {dates.map((date) => (
                  <TableCell key={date} sx={{ fontWeight: 700 }}>{date.slice(5)}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rooms.map((room) => (
                <TableRow key={room.id}>
                  <TableCell sx={{ fontWeight: 700 }}>{room.roomNumber}</TableCell>
                  {dates.map((date) => {
                    const match = reservations.find((reservation) => {
                      const checkIn = reservation.checkIn.slice(0, 10);
                      const checkOut = reservation.checkOut.slice(0, 10);
                      return reservation.roomNumber === room.roomNumber && date >= checkIn && date <= checkOut;
                    });

                    return (
                      <TableCell key={date}>
                        {match ? <Chip size="small" label={match.guestName.split(' ')[0]} color={statusColor(match.status) as 'default'} /> : '—'}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      </Container>
    </Layout>
  );
};

const statusColor = (status: string) => {
  if (status === 'CHECKED_IN') return 'success';
  if (status === 'CHECKED_OUT') return 'default';
  return 'info';
};
