import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { Box, ClickAwayListener, InputBase, List, ListItemButton, ListItemText, Paper, Popper, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { useNavigate } from 'react-router-dom';
import { dashboardService, type DashboardSearchResult } from '../services/api';

/** The top bar's universal search: guests, booking numbers, confirmations. */
const TopbarSearch = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const anchor = useRef<HTMLDivElement>(null);
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<DashboardSearchResult[]>([]);
  const deferred = useDeferredValue(term);

  useEffect(() => {
    const query = deferred.trim();
    if (query.length < 2) {
      setResults([]);
      setBusy(false);
      return;
    }
    let active = true;
    setBusy(true);
    dashboardService
      .searchReservations(query)
      .then((res) => active && setResults(res.results))
      .catch(() => active && setResults([]))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [deferred]);

  const isDark = theme.palette.mode === 'dark';
  const showPanel = open && term.trim().length >= 2;

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box ref={anchor} sx={{ display: { xs: 'none', lg: 'block' } }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            height: 40,
            width: 300,
            px: 1.5,
            borderRadius: '6px',
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: isDark ? alpha('#FFFFFF', 0.05) : '#F7F7F7',
            '&:focus-within': { borderColor: theme.palette.primary.main, boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.12)}` }
          }}
        >
          <SearchRounded sx={{ fontSize: 16, color: 'text.disabled' }} />
          <InputBase
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            placeholder="Search guest, reservation or invoice..."
            inputProps={{ 'aria-label': 'Search guest, reservation or invoice' }}
            sx={{ flex: 1, fontSize: '0.75rem', '& input::placeholder': { color: theme.palette.text.disabled, opacity: 1 } }}
          />
        </Box>
        <Popper open={showPanel} anchorEl={anchor.current} placement="bottom-start" sx={{ zIndex: theme.zIndex.modal }}>
          <Paper variant="outlined" sx={{ mt: 0.75, width: 360, maxHeight: 360, overflowY: 'auto', boxShadow: theme.shadows[3] }}>
            {busy && results.length === 0 ? (
              <Typography variant="caption" sx={{ display: 'block', p: 1.5 }}>Searching…</Typography>
            ) : results.length === 0 ? (
              <Typography variant="caption" sx={{ display: 'block', p: 1.5 }}>No reservation matched that search.</Typography>
            ) : (
              <List dense disablePadding sx={{ p: 0.5 }}>
                {results.slice(0, 8).map((r) => (
                  <ListItemButton
                    key={r.id}
                    onClick={() => {
                      setOpen(false);
                      setTerm('');
                      navigate(`/business/reservations/${r.reservationId}`);
                    }}
                  >
                    <ListItemText
                      primary={r.guestName}
                      secondary={`${r.bookingNumber} · ${r.roomNumber ? `Room ${r.roomNumber}` : 'Unassigned'} · ${r.status}`}
                      primaryTypographyProps={{ fontWeight: 500, fontSize: '0.875rem' }}
                      secondaryTypographyProps={{ fontSize: '0.75rem' }}
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Paper>
        </Popper>
      </Box>
    </ClickAwayListener>
  );
};

export default TopbarSearch;
