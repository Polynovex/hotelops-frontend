import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import { useSnackbar } from 'notistack';
import LogoLoader from '../../../components/LogoLoader';
import { AccessEvent, errorText, SmartLock, smartAccessApi, useSmartAccessPermissions } from '../../../services/smartAccess';
import { EVENT_LABEL, eventLabel, SmartAccessShell, when } from './common';

const OUTCOME_COLOR: Record<string, 'success' | 'error' | 'default'> = { SUCCESS: 'success', FAILURE: 'error', UNKNOWN: 'default' };

/**
 * Two kinds of record, kept apart: what the lock itself reported (a door
 * opened, a PIN was refused) and what someone did in HotelOpX (a key issued,
 * a PIN shown). Issuing a PIN is never shown as the door having opened.
 */
const SmartAccessHistoryPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const perms = useSmartAccessPermissions();
  const [items, setItems] = useState<AccessEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [locks, setLocks] = useState<SmartLock[]>([]);
  const [source, setSource] = useState('');
  const [lockId, setLockId] = useState('');
  const [eventType, setEventType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    void smartAccessApi.locks().then(setLocks).catch(() => setLocks([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(0);
  }, [source, lockId, eventType, from, to, query, pageSize]);

  const filters = useCallback(
    () => ({
      source: source || undefined,
      lockId: lockId || undefined,
      eventType: eventType || undefined,
      from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
      to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
      q: query || undefined
    }),
    [source, lockId, eventType, from, to, query]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await smartAccessApi.events({ ...filters(), page: page + 1, pageSize });
      setItems(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(errorText(err, 'Could not load the access history.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await smartAccessApi.exportEvents(filters());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `access-history-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      enqueueSnackbar(errorText(err, 'Could not export.'), { variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const who = (e: AccessEvent) => {
    if (e.credential?.holderName) return e.credential.holderName;
    if (e.actorName) return e.actorName;
    return e.source === 'LOCK' ? 'Not identified by the lock' : '—';
  };

  return (
    <SmartAccessShell
      title="Access history"
      subtitle="“Reported by lock” rows come from the lock itself and can arrive some minutes late. “HotelOpX action” rows record what staff or the system did; issuing a key does not mean the door was opened."
      actions={perms.manage && <Button startIcon={<DownloadRounded />} disabled={exporting} onClick={() => void exportCsv()}>{exporting ? 'Exporting…' : 'Export CSV'}</Button>}
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} mb={2} flexWrap="wrap" useFlexGap>
        <TextField select size="small" label="Source" value={source} onChange={(e) => setSource(e.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="">Everything</MenuItem>
          <MenuItem value="LOCK">Reported by lock</MenuItem>
          <MenuItem value="ADMIN">HotelOpX actions</MenuItem>
        </TextField>
        <TextField select size="small" label="Door" value={lockId} onChange={(e) => setLockId(e.target.value)} sx={{ minWidth: 200 }}>
          <MenuItem value="">All doors</MenuItem>
          {locks.map((l) => <MenuItem key={l.id} value={l.id}>{l.room ? `Room ${l.room.roomNumber}` : l.areaName || l.name}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Event" value={eventType} onChange={(e) => setEventType(e.target.value)} sx={{ minWidth: 200 }}>
          <MenuItem value="">All events</MenuItem>
          {Object.entries(EVENT_LABEL).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
        <TextField size="small" type="date" label="From" value={from} onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
        <TextField size="small" type="date" label="To" value={to} onChange={(e) => setTo(e.target.value)} InputLabelProps={{ shrink: true }} />
        <TextField
          size="small"
          placeholder="Search name, room or event"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> }}
          sx={{ minWidth: 240 }}
          inputProps={{ 'aria-label': 'Search access history' }}
        />
      </Stack>
      <Paper variant="outlined" sx={{ borderRadius: '12px', overflow: 'hidden' }}>
        {loading ? (
          <LogoLoader inline minHeight={160} label="Loading access history" />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 900 }}>
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Source</TableCell>
                  <TableCell>Event</TableCell>
                  <TableCell>Door</TableCell>
                  <TableCell>Who</TableCell>
                  <TableCell>Booking</TableCell>
                  <TableCell>Outcome</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow><TableCell colSpan={7}><Typography color="text.secondary" textAlign="center" py={3}>No access events match.</Typography></TableCell></TableRow>
                ) : (
                  items.map((e) => (
                    <TableRow key={e.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{when(e.occurredAt)}</TableCell>
                      <TableCell><Chip size="small" variant="outlined" color={e.source === 'LOCK' ? 'primary' : 'default'} label={e.source === 'LOCK' ? 'Reported by lock' : 'HotelOpX action'} /></TableCell>
                      <TableCell>{eventLabel(e.eventType)}</TableCell>
                      <TableCell>{e.lock ? (e.lock.room ? `Room ${e.lock.room.roomNumber}` : e.lock.name) : '—'}</TableCell>
                      <TableCell>{who(e)}{e.credential && e.source === 'ADMIN' && e.actorName && e.credential.holderName ? <Typography variant="caption" color="text.secondary" display="block">by {e.actorName}</Typography> : null}</TableCell>
                      <TableCell>{e.booking?.bookingNumber ?? '—'}</TableCell>
                      <TableCell><Chip size="small" color={OUTCOME_COLOR[e.outcome] ?? 'default'} label={e.outcome === 'SUCCESS' ? 'Success' : e.outcome === 'FAILURE' ? 'Failed' : 'Unknown'} /></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Box>
        )}
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_e, p) => setPage(p)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(e) => setPageSize(Number(e.target.value))}
          rowsPerPageOptions={[25, 50, 100]}
        />
      </Paper>
    </SmartAccessShell>
  );
};

export default SmartAccessHistoryPage;
